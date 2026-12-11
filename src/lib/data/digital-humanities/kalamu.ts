import type { DigitalHumanitiesProject } from '#lib/types/digitalHumanities.ts';

export const kalamu: DigitalHumanitiesProject = {
	id: 'kalamu',
	title: 'Kalamu',
	years: '2026-',
	shortDescription:
		'A free, open-source app for researchers on Windows and macOS: read scanned and handwritten documents, transcribe interviews and analyse texts with Gemini, OpenAI, Claude, Mistral, your own server or offline local models, check every result against its source, and gather the sources into searchable projects. In the Microsoft Store and, for Mac, on GitHub.',
	description: `
		<p>More and more colleagues ask me how to use AI to transcribe their recordings and read their documents. The <a href="/digital-humanities/iwac-ai-pipelines">Python pipelines</a> behind the Islam West Africa Collection already do this, but they assume some technical comfort: Python, a terminal and a configuration file. Kalamu packages the same workflows as an ordinary desktop app for Windows and macOS. Install it, paste an API key, pick a file or a folder and press Start.</p>

		<p><em>Kalamu</em> is Swahili for pen, from the Arabic <em>qalam</em>. It has <a href="https://kalamu.frederickmadore.com/" target="_blank" rel="noopener noreferrer">its own website</a>, with a guide in English and French that runs a first job in ten minutes. It is in the <a href="https://apps.microsoft.com/detail/9MXT5555BZ1H" target="_blank" rel="noopener noreferrer">Microsoft Store</a> for Windows 11, and a signed and notarised Mac version for Apple Silicon (macOS 14 or later) is on <a href="https://github.com/fmadore/Kalamu/releases" target="_blank" rel="noopener noreferrer">GitHub</a>. The interface is in English and French.</p>

		<h2>What it does</h2>
		<ul>
			<li><strong>Extract text</strong> from PDFs, images and digital-library volumes fetched from a IIIF manifest, printed or handwritten (newspapers in columns, letters, registers, manuscripts), keeping the lines as on the page or joining them into running text; rotate or crop photographs, and read a folder of photographs of one letter or file as a single document</li>
			<li><strong>Transcribe audio and video</strong> with speakers and timestamps, the speakers given their real names and long recordings split at pauses, in the cloud or offline with Whisper; public YouTube videos are transcribed from their link</li>
			<li><strong>Analyse texts</strong> with fields you define, as you would brief a research assistant: a summary, the people, places and organisations a document names, its tone with a reason, themes from your own list, or the question, argument, methods and findings of a scholarly publication</li>
			<li><strong>Analyse interviews</strong>: themes and quotable passages, each backed by verbatim quotes with the speaker and the timestamp, against your own codebook or interview guide</li>
			<li><strong>Make tables of contents and registers</strong>: one entry per article of a newspaper issue or archival file, with pages, authors and summary, or a directory or register turned into a spreadsheet with one row per entry, in columns you choose, with entries followed across page breaks if you ask</li>
			<li><strong>Correct and translate</strong>: noisy OCR from a digital library cleaned up page by page, keeping the spelling of the time, with every change shown against the original, or a text translated beside its source</li>
		</ul>

		<h2>Checked against the source</h2>
		<p>AI output can be fluent and wrong. Every result opens beside its source, page by page or line by line of a recording. Run two models on the same page and every word where they disagree is highlighted; the regions a model detected can be laid over the scan, and a box drawn round a marginal note or a faint line re-reads just that passage. Corrections are kept apart from the AI's text, which is never overwritten, and each page is marked as reviewed. Comparing models on the same documents measures their error rates against the corrected pages, and a project's <em>What to check</em> list gathers everything that failed, was cut short or still needs review.</p>

		<h2>From a folder of scans to a project</h2>
		<ul>
			<li><strong>Projects</strong> with collections and tags, saved as a single file to move or share, each document keeping every result read from it and described as an archive would describe it (repository, fonds, shelfmark, citation) or filled from a Zotero export</li>
			<li><strong>Search by words or by meaning</strong> across a project's corrected text, ignoring accents and Arabic diacritics, with a 2D map of the documents that cluster together and short cited answers checked word for word</li>
			<li><strong>Screening against a research question</strong>: a model explains which documents are relevant, citing exact passages and pages, and you decide which to keep</li>
			<li><strong>A dictionary of names and pseudonyms</strong> that gathers the people, places and terms the analyses found under canonical labels, with model-suggested merges you accept, edit or reject, and exports a pseudonymised copy of a transcript or text</li>
			<li><strong>Pipelines and workflows</strong>: a job's settings saved to rerun on the next batch, and reading and analysis chained into steps that pause for your review</li>
			<li><strong>Exports with provenance</strong>: plain text, Markdown, Word, JSON, CSV, Excel, subtitles, searchable PDF, ALTO XML, PAGE XML and REFI-QDA (<code>.qdpx</code>), each with a <code>provenance.json</code> recording the corrected and the original text, the model, the prompt and the settings, ready to cite in a methods section</li>
		</ul>

		<h2>Cloud or offline</h2>
		<p>With your own key, Kalamu works with Google Gemini, OpenAI, Anthropic Claude and Mistral (whose OCR places each word on the page, and which also hosts Z.ai and DeepSeek models), or points at a server of your own such as Ollama or a university's OpenAI-style service. Offline, after a single download, it transcribes with Whisper, reads clean print with Tesseract and degraded print, columns and tables with LightOnOCR-3 and GLM-OCR, runs analyses, tables of contents, corrections and translations with Gemma 4 (weaker than the cloud models and so worth checking), and powers offline semantic search and the 2D document map with EmbeddingGemma 2.</p>

		<h2>What it costs to run</h2>
		<p>The app is free, and every feature stays free. Offline work costs nothing. The cloud providers bill their own usage to your own key, with no subscription or mark-up. Kalamu estimates each model's cost before anything is sent and lets you set per-job and monthly spending ceilings; a long document can be tried on three pages first, work is saved piece by piece so an interrupted job resumes and nothing is paid for twice, and large collections can go through the providers' batch services at about half the price. The <a href="https://kalamu.frederickmadore.com/guide/costs.html" target="_blank" rel="noopener noreferrer">guide</a> explains what a job costs and how to pay less.</p>

		<h2>How it's built</h2>
		<p>A <a href="https://tauri.app/" target="_blank" rel="noopener noreferrer">Tauri</a> app with a Rust engine and a <a href="https://svelte.dev/docs/kit" target="_blank" rel="noopener noreferrer">SvelteKit</a> front end, native on x64 and ARM64 Windows and on Apple Silicon Macs. The prompts, provider clients and provenance format are ported from the Python pipelines, and the app's plumbing (API keys in Windows Credential Manager or the macOS Keychain, the local Whisper engine, store packaging) is shared with <a href="/digital-humanities/live-translation">Live Translation and Subtitles</a>. Before the first job with a provider, Kalamu says what will be sent and asks to go ahead; files then go straight from the computer to that provider, and offline nothing leaves it. A sensitive project can be locked to <em>Keep on this computer</em> so Kalamu refuses every cloud or network call for its documents. Originals are never altered, and nothing reaches me: no files, results, keys or telemetry. The code is <a href="https://github.com/fmadore/Kalamu/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">MIT</a>.</p>
	`,
	imageUrl: '/images/digital-humanities/kalamu.webp',
	order: 1,
	application: {
		status: 'released',
		operatingSystem: 'Windows 11, macOS 14+',
		architectures: ['x64', 'ARM64'],
		licence: 'MIT',
		interfaceLanguages: ['English', 'French']
	},
	links: [
		{
			url: 'https://kalamu.frederickmadore.com/',
			label: 'kalamu.frederickmadore.com'
		},
		{
			url: 'https://apps.microsoft.com/detail/9MXT5555BZ1H',
			label: 'Microsoft Store',
			type: 'install'
		},
		{
			url: 'https://github.com/fmadore/Kalamu/releases',
			label: 'GitHub releases',
			type: 'install'
		},
		{ url: 'https://github.com/fmadore/Kalamu', label: 'Kalamu', type: 'code' }
	],
	skills: [
		'Rust',
		'Tauri',
		'SvelteKit',
		'Svelte 5',
		'TypeScript',
		'LLM',
		'Prompt Engineering',
		'OCR',
		'HTR',
		'Audio Transcription',
		'Whisper',
		'NER',
		'Sentiment Analysis',
		'Reproducible Research'
	],
	seoKeywords: [
		'Kalamu',
		'OCR',
		'handwritten text recognition',
		'HTR',
		'interview transcription',
		'qualitative interview analysis',
		'semantic search',
		'ALTO XML',
		'PAGE XML',
		'REFI-QDA',
		'IIIF',
		'Ollama',
		'pseudonymisation',
		'speech to text',
		'Whisper',
		'Gemini',
		'OpenAI',
		'Claude',
		'Mistral',
		'research software',
		'Tauri',
		'Rust',
		'Microsoft Store',
		'Windows',
		'macOS',
		'digital humanities',
		'African studies'
	]
};
