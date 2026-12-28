import type { CitationContextSet } from '#lib/types/index.ts';

// Pilot run of 12 October 2026, and the full run of 28 December (see src/lib/types/citationContext.ts).
export const salafismCoteDivoire2016Contexts: CitationContextSet = {
	id: 'salafism-cote-divoire-2016',
	model: 'Claude Haiku 5.5',
	extracted: '2026-10-12',
	contexts: [
		{
			citing: 'https://de.wikipedia.org/wiki/Sunniten',
			language: 'de',
			status: 'quoted',
			passages: [
				{
					text: 'Nachdem sie 1993 mit anderen islamischen Organisationen den Conseil National Islamique (CNI – „Nationaler Islamischer Rat“) gründete, hat sie diesen 2005 wieder verlassen und rivalisiert heute mit ihm.',
					citedAs: 'Madore 2016, 426'
				}
			]
		},
		{ citing: 'Q116777856', language: 'fr', status: 'unread' },
		{
			citing: 'Q113528286',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'L’Association des Musulmans sunnites de Côte d’Ivoire (AMSCI), le principal mouvement de tendance wahhabite du pays, ne s’en dota qu’en 2014.',
					page: '55',
					citedAs: 'note 7'
				},
				{
					text: 'Sur le développement de l’AMSCI depuis les années 1990, voir Madore (2016b).',
					page: '55',
					citedAs: 'note 7',
					inNote: true
				}
			]
		},
		{
			citing: 'Q113528262',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'Temporal concerns can divide Salafis as well: Cote d’Ivoire’s national Wahhabi organization became moribund for much of the 1980s because of a dispute between factions divided by class and nationality.',
					citedAs: 'note 10'
				},
				{
					text: 'In Cote d’Ivoire, returning scholars, including the country’s first doctor of Islamic theology (Moustapha Sy, who lived in Saudi Arabia for more than two decades), revitalized the Salafi movement in the country after internal squabbling had paralyzed its foremost national association.',
					citedAs: 'note 22'
				},
				{
					text: 'The founder of an NGO in Cote d’Ivoire claimed that his organization built hundreds of mosques and madrasas with help from Saudi funders.',
					citedAs: 'note 43'
				}
			]
		},
		{
			citing: 'Q67202893',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Pourtant, le mouvement a connu une évolution remarquable ces dernières décennies (Madore 2016, Binaté 2017b).',
					page: '226',
					citedAs: 'Madore 2016'
				}
			]
		},
		{
			citing: 'Q113531132',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Longtemps en retrait par rapport aux affaires politiques, il affiche toutefois clairement son respect de la légalité constitutionnelle (Madore, 2016).',
					page: '250',
					citedAs: 'Madore, 2016'
				}
			]
		},
		{
			citing: 'Q130297936',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'With Salafi organizations such as Boko Haram, Al-Shabbab, and Al Qaeda in the Islamic Maghreb, along with the role of Salafists in the conflict in Mali, so-called “African Salafism” has been an important and vibrant political movement since the 1990s (Madore 2016: 419).',
					page: '21',
					citedAs: 'Madore 2016: 419'
				},
				{
					text: 'The goal of these movements is to “de-Africanize and purify Islam” by rejecting elements of local Islamic practice that are not a part of “the true and authentic Islam” (ibid.: 419).',
					page: '21',
					citedAs: 'ibid.: 419'
				}
			]
		},
		{
			citing: 'Q120529388',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'In addition, Ceemuci activists on the campuses of the Universities of Cocody and Abobo-Adjame, Abidjan, Côte d’Ivoire, West Africa, also experienced discrimination that they were prohibited from wearing sirwal and niqab in their campus institutions, even these attributes reaped a long controversy (Madore 2016, 46:430).',
					page: '35',
					citedAs: 'Madore 2016, 46:430'
				}
			]
		},
		{
			citing: 'Q141697078',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Les deux présentent une parenté importante avec les discours de l’islam salafi, que l’on reconnaît à son souci de « purify Islam by rejecting unlawful/illicit innovations (bidaʿ) and popular associationism that combines syncretism, idolatry, and polytheism (shirk, i.e., the deification or worship of anyone or anything other than Allah) », comme le résume Frédéric Madore (Madore, 2016, p. 419).',
					page: '148',
					citedAs: 'Madore, 2016, p. 419'
				},
				{
					text: 'Il semblerait donc que tant les engagements militants des AEEMCIStes que leur rapport aux djinns témoignent d’une certaine popularisation de l’islam salafi dans les milieux musulmans ivoiriens, propulsée notamment par le dynamisme de l’AMSCI, qui, ces dernières années, a su se hisser parmi les associations islamiques les plus importantes de la Côte d’Ivoire (Madore 2016).',
					page: '148',
					citedAs: 'Madore 2016'
				}
			]
		},
		{
			citing: 'Q114051525',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'There are, in addition, a number of shorter studies gradually emerging, focusing on Salafism in Nigeria (Brigalglia 2012), Sudan (Salomon 2009), Niger (Sounaye 2017), South Africa (Dumbe 2011; Dumbe and Tayob 2011), Côte d’Ivoire (Madore 2016), and Burkina Faso (Issa 2009).',
					page: '174–175',
					citedAs: 'Madore 2016'
				}
			]
		},
		{
			citing: 'Q114051504',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'Many Ivoirian Salafis have long avoided open confrontation with those they criticize on religious grounds (Madore 2016); and, well before Salafism’s arrival, Muslim status was a potential hedge against being enslaved by the nineteenth-century Muslim polity of Odienné.',
					page: '145',
					citedAs: 'Madore 2016'
				}
			]
		},
		{ citing: 'Q116057060', language: 'fr', status: 'bibliography-only' },
		{
			citing: 'Q141697079',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'For some African countries, historical and ethnographic accounts show that founders of fundamentalist groups indeed studied in Saudi Arabia or Egypt.',
					page: '6',
					citedAs: 'note 5'
				},
				{
					text: 'Studies of Guinea (Kaba 1976) link the conservative movement to Egypt-trained students, while work on Ivory Coast highlight the role of students studying at Saudi Arabia and Egypt (Madore 2016).',
					page: '6',
					citedAs: 'Madore 2016',
					inNote: true
				},
				{
					text: 'Moreover, they empowered women to participate formally in Islam by taking on leadership roles, establishing women’s associations, and teaching religious education to other women (Madore 2016; Loimeier 2009).',
					page: '12',
					citedAs: 'Madore 2016'
				},
				{
					text: 'Scholars emphasize various methods of ideological dissemination, including mosque sermons and religious classes as well as formal organizations and cultural production.',
					page: '28',
					citedAs: 'note 43'
				},
				{
					text: 'See Madore (2016) for Ivory Coast, Cantone (2012) for Senegal, Sounaye (2015) for Nigeria, Kaba (1976) for Guinea, Østebø (2011) for Ethiopia.',
					page: '28',
					citedAs: 'Madore (2016)',
					inNote: true
				}
			]
		},
		{
			citing: 'Q113528340',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Cela a eu pour résultats l’ouverture des sphères d’influence et d’autorité à une nouvelle et jeune génération de dirigeants, la restructuration de la sphère islamique et la constitution de diverses formations sociales salafistes dans la région.',
					page: '417',
					citedAs: 'note 39'
				}
			]
		},
		{
			citing: 'Q124645581',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'Toute une partie de la jeunesse, souvent d’ailleurs très critique vis-à-vis du leadership des aînés (F. Madore 2016a), a pris le flambeau de la religion dans les universités.',
					page: '24',
					citedAs: 'F. Madore 2016a'
				}
			]
		},
		{
			citing: 'Q121541367',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'Though Salafi groups have grown in influence among Muslims since the 1990s, they have been careful to distance themselves from jihadist narratives.',
					page: '10',
					citedAs: 'note 45'
				}
			]
		},
		{
			citing: 'Q116645315',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'A similar attack took place in March in a beach town outside Abidjan, the capital of Ivory Coast (Madore 2016).',
					page: '70',
					citedAs: 'Madore 2016',
					checkedBy: 'reader'
				}
			]
		},
		{
			citing: 'Q130293342',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: "The transition to democracy in Nigeria in 1999 marked a significant turning point, underscoring the energy sector's centrality to the nation's vitality (Madore, 2016).",
					page: '11',
					citedAs: 'Madore, 2016'
				}
			]
		},
		{
			citing: 'Q115964886',
			language: 'en',
			status: 'quoted',
			passages: [
				{
					text: 'In the early 2000s, his godson Dr Moussa Farouk Fadiga, also a graduate of a Saudi university, followed suit by creating the NGO Maktab Ta Awoun to assist the Association des musulmans sunnites de Côte d’Ivoire (AMSCI, Association of Sunni Muslims of Côte d’Ivoire). This step, occurring when the movement was being reorganized, influenced the choice of Moussa Farouk as the president of AMSCI in 2007.',
					page: '218',
					citedAs: 'note 39'
				}
			]
		},
		{ citing: 'Q141697076', language: 'fr', status: 'bibliography-only' },
		{ citing: 'Q141708184', language: 'en', status: 'unread' },
		{ citing: 'Q141708130', language: 'en', status: 'unread' },
		{
			citing: 'Q141697091',
			language: 'id',
			status: 'quoted',
			passages: [
				{
					text: 'Dalam literatur, sebagian organisasi ini memiliki akar reformis-Salafi, tetapi dalam konteks Pantai Gading mereka cenderung berkembang sebagai aktor non-kekerasan yang menegaskan jarak dari jihadisme bersenjata.',
					page: '235',
					citedAs: 'note 4'
				},
				{
					text: 'Oleh karenanya komunitas ini tidak berjalan lama dan menimbulkan dinamika internal organisasi Islam seperti krisis berkepanjangan pada dekade 1980-an, mendorong terjadinya transformasi ideologis dan organisatoris.',
					page: '239',
					citedAs: 'note 18'
				},
				{
					text: 'Transformasi ini ditandai secara institusional melalui perubahan nama organisasi besar AMOCI menjadi Association des Musulmans Sunnites de Côte d’Ivoire (AMSCI) pada tahun 1997 (diresmikan pada 2001), sebagai upaya Redefinisi identitas muslim salafi Orthodoks ke muslim yang lebih moderat serta perluasan legitimasi nilai-nilai tersebut dalam Sosial-keagamaan.',
					page: '239',
					citedAs: 'note 19'
				},
				{
					text: 'Frédérick Madore menunjukkan bahwa dinamika internal gerakan ini pada 1990-an dan 2000-an mengarah pada penguatan organisasi, pembinaan kader, ekspansi pendidikan, dan pencarian legitimasi publik, bukan pada pembenaran kekerasan. Bahkan ketika memiliki akar Salafi, gerakan ini lebih tepat dipahami sebagai arus legalis dan dakwahis daripada gerakan militan.',
					page: '240',
					citedAs: 'note 20'
				}
			]
		},
		{
			citing: 'Q142346669',
			language: 'en',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'The result of these developments has been the opening up of spheres of influence and authority for a new and younger generation of leaders, the restructuring of the Islamic sphere (Gomez-Perez and Madore 2013; Madore 2016), and the constitution of various Salafi social formations across the region (Kobo 2012; Iddrisu 2012; Sounaye 2016).',
					page: '170',
					citedAs: 'Madore 2016'
				}
			]
		},
		{
			citing: 'Q142564852',
			language: 'fr',
			status: 'bibliography-only',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28'
		},
		{ citing: 'Q141755812', language: 'en', status: 'unread' },
		{
			citing: 'Q142221396',
			language: 'fr',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'La crise entre les wahhabites et non-wahhabites (traditionnalistes) en Côte d’Ivoire (M. Miran, 1998 ; A. A. Diffi Yao, 2015 ; F. Madore, 2016) est résumée par l’expression prosaïque de conflit des « bras croisés » ; la position des bras désignant les wahhabites lorsqu’ils sont repliés (bras croisés) et les traditionnalistes lorsqu’ils ne le sont pas (bras ballants).',
					page: '136',
					citedAs: 'F. Madore, 2016'
				}
			]
		},
		{
			citing: 'Q142346602',
			language: 'en',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: "Far from becoming radicalized and despite increasing levels of activism, the country's Salafi elites and main national associations demonstrated civic engagement and opposition to terrorism. They also increased their participation in socio-economic activities as well as their willingness to act as an intermediary between the Muslim community and the country's political leadership (Madore, 2016).",
					page: '18',
					citedAs: 'Madore, 2016'
				}
			]
		},
		{
			citing: 'Q115705828',
			language: 'fr',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Plus arabophone que francophone, longtemps en retrait par rapport à l’État, le leadership du CODIS tente désormais de s’imposer sur la scène publique, en affichant clairement son respect de la légalité constitutionnelle.',
					citedAs: 'note 24'
				}
			]
		}
	]
};
