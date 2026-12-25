import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { toNodeHandler, hostHeaderValidation, originValidation } from '@modelcontextprotocol/node';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { setting } from './env.js';
import { createWebsiteServer } from './server.js';

const port = Number(setting('PORT') ?? '7860');
if (!Number.isInteger(port) || port < 0 || port > 65535)
	throw new Error('PORT must be an integer from 0 to 65535');
const mcp = createMcpHandler(createWebsiteServer);
const handleMcp = toNodeHandler(mcp, {
	onerror(error) {
		console.error('MCP HTTP adapter error:', error);
	}
});

const bindHost = setting('MCP_BIND_HOST') ?? (setting('SPACE_HOST') ? '0.0.0.0' : '127.0.0.1');
const localHosts = ['127.0.0.1', 'localhost', '[::1]'];
const configuredHosts = (value = '') =>
	value
		.split(',')
		.map((host) => host.trim().toLowerCase())
		.filter(Boolean);
const spaceHosts = configuredHosts(process.env.SPACE_HOST);
const validateHost = hostHeaderValidation([
	...localHosts,
	...spaceHosts,
	...configuredHosts(process.env.ALLOWED_HOSTS)
]);
// Native clients omit Origin. Browser origins need an explicitly trusted hostname.
const validateOrigin = originValidation([
	...localHosts,
	...spaceHosts,
	...configuredHosts(process.env.ALLOWED_ORIGIN_HOSTS)
]);

/**
 * Lets a page on a trusted origin read the answers: a browser discards one that
 * does not name the page's origin. The origin is echoed, never `*`, and only
 * once it has passed the validation below.
 */
function allowOrigin(request: IncomingMessage, response: ServerResponse): void {
	if (request.headers.origin !== undefined)
		response.setHeader('Access-Control-Allow-Origin', request.headers.origin);
}

/**
 * Answers the question a browser asks before it posts JSON to another origin.
 * The headers it lists are allowed as asked: which ones a client sends is the
 * protocol's business, and the origin is already trusted.
 */
function answerPreflight(request: IncomingMessage, response: ServerResponse): void {
	response.setHeader('Vary', 'Origin, Access-Control-Request-Headers');
	response.setHeader('Access-Control-Allow-Methods', 'POST');
	const headers = request.headers['access-control-request-headers'];
	if (headers) response.setHeader('Access-Control-Allow-Headers', headers);
	response.writeHead(204, { Allow: 'POST, OPTIONS' }).end();
}

const http = createServer(async (request, response) => {
	// Every answer depends on the origin, a refusal included.
	response.setHeader('Vary', 'Origin');
	if (!validateHost(request, response)) return;
	// SDK validation owns the hostname policy; also require a serialized HTTP(S)
	// origin, rather than accepting URL paths, credentials, or an empty header.
	if (request.headers.origin !== undefined) {
		try {
			const origin = new URL(request.headers.origin);
			if (
				!['http:', 'https:'].includes(origin.protocol) ||
				origin.origin !== request.headers.origin
			)
				throw new Error('Invalid origin');
		} catch {
			response
				.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
				.end('Forbidden origin.');
			return;
		}
	}
	if (!validateOrigin(request, response)) return;
	allowOrigin(request, response);

	let url: URL;
	try {
		url = new URL(request.url ?? '/', `http://${request.headers.host}`);
	} catch {
		response.writeHead(400).end('Bad request.');
		return;
	}
	if (url.pathname === '/mcp' && request.method === 'OPTIONS') {
		answerPreflight(request, response);
		return;
	}
	if (url.pathname === '/mcp') {
		try {
			await handleMcp(request, response);
		} catch (error) {
			console.error('MCP request failed:', error);
			if (!response.headersSent) response.writeHead(500).end('Request failed.');
			else response.destroy();
		}
		return;
	}

	if (url.pathname === '/' || url.pathname === '/healthz') {
		response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(
			JSON.stringify({
				name: 'frederickmadore-website',
				status: 'ok',
				mcp: '/mcp',
				protocol: '2026-07-28'
			})
		);
		return;
	}

	response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found.');
});

http.listen(port, bindHost, () => {
	const address = http.address();
	console.error(
		`MCP HTTP server listening on ${bindHost}:${typeof address === 'object' && address ? address.port : port}/mcp`
	);
});

/**
 * Stops taking connections, then ends the open streams. The two are awaited
 * together: the HTTP server is closed only once its last response is out, and an
 * open stream is out only when `mcp.close()` ends it.
 */
async function close(): Promise<void> {
	const stopped = new Promise<void>((resolve, reject) => {
		http.close((error) => (error ? reject(error) : resolve()));
	});
	await Promise.all([stopped, mcp.close()]);
}

let closing = false;
function shutdown() {
	if (closing) return;
	closing = true;
	void close()
		.catch((error) => {
			console.error(error);
			process.exitCode = 1;
		})
		.finally(() => {
			process.disconnect?.();
		});
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
// Parent supervisors can request a graceful stop over a private IPC channel.
if (process.send)
	process.on('message', (message) => {
		if (message === 'shutdown') shutdown();
	});
