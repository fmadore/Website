import type { Communication } from '#lib/types/communication.ts';

export const definingItsOwnTermsHkadh2027: Communication = {
	id: 'defining-its-own-terms-hkadh-2027',
	title: 'Defining Its Own Terms: Source-Grounded Concept Definitions for African Research Data',
	authors: [
		'Frédérick Madore',
		{ name: 'Jiayu Yang', personId: 'jiayu-yang' },
		{ name: 'Oliver Baumann', personId: 'oliver-baumann' },
		{ name: 'Neeraj Thandayan Viswajith', personId: 'neeraj-thandayan-viswajith' },
		{ name: 'Durgesh Nandini', personId: 'durgesh-nandini' },
		{ name: 'Mirco Schönfeld', personId: 'mirco-schonfeld' }
	],
	date: '21 January 2027',
	dateISO: '2027-01-21',
	year: 2027,
	conference:
		'3rd Annual Conference of the Hong Kong Association for Digital Humanities (HKADH 2027), "Model/Making: Toward Generative Humanities"',
	location: 'The Education University of Hong Kong, Tai Po Campus',
	country: 'Hong Kong',
	type: 'poster',
	language: 'English',
	slidesUrl:
		'https://slides.frederickmadore.com/talks/2027-01-21-hong-kong-knowledge-gaps-and-mediated-access/',
	abstract: `Many authority records in the Africa Multiple Interactive Research Atlas (AMIRA), the research-data platform of the Africa Multiple Cluster of Excellence at the University of Bayreuth (Germany), carry a label, linked records and a Library of Congress Subject Headings (LCSH) or Wikidata identifier, but no definition. Those links identify a heading without explaining what a concept means or how the research catalogued in AMIRA uses it. This poster asks whether language models reading AMIRA’s own holdings can draft cited definitions that improve on borrowed descriptions and unassisted AI outputs.

Borrowing descriptions from external vocabularies or prompting a language model without tools leaves the catalogue dependent on outside framings. LCSH scope notes are often absent or limited to cataloguing rules; Wikidata provides one-line glosses and omits or mislabels many African concepts; unassisted models write from general training data and cite no sources. We propose instead to ground definitions in AMIRA’s own holdings, primarily the Cluster’s publications and partner collections such as the International Library of African Music’s journal African Music, alongside podcast and video transcripts and project research items. This approach brings Africa Multiple’s agenda of world-making from the vantage point of Africa into catalogue practice, while the new definitions sit beside existing LCSH and Wikidata links.

Upstream, Context-Aware Routing for Entity Linking (CAREL) disambiguates and reconciles AMIRA’s keywords with Wikidata identifiers. Building on those reconciled records, AMIRA’s Model Context Protocol (MCP) server gives language models structured, read-only access to catalogue metadata, transcripts and curator-authorised full texts. Candidate concepts are selected by full-text frequency and curatorial priority. For each concept, a model searches the holdings, reads relevant texts and drafts a concise definition in which every claim carries a short verbatim quotation and a link to its AMIRA record, or declines when evidence is insufficient. Automated checks verify each quotation against the cited record, while quotation-length limits respect restrictions on private full texts.

We present a pilot comparing four sources of definitions (LCSH, Wikidata, unassisted small language models and the same models reading AMIRA via MCP) across African musical concepts and the Cluster’s theoretical vocabulary. Automated verification, worked examples and blind pairwise evaluation show that reading the catalogue helps most where general training knowledge is thin, such as less-documented instruments and Cluster-specific concepts, whereas unassisted models remain competitive on widely documented topics. Because older holdings also carry outdated terminology, definitions remain dated, cited and open to revision. In the next phase, contributing researchers and subject specialists will review and revise the drafts to calibrate automated evaluation and retain editorial authority over how their work is represented.

In relation to Model/Making, the poster examines how external knowledge models and language models shape readers’ encounters with research collections. By testing passage-level retrieval and context-window limits alongside hosted runs, we also assess what locally deployed open-weight models require if research infrastructures are to sustain source-grounded curation without relying solely on commercial US providers.`,
	tags: [
		'AMIRA',
		'Africa Multiple',
		'Digital Humanities',
		'Artificial Intelligence',
		'Large Language Models',
		'AI Agents',
		'MCP',
		'Metadata',
		'Wikidata',
		'Data Sovereignty'
	],
	url: 'https://2027.hkadh.org/',
	urlLabel: 'Conference Website',
	image: 'images/communications/hkadh-2027.webp',
	heroImage: {
		src: 'images/communications/hkadh-2027-hero.webp',
		alt: 'Logo of HKADH 2027: the lowercase letters “hk” in white inside a solid blue circle, followed by “adh” in large blue lowercase letters and “2027” in smaller blue numerals, on a white ground.'
	},
	coordinates: {
		latitude: 22.4686,
		longitude: 114.1946
	},
	project: 'Digital Research Environment (University of Bayreuth)'
};
