import type { CitationContextSet } from '#lib/types/index.ts';

// Pilot run of 12 October 2026, and the full run of 28 December (see src/lib/types/citationContext.ts).
export const spherePubliqueMusulmaneContexts: CitationContextSet = {
	id: 'sphere-publique-musulmane',
	model: 'Claude Haiku 5.5',
	extracted: '2026-10-12',
	contexts: [
		{ citing: 'Q116777856', language: 'fr', status: 'unread' },
		{
			citing: 'Q124645581',
			language: 'fr',
			status: 'quoted',
			passages: [
				{
					text: 'En dehors du domaine doctrinal, il investit les questions sociales, culturelles et politiques (F. Madore, 2016b).',
					page: '13',
					citedAs: 'F. Madore, 2016b'
				}
			]
		},
		{ citing: 'Q141697076', language: 'fr', status: 'bibliography-only' },
		{
			citing: 'Q126811639',
			language: 'en',
			status: 'bibliography-only',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28'
		},
		{
			citing: 'Q115964139',
			language: 'en',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'In the wake of persistent conflicts within Burkinabe Islam, AEEMB and CERFI had been created in 1985 and 1989, respectively, to bring together mainly Muslim pupils, students, and employees of secular Burkinabe schools.',
					page: '46',
					citedAs: 'note 23 (Madore 2016a, 91–92)'
				},
				{
					text: 'At the time, as Frédérick Madore notes, it was thought, rightly or wrongly, that secular public schools could only produce individuals who were barely religious, if not antireligious.',
					page: '46',
					citedAs: 'note 28 (Madore 2016a, 91–92)'
				},
				{
					text: 'In contrast to FAIB’s previous apolitical stance, Muslims now believe that through the organization, their position and role in the state should involve the construction of public spaces, civil society, and modes of political participation – in a word, the appropriation of the tools of modernity.',
					page: '53',
					citedAs: 'note 50 (Madore 2016a)'
				}
			]
		},
		{
			citing: 'Q122948173',
			language: 'en',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Frédérick Madore is already the author of La construction d’une sphère publique musulmane en Afrique de l’Ouest (Presses de l’Université Laval/Hermann, 2016). The database is thus the continuation of Madore’s work in a digital form.',
					page: '325'
				}
			]
		},
		{
			citing: 'Q117802542',
			language: 'en',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Particularly original features of the site are two digital exhibits, one on pilgrimage to Mecca from Burkina Faso and its organization, and the other on student activism. Both of these themes reflect aspects of Madore’s own research.',
					page: '4',
					citedAs: 'note 1'
				}
			]
		},
		{
			citing: 'Q113524317',
			language: 'fr',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Après la phase des médias classiques (radio et télévision) qui marquèrent la décennie 90 et le début des années 2000 (Savadogo et Gomez-Perez, 2011 ; Samson, 2011), le milieu des années 2000 fut celui de la création de sites web comme voies de prosélytisme et d’affirmation religieuse dans un paysage religieux burkinabè très diversifié et concurrentiel (Gomez-Perez et Madore, 2013 ; Madore, 2016a, 2016b, 2016c).',
					page: '23',
					citedAs: 'Madore, 2016a'
				}
			]
		},
		{
			citing: 'Q113524312',
			language: 'fr',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Au Burkina Faso, le salafisme a pris ses racines avec la reconnaissance officielle du MS en 1973 et a su s’imposer dans plusieurs quartiers de la ville de Ouagadougou (Cissé 2009 ; Audet-Gosselin et Gomez-Perez 2011 ; Gomez-Perez 2012 ; Madore 2016).',
					page: '215',
					citedAs: 'Madore 2016'
				}
			]
		},
		{
			citing: 'Q113524571',
			language: 'fr',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Au Burkina Faso comme dans toute l’Afrique de l’Ouest, les années 1980 sont marquées par l’apparition d’associations islamiques (Cissé, 2007) qui participent à la vie publique au nom de la religion (Madore, 2016).',
					page: '12',
					citedAs: 'Madore, 2016'
				},
				{
					text: 'Les musulmans mesurent l’importance de ne pas se laisser distancier par les chrétiens qui ont une longueur d’avance en la matière (Madore, 2016 ; Gomez-Perez et Savadogo, 2011).',
					page: '98',
					citedAs: 'Madore, 2016'
				}
			]
		},
		{
			citing: 'Q142564991',
			language: 'fr',
			status: 'bibliography-only',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28'
		},
		{
			citing: 'Q113524333',
			language: 'fr',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'La communauté musulmane s’organise avec la création de la CMHV (Communauté musulmane de la Haute-Volta) en 1962 (Cissé, 2015 ; Madore, 2016), qui remplace l’UCM (Union culturelle musulmane) créée dans les années 1940 à Bobo-Dioulasso (Saint-Lary, 2012), et qui deviendra par la suite CMBF (Communauté musulmane du Burkina Faso).',
					page: '184',
					citedAs: 'Madore, 2016'
				},
				{
					text: 'En 1973, suite à des scissions, le « mouvement sunnite » regroupant les wahhabites est créé et la confrérie Tijâniyya fonde l’AIT, l’association islamique de la Tijâniyya (Cissé, 2015 ; Madore, 2016 ; Saint-Lary, 2012).',
					page: '184',
					citedAs: 'Madore, 2016'
				},
				{
					text: 'Dans la capitale burkinabè, l’islam continue à investir la place publique au cours des décennies qui suivent, avec la présence d’élites francophones et arabophones (Madore, 2016 ; Saint-Lary, 2012) et la création d’associations comme l’AEEMB (Association des élèves et étudiants musulmans du Burkina) et le Cerfi (Cercle d’études, de recherches et de formation islamiques).',
					page: '184',
					citedAs: 'Madore, 2016'
				}
			]
		},
		{
			citing: 'Q114243315',
			language: 'fr',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Cependant, ce type d’études demeure rare dans le cadre burkinabè, où l’étude des médias est surtout centrée sur les formes traditionnelles telles que les journaux imprimés (Balima et Frère, 2003), et où l’étude de l’utilisation des médias par les organisations religieuses a surtout mis en évidence l’établissement de stations de radio et de télévision, ainsi qu’une implantation balbutiante sur les plateformes numériques (Madore, 2016 ; Savadogo et Gomez-Perez, 2011).',
					page: '72',
					citedAs: 'Madore, 2016'
				}
			]
		},
		{
			citing: 'Q113528371',
			language: 'en',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'From Senegal to Niger, Islam took centre stage, prompting structural reconfigurations, ideological appropriations, and political articulations, which in certain cases have transformed the socio-political dynamics.',
					page: '107',
					citedAs: 'note 26'
				},
				{
					text: 'Decolonial politics, especially towards the former colonial power France, which still exerts a major influence in the region, the desire among a growing segment of the population to free themselves from secular elites and Western models of social development (family planning, education), and the activism of Salafi entrepreneurs seeking to remedy the moral corruption of the society, their main battleground, have fuelled current developments in the region, in particular Jihadism.',
					page: '108',
					citedAs: 'note 32'
				}
			]
		},
		{
			citing: 'Q113867224',
			language: 'en',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Aside from the Tablighi Jama’at, some of the prominent, newer Islamic associations or organizations one could cite include: Cercle d’Études, de recherches et de formation islamiques (Cercle for Islamic Study, Research, and Training) or CERFI, an organization founded by francophone Muslim youths in Burkina Faso (see Madore 2016); Ançar Dine (literally, “the helpers of the religion”), the modernist Islamic organization the charismatic preacher Chérif Ousmane Madani Haïdara founded in Mali (see Soares 2016); the Dahiratoul Moustarchidina wal Moustarchidaty (the “Moustarchidine”), a vibrant youth movement that emerged from within the Tivaouane branch of the Tijaniyya in Senegal (see Villalón 1997); or the various reformist movements and associations linked to the Nigerian reformist organization, “the Society for the Removal of Innovation and Reinstatement of Tradition” (better known by its Hausa name, Yan Izala) that have proliferated in Chad and Niger (see Sounaye 2015a).',
					page: '558',
					citedAs: 'see Madore 2016'
				}
			]
		},
		{
			citing: 'Q141697101',
			language: 'en',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'And as the allure of secular citizenship has faded with the gradual development and expansion of an Islamic public sphere (Madore 2016), there has been a consequent strengthening and expansion of interest in alternative Arabic-based and religious educational options (see Gérard 1993).',
					page: '687',
					citedAs: 'Madore 2016'
				},
				{
					text: 'The explosion of associational life that accompanied liberalization in much of the Sahel had a deep impact in the religious domain, sparking the emergence of an “Islamic public sphere” and the rise of what we might call an “Islamic civil society” (Holder 2009; Bodian and Camara 2015; Madore 2016).',
					page: '690',
					citedAs: 'Madore 2016'
				}
			]
		},
		{ citing: 'Q141708185', language: 'fr', status: 'unread' },
		{
			citing: 'Q114244118',
			language: 'cs',
			status: 'quoted',
			model: 'Claude Sonnet 5.6',
			extracted: '2026-12-28',
			passages: [
				{
					text: 'Činí tak i v případě afrických zemí, které jsou významným cílem saúdské zahraniční politiky od získání nezávislosti v šedesátých letech (LEVTZION – POUWELS 1999; ØSTEBØ 2008; LOIMEIER 2013; SKINNER 2013). Tehdy započaly kulturní výměny a trend, kdy mohli (především) mladí Afričané studovat islám v Saúdské Arábii, nebo byli saúdští islámští učenci posíláni do Afriky, aby šířili wahhábistický směr islámu (IHLE 2008; ØSTEBØ 2014; KOBO 2015; MADORE 2016).',
					page: '40',
					citedAs: 'MADORE 2016'
				}
			]
		},
		{ citing: 'Q114243334', language: 'fr', status: 'unread' },
		{ citing: 'Q113527907', language: 'fr', status: 'unread' }
	]
};
