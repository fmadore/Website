/**
 * A release tag must describe the package embedded in the artifact. The version
 * is a plain x.y.z, as the MCP Registry entry must have: a prerelease would be
 * built and tested, then refused when the entry is stamped.
 */
export function resolveReleaseVersion(
	packageVersion,
	{ input = '', refType = '', refName = '' } = {}
) {
	const version = input || (refType === 'tag' ? refName.replace(/^mcp-v/, '') : packageVersion);
	if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Invalid release version: ${version}`);
	if (version !== packageVersion)
		throw new Error(
			`Release ${version} does not match mcp/package.json ${packageVersion}. Update the package before releasing.`
		);
	if (refType === 'tag' && refName !== `mcp-v${version}`)
		throw new Error('Release tag does not match the package version.');
	return version;
}
