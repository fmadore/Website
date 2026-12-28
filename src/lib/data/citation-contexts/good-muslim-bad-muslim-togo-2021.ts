import type { CitationContextSet } from '#lib/types/index.ts';

// Full run of 28 December 2026 (see src/lib/types/citationContext.ts).
export const goodMuslimBadMuslimTogo2021Contexts: CitationContextSet = {
	id: 'good-muslim-bad-muslim-togo-2021',
	model: 'Claude Sonnet 5.6',
	extracted: '2026-12-28',
	contexts: [
		{ citing: 'Q115606028', language: 'en', status: 'unread' },
		{
			citing: 'Q113528326',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'A range of authors have already noted the general suspicion and heightened scrutiny to which Muslim minority groups across Subsaharan Africa have been exposed since September 11, 2001 and, more recently, the rise of jihadi groups in the Sahel.',
					page: '185',
					citedAs: 'note 26'
				}
			]
		},
		{
			citing: 'Q141708188',
			language: 'id',
			status: 'quoted',
			passages: [
				{
					text: 'Partai-partai oposisi menggunakan agama Islam untuk memobilisasi masa dengan wacana penegakan hukum Islam, di lain pihak, pemerintah Togo melabeli mereka dengan kelompok radikal untuk mendapatkan dukungan dari negara Barat, yang secara terang-terangan mengkampanyekan anti radikalisme (Madore, 2021).',
					page: '29',
					citedAs: 'Madore, 2021'
				}
			]
		},
		{
			citing: 'Q127642102',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'For instance, in Togo where most top government and military officials were Kabre from the north, southern Togo remains a stronghold for opposition parties (Madore, 2021) […]',
					page: '74',
					citedAs: 'Madore, 2021'
				}
			]
		},
		{ citing: 'Q126689386', language: 'en', status: 'unread' },
		{ citing: 'Q141708183', language: 'fr', status: 'bibliography-only' },
		{
			citing: 'Q124097960',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'While men like Eyadéma take up considerable space in Togo’s postindependence politics, the role of Togolese women in this period has largely been neglected. This reflects a larger trend in the scholarship on nation building in Africa, which tends to focus more on elite male politicians to the detriment of marginalized communities, such as women, Muslims, and ethnic groups other than the Ewe and Kabye.',
					citedAs: 'note 91'
				},
				{
					text: 'For a recent exception to this, see Frédérick Madore, “‘Good Muslim, Bad Muslim’ in Togo: Religious Minority Identity Construction Amid a Sociopolitical Crisis (2017–2018),” The Journal of Modern African Studies 59, no. 2 (2021): 197–217.',
					citedAs: 'note 91',
					inNote: true
				}
			]
		},
		{
			citing: 'Q123192059',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Tout comme en 2010, le président Faure Gnassingbé avait remporté les scrutins de 2015 sans avoir mis en œuvre les réformes politico-électorales exigées par l’APG. Par conséquent, une crise postélectorale avait éclaté en 2017 (Madore 2021; Abdou 2019) entrainant plusieurs morts et blessés (Kohnert 2019a, 13).',
					page: '148',
					citedAs: 'Madore 2021'
				}
			]
		}
	]
};
