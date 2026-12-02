import type { Activity } from '#lib/types/index.ts';
import { formatDisplayDate } from '#lib/utils/date-formatter.ts';

export const activity: Activity = {
	id: 'hadj-or-el-hadj-blogpost-2026',
	title:
		'Blog post: Hadj or El Hadj? Grounding AI Answers in a Digital Collection on Islam in West Africa',
	dateISO: '2026-12-02',
	date: formatDisplayDate('2026-12-02'),
	year: 2026,
	description:
		'Blog post in The Digital Orientalist on the MCP server and Agent Skill that let AI assistants search the Islam West Africa Collection and link their answers back to its records.',
	content: `
		<p>Glad to see my new post published in <a href="https://digitalorientalist.com/2026/12/01/hadj-or-el-hadj-grounding-ai-answers-in-a-digital-collection-on-islam-in-west-africa/" target="_blank" rel="noopener noreferrer">The Digital Orientalist</a>: “<a href="/publications/hadj-or-el-hadj-grounding-ai-answers-iwac-2026">Hadj or El Hadj? Grounding AI Answers in a Digital Collection on Islam in West Africa</a>”.</p>

		<p>In it, I write about building a <a href="/digital-humanities/iwac-mcp-server">Model Context Protocol (MCP) server</a> for the <a href="/digital-humanities/iwac">Islam West Africa Collection (IWAC)</a> so AI assistants can search the database across languages and link answers back to the website. I paired the server with a public <a href="https://github.com/fmadore/iwac-mcp-server/tree/main/.agents/skills/iwac-mcp" target="_blank" rel="noopener noreferrer">Agent Skill</a> that documents IWAC's corpus limits, some of my curatorial knowledge, and a research method, although models can still produce biased answers from their thin training data.</p>

		<p>My work on MCP servers owes a lot to <a href="https://newsletter.dancohen.org/archive/ai-and-libraries-archives-and-museums-loosely-coupled/" target="_blank" rel="noopener noreferrer">Dan Cohen</a> and <a href="https://encodingthepast.substack.com/p/model-context-protocol-and-a-vision" target="_blank" rel="noopener noreferrer">Joshua Sternfeld</a>, whose writing on MCP for libraries, archives, and historical research I discuss in the post.</p>
	`,
	tags: [
		'Blog Post',
		'IWAC',
		'MCP',
		'Artificial Intelligence',
		'Large Language Models',
		'Agent Skills',
		'Digital Humanities',
		'Digital Archives',
		'Islam',
		'West Africa'
	],
	type: 'publication',
	panelType: 'publication',
	url: 'https://digitalorientalist.com/2026/12/01/hadj-or-el-hadj-grounding-ai-answers-in-a-digital-collection-on-islam-in-west-africa/',
	image: 'images/publications/hadj-or-el-hadj-grounding-ai-answers-iwac-2026.webp',
	heroImage: {
		src: 'images/publications/hadj-or-el-hadj-grounding-ai-answers-iwac-2026.webp',
		alt: 'Logo of The Digital Orientalist: a black sun rising over a curved horizon on a grey ground, above the blog’s name in orange and dark grey.'
	}
};
