export type RegionId = 'malabo' | 'antigua' | 'lapaz';

export interface VocabWord {
  term: string;
  definition: string;
}

export interface DialogueOption {
  id: string;
  spanish: string;
  english: string;
  keywords: string[];
  isRespectful: boolean;
  scoreBonus: number;
  npcReaction: {
    spanish: string;
    english: string;
  };
  culturalInsight: string;
  triggersMinigame?: 'guatemala_trail' | 'malabo_swamp' | 'lapaz_jam';
}

export interface DialogueStep {
  stepId: number;
  npcText: {
    spanish: string;
    english: string;
  };
  vocabNotes: VocabWord[];
  options: DialogueOption[];
}

export interface RegionData {
  id: RegionId;
  level: number;
  name: string;
  nameEn: string;
  country: string;
  countryEn: string;
  greeting: string;
  greetingEn: string;
  bgKey: string;
  itemKey: string;
  itemName: string;
  itemNameEn: string;
  stampTitle: string;
  stampTitleEn: string;
  themeColor: string;
  mentorName: string;
  mentorTitle: string;
  mentorTitleEn: string;
  mentorSpriteKey: string;
  mentorWalkKey: string;
  mentorX: number;
  mentorY: number;
  playerSpawnX: number;
  playerSpawnY: number;
  playerFacingRight: boolean;
  walkMinX: number;
  walkMaxX: number;
  walkMinY: number;
  walkMaxY: number;
  dialogueSteps: DialogueStep[];
}

export const REGIONS: Record<RegionId, RegionData> = {
  malabo: {
    id: 'malabo',
    level: 1,
    name: 'Malabo',
    nameEn: 'Malabo',
    country: 'Guinea Ecuatorial',
    countryEn: 'Equatorial Guinea',
    greeting: '¡Bienvenido a la Isla de Bioko!',
    greetingEn: 'Welcome to Bioko Island!',
    bgKey: 'bg_malabo_plaza',
    itemKey: 'item_cacao_basket',
    itemName: 'Cacao Dorado de Bioko',
    itemNameEn: 'Golden Bioko Cacao Basket',
    stampTitle: 'Sello de Malabo: Legado del Cacao',
    stampTitleEn: 'Malabo Stamp: Cacao Heritage',
    themeColor: '#10b981',
    mentorName: 'Okomo',
    mentorTitle: 'Agricultor e Historiador de Cacao',
    mentorTitleEn: 'Cacao Farmer & Oral Historian',
    mentorSpriteKey: 'npc_okomo_guinea_idle',
    mentorWalkKey: 'npc_okomo_guinea_walk',
    // Grounded on Malabo's coastal plaza at the exact same ground level (feet Y = 620)
    // as the player (playerSpawnY: 530 + height 90 = 620; mentorY: 524 + height 96 = 620),
    // standing cleanly to the right of the player's starting position with comfortable walking room.
    mentorX: 640,
    mentorY: 524,
    playerSpawnX: 360,
    playerSpawnY: 530,
    playerFacingRight: true,
    walkMinX: 80,
    walkMaxX: 1216,
    walkMinY: 460,
    walkMaxY: 660,
    dialogueSteps: [
      {
        stepId: 1,
        npcText: {
          spanish:
            '¡Buenos días, hermano viajero! ¿Quieres viajar conmigo a las Cascadas de Iladyi? Para llegar, debemos cruzar la carretera costera y un pantano de manglares juntos.',
          english:
            'Good morning, traveler friend! Would you like to travel with me to the Iladyi Cascades? To get there, we must cross the coastal road and a mangrove swamp together.',
        },
        vocabNotes: [
          {term: 'Cascadas', definition: 'Waterfalls / cascades (Cascadas de Iladyi on Bioko Island)'},
          {term: 'Pantano', definition: 'Swamp / mangrove marshland'},
          {term: 'Crucemos', definition: "Let's cross / let us cross"},
          {term: 'Llévame', definition: 'Take me ("¡Llévame contigo!" = Take me with you!)'},
        ],
        options: [
          {
            id: 'm1_swamp_accept',
            spanish: '¡Sí, vamos! ¡Crucemos el pantano juntos hacia las cascadas!',
            english: "Yes, let's go! Let's cross the swamp together toward the cascades!",
            keywords: ['si', 'vamos', 'crucemos', 'pantano', 'juntos', 'cascadas', 'iladyi'],
            isRespectful: true,
            scoreBonus: 75,
            triggersMinigame: 'malabo_swamp',
            npcReaction: {
              spanish:
                '¡Qué alegría! Tú cruzas primero hasta la franja verde y luego yo gritaré "¡Llévame contigo!" para cruzar contigo sobre los troncos.',
              english:
                'What joy! You cross first to the green median, and then I will call out "Take me with you!" so we cross the floating logs together.',
            },
            culturalInsight:
              'Cascadas de Iladyi are breathtaking tiered rainforest waterfalls nestled in the lush highlands of Bioko Island, Equatorial Guinea.',
          },
          {
            id: 'm1_cacao_chat',
            spanish: '¡Buenos días, señor Okomo! Primero cuéntame sobre el cacao dorado de Bioko.',
            english: "Good morning, Mr. Okomo! First tell me about Bioko's golden cacao.",
            keywords: ['buenos dias', 'senor', 'okomo', 'primero', 'cuentame', 'cacao', 'bioko'],
            isRespectful: true,
            scoreBonus: 90,
            npcReaction: {
              spanish:
                '¡Qué cortesía! En Guinea Ecuatorial valoramos el saludo cordial. Hablemos del cacao antes de cruzar el pantano.',
              english:
                'Such courtesy! In Equatorial Guinea we deeply value cordial greetings. Let us talk about cacao before crossing the swamp.',
            },
            culturalInsight:
              'Equatorial Guinea is the only Spanish-speaking nation in Africa, where greeting elders warmly with "Buenos días" shows deep cultural respect.',
          },
          {
            id: 'm1_rude_decline',
            spanish: 'Dime rápido dónde está el cacao; no quiero cruzar ningún pantano.',
            english: 'Tell me quickly where the cacao is; I do not want to cross any swamp.',
            keywords: ['rapido', 'donde', 'ningun', 'pantano', 'no quiero'],
            isRespectful: false,
            scoreBonus: 0,
            npcReaction: {
              spanish:
                'Paciencia, viajero. Sin saludo ni espíritu de compañerismo, Bioko no revela sus maravillas.',
              english:
                'Patience, traveler. Without greeting or fellowship, Bioko reveals none of its wonders.',
            },
            culturalInsight:
              'Rushing an elder or dismissing local natural landmarks creates social friction and misses the heart of Bioko hospitality.',
          },
        ],
      },
      {
        stepId: 2,
        npcText: {
          spanish:
            'Nuestras tierras volcánicas producen el cacao fino de aroma más dulce. ¿Sabías cómo llamamos al trabajo comunitario en la cosecha?',
          english:
            'Our volcanic soil yields the sweetest fine-aroma cacao. Did you know how we refer to community harvest work?',
        },
        vocabNotes: [
          {term: 'Cacao', definition: 'Cocoa bean pod / chocolate fruit'},
          {term: 'Faena comunitaria', definition: 'Communal harvest teamwork / mutual aid'},
          {term: 'Vaina', definition: 'Cacao pod husk'},
          {term: 'Tierra volcánica', definition: 'Rich volcanic soil of Pico Basilé'},
        ],
        options: [
          {
            id: 'm2_opt1',
            spanish: 'Es el trabajo en faena comunitaria, cuidando juntos cada vaina de cacao.',
            english: 'It is the communal harvest work, caring together for every cacao pod.',
            keywords: ['trabajo', 'comunitaria', 'juntos', 'cacao', 'vaina', 'cosecha', 'faena'],
            isRespectful: true,
            scoreBonus: 100,
            npcReaction: {
              spanish:
                '¡Exactamente! El cacao une a nuestras familias en canto y esfuerzo compartido.',
              english:
                'Exactly! Cacao unites our families in song and shared effort.',
            },
            culturalInsight:
              'Volcanic soils on Pico Basilé create world-renowned single-origin cacao harvested through mutual aid traditions.',
          },
          {
            id: 'm2_opt2',
            spanish: 'Yo solo compro chocolate en tiendas procesadas, no sé de cosechas.',
            english: 'I only buy processed chocolate in stores, I do not know about harvests.',
            keywords: ['compro', 'chocolate', 'tiendas', 'procesadas'],
            isRespectful: false,
            scoreBonus: 0,
            npcReaction: {
              spanish:
                'Detrás de cada barra hay manos campesinas que merecen honor y recuerdo.',
              english:
                "Behind every bar are farmers' hands that deserve honor and remembrance.",
            },
            culturalInsight:
              'Recognizing traditional agricultural craftsmanship deepens intercultural appreciation.',
          },
          {
            id: 'm2_opt3',
            spanish: '¡Qué gran honor aprender de usted! Ahora sí, ¡vamos juntos a las Cascadas de Iladyi!',
            english: "What a great honor to learn from you! Now yes, let's go together to the Iladyi Cascades!",
            keywords: ['honor', 'aprender', 'vamos', 'juntos', 'cascadas', 'iladyi'],
            isRespectful: true,
            scoreBonus: 95,
            triggersMinigame: 'malabo_swamp',
            npcReaction: {
              spanish:
                '¡Tus oídos son generosos, viajero! Crucemos la carretera costera y el pantano de manglares juntos.',
              english:
                'Your ears are generous, traveler! Let us cross the coastal road and the mangrove swamp together.',
            },
            culturalInsight:
              'Traveling from Malabo’s coast into Bioko’s emerald rainforest showcases the island’s extraordinary biodiversity.',
          },
        ],
      },
      {
        stepId: 3,
        npcText: {
          spanish:
            '¡Te has ganado mi cesta de cacao dorado! Ahora, ¿quieres viajar conmigo a las Cascadas de Iladyi cruzando la carretera y el pantano de manglares?',
          english:
            'You have earned my golden cacao basket! Now, would you like to travel with me to the Iladyi Cascades by crossing the road and the mangrove swamp?',
        },
        vocabNotes: [
          {term: 'Manglar', definition: 'Coastal mangrove forest / wetland'},
          {term: 'Nenúfar', definition: 'Giant floating tropical water lily pad'},
          {term: 'Carretera costera', definition: 'Busy coastal highway of Malabo'},
          {term: 'Llévame contigo', definition: 'Take me with you!'},
        ],
        options: [
          {
            id: 'm3_swamp_yes',
            spanish: '¡Sí, vamos! ¡Crucemos el pantano juntos hacia las cascadas!',
            english: "Yes, let's go! Let's cross the swamp together toward the cascades!",
            keywords: ['si', 'vamos', 'crucemos', 'pantano', 'juntos', 'cascadas'],
            isRespectful: true,
            scoreBonus: 75,
            triggersMinigame: 'malabo_swamp',
            npcReaction: {
              spanish:
                '¡Excelente! Recuerda guiarme cuando te diga "¡Llévame contigo!" hasta tu mismo tronco o cala.',
              english:
                'Excellent! Remember to guide me when I call out "Take me with you!" right to your exact spot or finish cove.',
            },
            culturalInsight:
              'Bioko Island’s southern rainforests around Moka and Iladyi hold cascading rivers, giant mahogany trees, and emerald mangroves.',
          },
          {
            id: 'm3_swamp_logs',
            spanish: '¡Me encantaría! Saltaremos sobre los troncos y nenúfares hasta Iladyi.',
            english: 'I would love to! We will hop across the logs and lily pads to Iladyi.',
            keywords: ['encantaria', 'troncos', 'nenufares', 'iladyi', 'saltaremos'],
            isRespectful: true,
            scoreBonus: 75,
            triggersMinigame: 'malabo_swamp',
            npcReaction: {
              spanish:
                '¡Vamos, hermano viajero! Cuidado con los taxis de Malabo y la corriente rápida cerca de las cascadas.',
              english:
                'Let us go, traveler friend! Watch out for Malabo taxis and the swifter current near the cascades.',
            },
            culturalInsight:
              'Floating mahogany logs and giant water lilies line Bioko’s lush tropical mangrove channels.',
          },
          {
            id: 'm3_stay_plaza',
            spanish: 'Gracias, señor Okomo. Quizás más tarde; primero pasearé por Malabo.',
            english: 'Thank you, Mr. Okomo. Maybe later; first I will stroll around Malabo.',
            keywords: ['gracias', 'tarde', 'paseare', 'malabo', 'primero'],
            isRespectful: true,
            scoreBonus: 40,
            npcReaction: {
              spanish:
                '¡Con mucho gusto! Cuando quieras ir a las Cascadas de Iladyi, vuelve a hablar conmigo.',
              english:
                'With pleasure! Whenever you want to visit the Iladyi Cascades, come speak with me again.',
            },
            culturalInsight:
              'You can speak with Okomo in Malabo anytime to play or replay the Bioko Swamp Crossing!',
          },
        ],
      },
    ],
  },
  antigua: {
    id: 'antigua',
    level: 2,
    name: 'Antigua',
    nameEn: 'Antigua',
    country: 'Guatemala',
    countryEn: 'Guatemala',
    greeting: '¡Bienvenido bajo el Arco de Santa Catalina!',
    greetingEn: 'Welcome under the Santa Catalina Arch!',
    bgKey: 'bg_antigua_street',
    itemKey: 'item_woven_textile',
    itemName: 'Tejido Tradicional en Telar',
    itemNameEn: 'Traditional Mayan Loom Textile',
    stampTitle: 'Sello de Antigua: Arte Maya Chapín',
    stampTitleEn: 'Antigua Stamp: Mayan Chapín Art',
    themeColor: '#f59e0b',
    mentorName: 'Ximena',
    mentorTitle: 'Guía Local y Maestra Tejedora',
    mentorTitleEn: 'Antigua Tour Guide & Master Weaver',
    mentorSpriteKey: 'npc_ximena_guatemala_idle',
    mentorWalkKey: 'npc_ximena_guatemala_walk',
    mentorX: 720,
    mentorY: 490,
    playerSpawnX: 360,
    playerSpawnY: 530,
    playerFacingRight: true,
    walkMinX: 80,
    walkMaxX: 1216,
    walkMinY: 460,
    walkMaxY: 660,
    dialogueSteps: [
      {
        stepId: 1,
        npcText: {
          spanish:
            '¡Buenas tardes, viajero! ¿Te gustaría cabalgar hasta el Cerro de la Cruz para ver todo el valle y el Volcán de Agua? ¡Solo está a un minuto a caballo!',
          english:
            'Good afternoon, traveler! Would you like to ride on horseback up to Cerro de la Cruz to see the whole valley and Volcán de Agua? It is only a minute away on horseback!',
        },
        vocabNotes: [
          {term: 'Cabalgar', definition: 'To ride on horseback'},
          {term: 'Cerro de la Cruz', definition: 'Famous historic hillside overlook above Antigua'},
          {term: 'Volcán de Agua', definition: 'Iconic 3,760m volcano towering over the Antigua valley'},
          {term: 'A caballo', definition: 'On horseback'},
          {term: 'cuéntame', definition: 'Tell me'},
        ],
        options: [
          {
            id: 'a1_ride_accept',
            spanish: '¡Sí, por favor! ¡Vamos a caballo al Cerro de la Cruz!',
            english: "Yes, please! Let's ride on horseback to Cerro de la Cruz!",
            keywords: ['si', 'por favor', 'vamos', 'caballo', 'cerro', 'cruz', 'cabalgar', 'volcan'],
            isRespectful: true,
            scoreBonus: 75,
            triggersMinigame: 'guatemala_trail',
            npcReaction: {
              spanish:
                '¡Qué chilero! Tú cabalgas adelante y yo te sigo detrás. ¡Cuidado con los charcos y los perros callejeros!',
              english:
                'How awesome! You ride in front and I will follow right behind you. Watch out for puddles and stray dogs!',
            },
            culturalInsight:
              'Cerro de la Cruz ("Hill of the Cross") is Antigua’s beloved historic overlook, offering sweeping views of the colonial town and Volcán de Agua.',
          },
          {
            id: 'a1_culture_chat',
            spanish: '¡Qué chilero! Primero cuéntame sobre el café chapín y tu huipil tradicional.',
            english: 'How cool! First tell me about chapín coffee and your traditional huipil.',
            keywords: ['chilero', 'primero', 'cuentame', 'cafe', 'chapin', 'huipil', 'tradicional'],
            isRespectful: true,
            scoreBonus: 90,
            npcReaction: {
              spanish:
                '¡Con mucho gusto! Hablemos de nuestras tradiciones antes de montar a caballo.',
              english:
                'With great pleasure! Let us talk about our traditions before we mount the horses.',
            },
            culturalInsight:
              '"Chilero" is a quintessential Guatemalan (chapín) colloquialism meaning wonderful, cool, or fantastic.',
          },
          {
            id: 'a1_rude_decline',
            spanish: 'No me interesa ver volcanes ni caminar por pueblos antiguos.',
            english: 'I am not interested in seeing volcanoes or walking through old towns.',
            keywords: ['no me interesa', 'volcanes', 'antiguos', 'aburrido'],
            isRespectful: false,
            scoreBonus: 0,
            npcReaction: {
              spanish:
                'Qué lástima, viajero. Antigua y el Volcán de Agua guardan siglos de historia viva.',
              english:
                'What a shame, traveler. Antigua and Volcán de Agua hold centuries of living history.',
            },
            culturalInsight:
              'Showing curiosity for local geography and heritage builds warm rapport with Guatemalan guides.',
          },
        ],
      },
      {
        stepId: 2,
        npcText: {
          spanish:
            'Aquí tostamos café chapín de altura volcánica y tejemos en telar de cintura con cuatro colores sagrados: rojo, negro, blanco y amarillo. ¿Sabes qué representan?',
          english:
            'Here we roast high-altitude volcanic chapín coffee and weave on the backstrap loom with four sacred colors: red, black, white, and yellow. Do you know what they represent?',
        },
        vocabNotes: [
          {term: 'Telar de cintura', definition: 'Ancestral backstrap loom used for 2000+ years'},
          {term: 'sagrado', definition: 'Sacred / holy'},
          {term: 'Popol Vuh', definition: 'Sacred K’iche’ Mayan epic creation book'},
          {term: 'Cuatro rumbos', definition: 'The four cardinal directions of the universe'},
          {term: 'sabiduría', definition: 'Wisdom'},
        ],
        options: [
          {
            id: 'a2_opt1',
            spanish: 'Representan el sagrado maíz y los cuatro rumbos del universo maya.',
            english: 'They represent the sacred maize and the four directions of the Mayan universe.',
            keywords: ['maiz', 'cuatro', 'rumbos', 'universo', 'sagrado', 'direcciones', 'maya'],
            isRespectful: true,
            scoreBonus: 100,
            npcReaction: {
              spanish:
                '¡Maravilloso conocimiento! El Popol Vuh nos enseña que el maíz sostiene nuestra vida.',
              english:
                'Wonderful knowledge! The Popol Vuh teaches us that maize sustains our life and origin.',
            },
            culturalInsight:
              "According to the K'iche' Mayan epic Popol Vuh, humans were fashioned from sacred yellow and white corn paste.",
          },
          {
            id: 'a2_opt2',
            spanish: 'Son simples tintes comerciales comprados en cualquier mercado moderno.',
            english: 'They are simple commercial dyes bought in any modern market.',
            keywords: ['simples', 'tintes', 'mercado', 'moderno'],
            isRespectful: false,
            scoreBonus: 0,
            npcReaction: {
              spanish:
                'No son simples tintes: usamos cochinilla, corteza de árbol y añil natural con devoción.',
              english:
                'They are not simple dyes: we use cochineal, tree bark, and natural indigo with deep devotion.',
            },
            culturalInsight:
              'Indigenous Guatemalan weavers use ancient botanical and mineral extraction methods passed down through generations.',
          },
          {
            id: 'a2_opt3',
            spanish: '¡Qué gran sabiduría! Ahora sí, ¡vamos a caballo al Cerro de la Cruz!',
            english: 'What great wisdom! Now yes, let us ride on horseback to Cerro de la Cruz!',
            keywords: ['sabiduria', 'ahora', 'vamos', 'caballo', 'cerro', 'cruz'],
            isRespectful: true,
            scoreBonus: 95,
            triggersMinigame: 'guatemala_trail',
            npcReaction: {
              spanish:
                '¡Te entrego este tejido con cariño chapín y ensillemos los caballos rumbo al Cerro de la Cruz!',
              english:
                'I gift you this woven textile with chapín warmth—let us saddle our horses for Cerro de la Cruz!',
            },
            culturalInsight:
              'Combining traditional textile artistry with a ride up to Cerro de la Cruz captures the living heart of Antigua.',
          },
        ],
      },
      {
        stepId: 3,
        npcText: {
          spanish:
            '¡Te has ganado mi tejido tradicional! Ahora, ¿te gustaría cabalgar hasta el Cerro de la Cruz para ver todo el valle y el Volcán de Agua? ¡Solo está a un minuto a caballo!',
          english:
            'You have earned my traditional woven textile! Now, would you like to ride on horseback up to Cerro de la Cruz to see the whole valley and Volcán de Agua? It is only a minute away on horseback!',
        },
        vocabNotes: [
          {term: 'Mirador', definition: 'Scenic viewpoint / overlook'},
          {term: 'Valle de Panchoy', definition: 'Historic highland valley where Antigua lies'},
          {term: 'A caballo', definition: 'On horseback'},
          {term: 'Un minuto', definition: 'One minute'},
        ],
        options: [
          {
            id: 'a3_ride_yes',
            spanish: '¡Sí, por favor! ¡Vamos a caballo al Cerro de la Cruz!',
            english: "Yes, please! Let's ride on horseback to Cerro de la Cruz!",
            keywords: ['si', 'por favor', 'vamos', 'caballo', 'cerro', 'cruz'],
            isRespectful: true,
            scoreBonus: 75,
            triggersMinigame: 'guatemala_trail',
            npcReaction: {
              spanish:
                '¡Arre! Vamos por el sendero hacia el mirador del Cerro de la Cruz. ¡Yo te sigo!',
              english:
                'Giddy up! Let us ride along the trail to the Cerro de la Cruz overlook. I am right behind you!',
            },
            culturalInsight:
              'From Cerro de la Cruz, visitors enjoy Antigua’s most iconic vista framed by Volcán de Agua.',
          },
          {
            id: 'a3_ride_volcan',
            spanish: '¡Me encantaría! Quiero admirar el Volcán de Agua desde el mirador.',
            english: 'I would love to! I want to admire Volcán de Agua from the overlook.',
            keywords: ['encantaria', 'volcan', 'agua', 'mirador', 'admirar'],
            isRespectful: true,
            scoreBonus: 75,
            triggersMinigame: 'guatemala_trail',
            npcReaction: {
              spanish:
                '¡Excelente! Prepara las riendas: salta corto sobre perros y mantén para saltar charcos grandes.',
              english:
                'Excellent! Ready the reins: tap to hop dogs and short puddles, hold to leap wide puddles!',
            },
            culturalInsight:
              'Volcán de Agua (known as Hunahpú in Kaqchikel Maya) towers 3,760 meters above the Panchoy Valley.',
          },
          {
            id: 'a3_stay_town',
            spanish: 'Gracias, Ximena. Quizás más tarde; primero pasearé un poco más por Antigua.',
            english: 'Thank you, Ximena. Maybe later; first I will stroll a bit more around Antigua.',
            keywords: ['gracias', 'tarde', 'paseare', 'antigua', 'primero'],
            isRespectful: true,
            scoreBonus: 40,
            npcReaction: {
              spanish:
                '¡Sin problema! Cuando quieras cabalgar al Cerro de la Cruz, vuelve a hablar conmigo.',
              english:
                'No problem! Whenever you want to ride to Cerro de la Cruz, just come talk to me again.',
            },
            culturalInsight:
              'You can return to Ximena at any time in Antigua to embark on the 60-second horseback trail ride!',
          },
        ],
      },
    ],
  },
  lapaz: {
    id: 'lapaz',
    level: 3,
    name: 'La Paz',
    nameEn: 'La Paz',
    country: 'Bolivia',
    countryEn: 'Bolivia',
    greeting: '¡Jallalla! Te damos la bienvenida a las alturas andinas.',
    greetingEn: 'Jallalla! Welcome to the Andean high peaks.',
    bgKey: 'bg_lapaz_plaza',
    itemKey: 'item_charango_instrument',
    itemName: 'Charango Andino de Diez Cuerdas',
    itemNameEn: 'Ten-String Andean Charango',
    stampTitle: 'Sello de La Paz: Melodía del Altiplano',
    stampTitleEn: 'La Paz Stamp: Altiplano Melody',
    themeColor: '#ef4444',
    mentorName: 'Mateo',
    mentorTitle: 'Luthier y Músico Charanguista',
    mentorTitleEn: 'Luthier & Charango Musician',
    mentorSpriteKey: 'npc_mateo_bolivia_idle',
    mentorWalkKey: 'npc_mateo_bolivia_walk',
    // Grounded on the sunlit La Paz overlook terrace at the exact same ground level (feet Y = 684)
    // as the player (playerSpawnY: 594 + height 90 = 684; mentorY: 588 + height 96 = 684),
    // standing cleanly to the left of the player's starting position.
    mentorX: 670,
    mentorY: 588,
    playerSpawnX: 930,
    playerSpawnY: 594,
    playerFacingRight: false,
    walkMinX: 540,
    walkMaxX: 1216,
    walkMinY: 572,
    walkMaxY: 654,
    dialogueSteps: [
      {
        stepId: 1,
        npcText: {
          spanish:
            '¡Hola, amigo! Vamos a tocar música tradicional boliviana aquí en la plaza con mi amigo en el cajón. ¿Quieres tocar la guitarra conmigo y ayudarme a armar la melodía frente a la gente?',
          english:
            "Hello, friend! We're about to play traditional Bolivian music here in the plaza with my friend on the cajón. Want to play guitar with me and help structure the melody in front of the crowd?",
        },
        vocabNotes: [
          {term: 'sabiduría', definition: 'Wisdom'},
          {term: 'melodía', definition: 'Melody / tune'},
          {term: 'cajón', definition: 'Wooden box drum struck with the palms'},
          {term: 'guitarra', definition: 'Acoustic guitar'},
          {term: 'cuéntame', definition: 'Tell me'},
          {term: 'cualquier', definition: 'Any / whichever'},
        ],
        options: [
          {
            id: 'l1_jam_accept',
            spanish: '¡Sí, claro! ¡Toquemos juntos frente a la plaza!',
            english: "Yes, of course! Let's play together in front of the plaza!",
            keywords: ['si', 'claro', 'toquemos', 'juntos', 'plaza', 'guitarra', 'cajon'],
            isRespectful: true,
            scoreBonus: 75,
            triggersMinigame: 'lapaz_jam',
            npcReaction: {
              spanish:
                '¡Qué alegría! Primero escucha el ritmo del cajón y luego toca la guitarra conmigo al compás. ¡La gente de Calle Jaén nos va a aplaudir!',
              english:
                'What joy! First listen to the rhythm of the cajón, then strum the guitar in sync with me. The Calle Jaén crowd is going to cheer for us!',
            },
            culturalInsight:
              'In La Paz, lively street-busker gatherings and traditional folk music venues called "peñas" celebrate Andean guitars, charangos, and wooden cajón percussion.',
          },
          {
            id: 'l1_culture_chat',
            spanish: '¡Waliki, hermano Mateo! Primero cuéntame sobre el huayño y el ayni andino.',
            english: 'Waliki (All good in Aymara), brother Mateo! First tell me about huayño music and Andean ayni.',
            keywords: ['waliki', 'hermano', 'mateo', 'primero', 'huayno', 'ayni', 'musica'],
            isRespectful: true,
            scoreBonus: 95,
            npcReaction: {
              spanish:
                '¡Qué gusto! Conoces el saludo aymara. Conversemos sobre nuestra música folklórica antes de tocar en la plaza.',
              english:
                'What a pleasure! You know the Aymara greeting. Let us talk about our folk music before jamming in the plaza.',
            },
            culturalInsight:
              '"Kamisaraki" and "Waliki" are warm everyday Aymara greetings in La Paz, and "huayño" is one of the Andes’ most joyful traditional dance rhythms.',
          },
          {
            id: 'l1_rude_decline',
            spanish: 'No me gusta escuchar el ritmo; tocaré cualquier nota rápida por mi cuenta.',
            english: 'I do not like listening to the rhythm; I will just play random fast notes on my own.',
            keywords: ['no me gusta', 'cualquier', 'rapida', 'mi cuenta'],
            isRespectful: false,
            scoreBonus: 0,
            npcReaction: {
              spanish:
                '¡Ay, amigo! En una peña boliviana primero se escucha al cajón; la música florece cuando tocamos en armonía.',
              english:
                'Oh, friend! At a Bolivian peña you listen to the cajón first; the music blooms when we play in harmony.',
            },
            culturalInsight:
              'Call-and-response listening is essential in Andean ensemble music, where percussionists and string players lock into a shared heartbeat.',
          },
        ],
      },
      {
        stepId: 2,
        npcText: {
          spanish:
            'En las peñas de La Paz, la guitarra, el charango y el cajón dialogan como amigos. ¿Qué valor andino sostiene esa armonía en nuestra comunidad?',
          english:
            'In the folk music peñas of La Paz, the guitar, charango, and cajón converse like friends. What Andean value sustains that harmony in our community?',
        },
        vocabNotes: [
          {term: 'ayni', definition: 'Sacred Andean reciprocity: "Today for you, tomorrow for me"'},
          {term: 'peña', definition: 'Traditional Bolivian folk-music gathering'},
          {term: 'huayño', definition: 'Upbeat syncopated Andean folk rhythm and dance'},
          {term: 'compás', definition: 'Musical beat / rhythmic measure'},
        ],
        options: [
          {
            id: 'l2_opt1',
            spanish: 'El ayni: la reciprocidad sagrada, "hoy por ti, mañana por mí".',
            english: 'The ayni: sacred Andean reciprocity, "today for you, tomorrow for me".',
            keywords: ['ayni', 'reciprocidad', 'comunidad', 'sagrada', 'manana', 'hoy'],
            isRespectful: true,
            scoreBonus: 100,
            npcReaction: {
              spanish:
                '¡Has tocado el alma de los Andes! Igual que en el ayni, el cajón llama y la guitarra responde con el corazón.',
              english:
                'You have touched the soul of the Andes! Just like ayni, the cajón calls out and the guitar answers from the heart.',
            },
            culturalInsight:
              '"Ayni" is the foundational Andean philosophy of mutual aid and reciprocity—reflected directly in call-and-response folk ensembles.',
          },
          {
            id: 'l2_opt2',
            spanish: 'Cada músico debe tocar más fuerte para tapar a los demás.',
            english: 'Each musician should play louder to drown out everyone else.',
            keywords: ['mas fuerte', 'tapar', 'demas', 'competir'],
            isRespectful: false,
            scoreBonus: 0,
            npcReaction: {
              spanish:
                'Si nadie escucha al cajón, se pierde la melodía. En Bolivia la música se teje entre todos.',
              english:
                'If nobody listens to the cajón, the melody is lost. In Bolivia, music is woven together by everyone.',
            },
            culturalInsight:
              'Andean folk ensembles treat music like woven aguayo cloth—every voice and beat interlocks cleanly.',
          },
          {
            id: 'l2_opt3',
            spanish: '¡Qué hermosa sabiduría! Ahora sí, ¡toquemos la guitarra juntos frente a la plaza!',
            english: "What beautiful wisdom! Now yes, let's play guitar together in front of the plaza!",
            keywords: ['sabiduria', 'ahora', 'toquemos', 'guitarra', 'juntos', 'plaza'],
            isRespectful: true,
            scoreBonus: 95,
            triggersMinigame: 'lapaz_jam',
            npcReaction: {
              spanish:
                '¡Jallalla! Afina tu guitarra: cuando el cajón marque el ritmo, te diré "¡Tu turno!" y armaremos la melodía juntos.',
              english:
                'Jallalla! Tune your guitar: when the cajón sets the rhythm, I will call "Your turn!" and we will build the melody together.',
            },
            culturalInsight:
              'Calle Jaén in La Paz is famous for its colorful colonial balconies, artisan workshops, and golden-hour street musicians.',
          },
        ],
      },
      {
        stepId: 3,
        npcText: {
          spanish:
            '¡Te has ganado mi charango andino! Ahora, ¿quieres volver a tocar la guitarra conmigo y el cajón frente a la gente de la plaza?',
          english:
            'You have earned my Andean charango! Now, would you like to jam on guitar with me and the cajón in front of the plaza crowd?',
        },
        vocabNotes: [
          {term: 'peña', definition: 'Lively Andean folk music gathering'},
          {term: 'cajón', definition: 'Wooden percussion box drum'},
          {term: 'melodía', definition: 'Melody / musical phrase'},
          {term: 'ritmo', definition: 'Rhythm / beat'},
        ],
        options: [
          {
            id: 'l3_jam_yes',
            spanish: '¡Sí, claro! ¡Toquemos juntos frente a la plaza!',
            english: "Yes, of course! Let's play together in front of the plaza!",
            keywords: ['si', 'claro', 'toquemos', 'juntos', 'plaza'],
            isRespectful: true,
            scoreBonus: 75,
            triggersMinigame: 'lapaz_jam',
            npcReaction: {
              spanish:
                '¡Excelente! Toca toda la canción conmigo al ritmo del cajón y logra al menos 80% de precisión para conquistar la plaza. ¡A tocar!',
              english:
                'Excellent! Play through the whole song with me to the cajón beat and reach at least 80% rhythm accuracy to win over the plaza. Let us play!',
            },
            culturalInsight:
              'The wooden cajón delivers both warm bass thumps in the center and crisp snare-like slaps near its upper edge.',
          },
          {
            id: 'l3_jam_huayno',
            spanish: '¡Me encantaría! Armemos una gran melodía de huayño con tu amigo en el cajón.',
            english: 'I would love to! Let us build a grand huayño melody with your friend on the cajón.',
            keywords: ['encantaria', 'melodia', 'huayno', 'cajon', 'armemos'],
            isRespectful: true,
            scoreBonus: 75,
            triggersMinigame: 'lapaz_jam',
            npcReaction: {
              spanish:
                '¡Jallalla! ¡Vamos a hacer que toda la plaza aplauda y baile bajo el cielo del Illimani!',
              english:
                'Jallalla! Let us get the whole plaza clapping and cheering beneath the sky of Mount Illimani!',
            },
            culturalInsight:
              'Finishing an ensemble huayño phrase on a ringing major chord brings cheers of "¡Jallalla!" from La Paz audiences.',
          },
          {
            id: 'l3_stay_plaza',
            spanish: 'Gracias, Mateo. Quizás más tarde; primero pasearé un poco más por La Paz.',
            english: 'Thank you, Mateo. Maybe later; first I will stroll a bit more around La Paz.',
            keywords: ['gracias', 'tarde', 'paseare', 'la paz', 'primero'],
            isRespectful: true,
            scoreBonus: 40,
            npcReaction: {
              spanish:
                '¡Waliki! Cuando quieras tocar música boliviana conmigo en la plaza, vuelve a hablar aquí.',
              english:
                'Waliki! Whenever you want to play Bolivian music with me in the plaza, come talk with me right here.',
            },
            culturalInsight:
              'You can speak with Mateo in La Paz anytime to play or replay the La Paz Plaza Rhythm Jam!',
          },
        ],
      },
    ],
  },
};
