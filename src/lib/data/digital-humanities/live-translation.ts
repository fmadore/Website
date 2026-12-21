import type { DigitalHumanitiesProject } from '#lib/types/digitalHumanities.ts';

export const liveTranslation: DigitalHumanitiesProject = {
	id: 'live-translation',
	title: 'Live Translation and Subtitles',
	years: '2026-',
	shortDescription:
		'A free app for Windows, macOS and Linux that puts live captions and translations over meetings, video calls and slides, offline with Whisper or Cohere Transcribe or through Gemini, Qwen, OpenAI, DeepL and Mistral, and can send them into Zoom. Built for a bilingual workshop at STIAS, now in the Microsoft Store, the Mac App Store and on GitHub.',
	description: `
		<p>A desktop app that captions a room as people speak. It listens to a microphone, the computer's own sound or a single application such as Teams or Zoom, and shows the words in a transparent overlay that sits over the slides or the call, always on top and out of the mouse's way, and remembers its spot for each display setup.</p>

		<p>I first wrote it for the <a href="https://fmadore.github.io/stias-dh-ai-workshop-2026/" target="_blank" rel="noopener noreferrer">Digital Humanities and Artificial Intelligence in African Studies</a> <a href="/communications/stias-dh-ai-african-studies-workshop-2026">workshop</a> at the Stellenbosch Institute for Advanced Study, 21–24 September 2026, where papers and discussion ran in English and French and part of the audience joined online. It has since grown into a general tool, documented on <a href="https://live-translation.frederickmadore.com/" target="_blank" rel="noopener noreferrer">its own website</a> and published in the <a href="https://apps.microsoft.com/detail/9PFB8LR3RR9X" target="_blank" rel="noopener noreferrer">Microsoft Store</a> for Windows 11 and the <a href="https://apps.apple.com/us/app/live-translation-subtitles/id6831243754" target="_blank" rel="noopener noreferrer">Mac App Store</a> for Apple Silicon Macs (macOS 15 or later), with an interface in English, French and German. A signed and notarised Mac disk image (also available via Homebrew) and Linux x64 packages (<code>.deb</code>, <code>.rpm</code> and AppImage) are on <a href="https://github.com/fmadore/Live-translation/releases" target="_blank" rel="noopener noreferrer">GitHub</a>.</p>

		<h2>What it does</h2>
		<ul>
			<li><strong>Offline subtitles</strong>: Whisper runs on your own computer in 99 languages, or detects the language itself, and Cohere Transcribe offers faster, more accurate recognition in 14 of them, on the graphics processor where there is one, with no account, API key or internet connection; the audio never leaves the machine</li>
			<li><strong>Offline translation into English</strong>, with the same Whisper models</li>
			<li><strong>Cloud translation</strong> through Google Gemini, into 78 languages, Qwen LiveTranslate, into 60, DeepL, into 42 (experimental, with a paid DeepL API plan), or OpenAI, into 13; Gemini, OpenAI and Mistral also offer same-language subtitles. If a cloud service drops out mid-event, one click moves that source to offline Whisper or Cohere in the same session</li>
			<li><strong>Any audio source</strong>: a room microphone, the computer's sound, a single application (Windows and macOS), or the microphone and the computer's sound together</li>
			<li><strong>Bilingual audiences</strong>: two translation languages at once, or the original speech beneath the translation</li>
			<li><strong>Readable captions</strong>: adjustable font, size, colour, contrast and reading pace, from a fitted window to a steady teleprompter view, right-to-left scripts included, with hesitations such as “um” hidden by a filler-word list of your own</li>
			<li><strong>Running a meeting</strong>: profiles for rooms used regularly, custom lists of up to 1,000 speaker names and specialist terms, a break notice while captions are paused, keyboard shortcuts, and support for Narrator and contrast themes</li>
			<li><strong>Quick dictation to clipboard</strong>: dictate into a microphone through any local or cloud engine (including live translation) and copy plain text straight to the clipboard without showing the overlay or touching a meeting transcript</li>
			<li><strong>Captions in Zoom</strong>: one caption language sent straight to a Zoom meeting's own caption bar with the host's API token, so attendees install nothing</li>
			<li><strong>A transcript to keep</strong>: search it live, mark where one talk ends and the next begins, copy the last few minutes, export it as text, Markdown, or SRT and WebVTT subtitle files, and, if you turn it on, keep a local history of past sessions to search and reopen</li>
		</ul>

		<h2>What it costs to run</h2>
		<p>Captioning with Whisper or Cohere Transcribe is free. The cloud services use your own account and bill per minute of streamed audio, so a session costs money for as long as it is open: roughly $0.30–3 an hour for translation and $0.25–1 for subtitles. The app shows a running estimate, and an optional spending guard warns when it passes a limit you set. The <a href="https://live-translation.frederickmadore.com/#engines" target="_blank" rel="noopener noreferrer">website</a> gives each provider's rates and the date they were checked.</p>

		<h2>How it's built</h2>
		<p>A <a href="https://tauri.app/" target="_blank" rel="noopener noreferrer">Tauri</a> app with a Rust core and a <a href="https://svelte.dev/docs/kit" target="_blank" rel="noopener noreferrer">SvelteKit</a> front end, native on x64 and ARM64 Windows, Apple Silicon Macs and Linux x64 (PulseAudio or PipeWire, with the overlay working best on X11). Rust handles audio capture, the local Whisper and Cohere engines and the streaming connections to the cloud services, including timeouts and reconnection. API keys stay in Windows Credential Manager, the macOS Keychain or the Linux desktop keyring (Secret Service), the app asks before it first sends audio to a provider, and no audio, transcript or usage data ever reaches me. The code is <a href="https://github.com/fmadore/Live-translation/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">MIT</a>.</p>
	`,
	imageUrl: '/images/digital-humanities/live-translation.webp',
	order: 2,
	application: {
		status: 'released',
		operatingSystem: 'Windows 11, macOS 15+, Linux (x64)',
		architectures: ['x64', 'ARM64'],
		licence: 'MIT',
		interfaceLanguages: ['English', 'French', 'German']
	},
	links: [
		{
			url: 'https://live-translation.frederickmadore.com/',
			label: 'live-translation.frederickmadore.com'
		},
		{
			url: 'https://apps.microsoft.com/detail/9PFB8LR3RR9X',
			label: 'Microsoft Store',
			type: 'install'
		},
		{
			url: 'https://apps.apple.com/us/app/live-translation-subtitles/id6831243754',
			label: 'Mac App Store',
			type: 'install'
		},
		{
			url: 'https://github.com/fmadore/Live-translation/releases',
			label: 'GitHub releases',
			type: 'install'
		},
		{ url: 'https://github.com/fmadore/Live-translation', label: 'Live-translation', type: 'code' },
		{
			url: 'https://fmadore.github.io/stias-dh-ai-workshop-2026/',
			label: 'STIAS workshop website'
		},
		{
			url: 'https://github.com/fmadore/stias-dh-ai-workshop-2026',
			label: 'stias-dh-ai-workshop-2026',
			type: 'code'
		}
	],
	skills: [
		'Rust',
		'Tauri',
		'SvelteKit',
		'Svelte 5',
		'TypeScript',
		'WebSocket',
		'Real-time Audio',
		'Speech Recognition',
		'Whisper',
		'Machine Translation',
		'LLM',
		'Accessibility',
		'Internationalisation'
	],
	seoKeywords: [
		'live translation',
		'live captions',
		'subtitles',
		'speech translation',
		'realtime speech recognition',
		'conference accessibility',
		'hybrid conference',
		'Tauri',
		'Rust',
		'Gemini',
		'OpenAI',
		'Mistral Voxtral',
		'DeepL',
		'Qwen LiveTranslate',
		'Whisper',
		'Cohere Transcribe',
		'offline transcription',
		'Zoom captions',
		'Microsoft Store',
		'Mac App Store',
		'Windows',
		'macOS',
		'Linux',
		'digital humanities',
		'African studies'
	]
};
