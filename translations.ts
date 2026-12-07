export type UiLanguage = 'en' | 'es';

export interface UiTranslations {
  gameTitle: string;
  gameSubtitle: string;
  startJourney: string;
  introBullet1: string;
  introBullet2: string;
  introBullet3: string;
  journal: string;
  atlas: string;
  menu: string;
  settings: string;
  language: string;
  langName: string;
  confidenceTooltip: string;
  fluencyScore: string;
  ptsSuffix: string;
  hintRegionalStampWon: string;
  hintTalkToMentor: (mentorName: string) => string;
  examinePrompt: string;
  examineMobilePrompt: string;
  talkPrompt: string;
  talkMobilePrompt: string;
  talkButtonMobile: string;
  hearPronunciation: string;
  showChoiceTranslations: string;
  hideChoiceTranslations: string;
  muteGuideVoice: string;
  unmuteGuideVoice: string;
  closeDialogue: string;
  pronunciationProgress: (points: number, target: number) => string;
  pronunciationGoalRemaining: (points: number, target: number) => string;
  vocabBankTitle: string;
  vocabBankSubtitle: string;
  chooseResponseOrMic: string;
  speakInSpanishBonus: string;
  listeningVoice: string;
  transcribingLabel: (text: string) => string;
  culturalTermTitle: string;
  listenTermButton: string;
  atlasTitle: string;
  atlasSubtitle: string;
  currentLocationBadge: string;
  travelHereButton: string;
  stampEarnedBadge: string;
  mentorBadge: string;
  passportTitle: string;
  passportSubtitle: string;
  noStampBadge: string;
  completeDialogueLabel: string;
  totalFluencyLabel: string;
  howToPlayTitle: string;
  howToPlayMovement: string;
  howToPlayDialogue: string;
  howToPlayVoice: string;
  howToPlayHearts: string;
  understoodButton: string;
  gameMenuTitle: string;
  continueJourney: string;
  musicToggle: (isMuted: boolean) => string;
  sfxToggle: (isMuted: boolean) => string;
  languageSetting: (lang: UiLanguage) => string;
  restartRegion: string;
  guideButton: string;
  quitToTitle: string;
  pausedTitle: string;
  pausedDesc: string;
  resumeButton: string;
  gameOverTitle: string;
  gameOverDesc: (score: number) => string;
  tryAgainButton: string;
  victoryTitle: string;
  victoryDesc: (score: number, pronunciationPoints: number, target: number) => string;
  playAgainButton: string;
  speechNotSupportedNotice: string;
  arrivalToast: (name: string, country: string) => string;
  stampEarnedToast: (title: string) => string;
  voiceTimbreLabel: string;
  timbreOkomo: string;
  timbreXimena: string;
  timbreMateo: string;
  // Speech & Accuracy Scoring
  speechListeningModalTitle: string;
  listeningStatus: string;
  stopAndEvaluateBtn: string;
  cancelVoiceBtn: string;
  speechResultTitle: string;
  selectedChoiceNum: (n: number) => string;
  accuracyLabel: string;
  speechAccuracyRetry: (accuracy: number, required: number) => string;
  bonusPointsEarned: (pts: number) => string;
  continueAfterVoice: string;
  typeSimulatorBtn: string;
  simulatorTitle: string;
  simulatorDesc: string;
  simulatorInputPlaceholder: string;
  testPronunciationBtn: string;
  noSpeechDetected: string;
  // Assist & Horseback Trail Run Minigame
  assistToggle: (on: boolean) => string;
  trailTitle: string;
  trailDestination: string;
  trailControlHintDesktop: string;
  trailControlHintTouch: string;
  trailSoakedAlert: (sec: string) => string;
  trailReadyGo: string;
  trailWinTitle: string;
  trailWinSubtitle: string;
  trailWinCulturalEs: string;
  trailWinCulturalEn: string;
  trailFailDogTitle: string;
  trailFailDogDesc: string;
  trailFailSoakedTitle: string;
  trailFailSoakedDesc: string;
  trailTimeSurvived: (sec: string) => string;
  trailSplashesLabel: (n: number, max: number) => string;
  trailPointsEarned: (pts: number) => string;
  trailRideAgainBtn: string;
  trailTryAgainBtn: string;
  trailBackAntiguaBtn: string;
  trailMilestoneBadge: string;
  trailMilestonePending: string;
  trailJumpBtnTouch: string;
  trailPaceTrot: string;
  trailPaceCanter: string;
  trailPaceGallop: string;
  // Bioko Swamp Crossing Minigame (Malabo, Equatorial Guinea)
  swampTitle: string;
  swampDestination: string;
  swampGuidingPlayer: string;
  swampGuidingOkomo: string;
  swampCuePlayerRoad: string;
  swampCueOkomoRoad: string;
  swampCuePlayerSwamp: string;
  swampCueOkomoSwamp: string;
  swampCuePlayerFinal: string;
  swampCueOkomoFinal: string;
  swampStageLabel: (stage: number) => string;
  swampLandmarkMalabo: string;
  swampLandmarkCacao: string;
  swampLandmarkBasalt: string;
  swampLandmarkIladyi: string;
  swampControlDesktop: string;
  swampControlTouch: string;
  swampBackMalaboBtn: string;
  swampWinTitle: string;
  swampWinSubtitle: string;
  swampWinCulturalEs: string;
  swampWinCulturalEn: string;
  swampFailTitle: string;
  swampFailDesc: string;
  swampCovesClearedStat: (n: number, total: number) => string;
  swampStageProgressStat: (stage: number, total: number, pct: number) => string;
  swampPlayAgainBtn: string;
  swampTryAgainBtn: string;
  swampMilestoneBadge: string;
  swampMilestonePending: string;
  // La Paz Plaza Jam Rhythm Minigame (Peña de Calle Jaén, Bolivia)
  jamTitle: string;
  jamSubtitle: string;
  jamRoundLabel: (round: number, total: number) => string;
  jamAccuracyGoalHud: (pct: number, goal: number) => string;
  jamAccuracyCompactHud: (pct: number, goal: number) => string;
  jamAccuracyNeededStat: (pct: number, goal: number) => string;
  jamBreakdownPerfect: string;
  jamBreakdownGood: string;
  jamBreakdownMisses: string;
  jamPhaseCountIn: string;
  jamPhaseListen: string;
  jamPhasePlay: string;
  jamPhaseCelebrate: string;
  jamControlDesktop: string;
  jamControlTouch: string;
  jamStrumBtnTouch: string;
  jamBackLaPazBtn: string;
  jamWinTitle: string;
  jamWinSubtitle: string;
  jamWinCulturalEs: string;
  jamWinCulturalEn: string;
  jamFailTitle: string;
  jamFailDesc: (goal: number) => string;
  jamRoundsStat: (done: number, total: number) => string;
  jamAccuracyStat: (pct: number) => string;
  jamPlayAgainBtn: string;
  jamTryAgainBtn: string;
  jamMilestoneBadge: string;
  jamMilestonePending: string;
}

export const TRANSLATIONS: Record<UiLanguage, UiTranslations> = {
  en: {
    gameTitle: 'SENDA VIVA',
    gameSubtitle: 'A cultural Spanish-learning journey across Equatorial Guinea, Guatemala, and Bolivia.',
    startJourney: 'START JOURNEY',
    introBullet1: '✨ Converse with local cultural mentors and learn authentic Spanish words with English translations.',
    introBullet2: '🎙️ Practice speaking in Spanish with microphone accuracy scoring (up to +50 bonus points!).',
    introBullet3: '📖 Collect cultural passport stamps and explore regional traditions and vocab notes.',
    journal: 'Passport Journal',
    atlas: 'Travel Atlas',
    menu: 'Menu',
    settings: 'Settings',
    language: 'Language',
    langName: 'English',
    confidenceTooltip: 'Conversational Confidence Hearts',
    fluencyScore: 'Fluency',
    ptsSuffix: 'pts',
    hintRegionalStampWon: 'Regional stamp earned! Open the Travel Atlas to explore the next nation.',
    hintTalkToMentor: (mentorName: string) => `Talk to ${mentorName} to learn local traditions and Spanish words.`,
    examinePrompt: '[E] Examine',
    examineMobilePrompt: 'Tap to inspect',
    talkPrompt: '💬 [E] Talk',
    talkMobilePrompt: '💬 Tap to talk',
    talkButtonMobile: 'TALK',
    hearPronunciation: 'Listen to Voice',
    showChoiceTranslations: 'Show answer translations',
    hideChoiceTranslations: 'Hide answer translations',
    muteGuideVoice: 'Mute guide voice',
    unmuteGuideVoice: 'Unmute guide voice',
    closeDialogue: 'Close dialogue',
    pronunciationProgress: (points: number, target: number) =>
      `Pronunciation ${points}/${target}`,
    pronunciationGoalRemaining: (points: number, target: number) =>
      `All stamps earned! Get ${Math.max(0, target - points)} more pronunciation points to win.`,
    vocabBankTitle: 'Word Bank & Vocab Notes',
    vocabBankSubtitle: 'Key Spanish terms in this conversation:',
    chooseResponseOrMic: 'Choose your response in Spanish (or speak into the mic):',
    speakInSpanishBonus: '🎤 Speak Spanish (+50 pts max)',
    listeningVoice: 'Listening... Speak in Spanish!',
    transcribingLabel: (text: string) => `Heard: "${text}"`,
    culturalTermTitle: 'Cultural Term',
    listenTermButton: 'Listen to Pronunciation',
    atlasTitle: 'Regional Travel Atlas',
    atlasSubtitle: 'Travel freely between the three Spanish-speaking destinations',
    currentLocationBadge: 'Current Location',
    travelHereButton: 'Travel Here',
    stampEarnedBadge: '✓ Stamp Earned',
    mentorBadge: 'Cultural Mentor',
    passportTitle: 'Cultural Passport & Stamps',
    passportSubtitle: 'Earn all 3 stamps and 400 pronunciation points to complete your Spanish adventure',
    noStampBadge: 'No Stamp Yet',
    completeDialogueLabel: 'Complete dialogue',
    totalFluencyLabel: 'Total Fluency Score:',
    howToPlayTitle: 'How to Play',
    howToPlayMovement: 'Movement: Use W/A/S/D or Arrow keys (or virtual D-Pad on touch devices) to explore town plazas.',
    howToPlayDialogue: 'Dialogue: Approach local mentors and press E or tap Talk. Guide dialogue includes English translations; response translations are optional.',
    howToPlayVoice: 'Voice & Accuracy: Speak a response with at least 80% accuracy to submit it and earn up to 50 pronunciation points. Collect 400 pronunciation points and all 3 stamps to win.',
    howToPlayHearts: 'Confidence: Respectful and culturally aware responses earn fluency points and stamps. Rushing costs hearts.',
    understoodButton: 'Got It',
    gameMenuTitle: 'GAME MENU',
    continueJourney: 'Continue Journey',
    musicToggle: (isMuted: boolean) => `Music: ${isMuted ? 'Off' : 'On'}`,
    sfxToggle: (isMuted: boolean) => `SFX: ${isMuted ? 'Off' : 'On'}`,
    languageSetting: (lang: UiLanguage) => `UI Language: ${lang === 'en' ? 'English (Active)' : 'Español'}`,
    restartRegion: 'Restart Current Region',
    guideButton: 'Guide & How to Play',
    quitToTitle: 'Quit to Title Screen',
    pausedTitle: 'PAUSED',
    pausedDesc: 'Press Escape to resume your cultural journey',
    resumeButton: 'RESUME',
    gameOverTitle: 'CONFIDENCE DEPLETED',
    gameOverDesc: (score: number) => `Final score: ${score} pts. Reflect on local conversational courtesies and try again.`,
    tryAgainButton: 'TRY AGAIN',
    victoryTitle: 'PASSPORT COMPLETE!',
    victoryDesc: (score: number, pronunciationPoints: number, target: number) => `Congratulations! You earned all three regional stamps and ${pronunciationPoints}/${target} pronunciation points, with ${score} total points.`,
    playAgainButton: 'PLAY AGAIN',
    speechNotSupportedNotice: 'Speech recognition is not supported in this browser. Use the Type/Practice Simulator below!',
    arrivalToast: (name: string, country: string) => `You have arrived in ${name}, ${country}!`,
    stampEarnedToast: (title: string) => `Splendid! You earned the ${title}. Open the Travel Atlas to continue your journey!`,
    voiceTimbreLabel: 'Voice Timbre',
    timbreOkomo: 'Deep & deliberate Afro-Hispanic voice',
    timbreXimena: 'Melodic & warm Mayan highland voice',
    timbreMateo: 'Resonant & musical Andean luthier voice',
    // Speech & Accuracy Scoring
    speechListeningModalTitle: 'Listening for Spanish Speech...',
    listeningStatus: 'Speak one of the Spanish response options clearly into your microphone:',
    stopAndEvaluateBtn: 'Done Speaking / Evaluate Accuracy',
    cancelVoiceBtn: 'Cancel',
    speechResultTitle: 'Speech Recognized!',
    selectedChoiceNum: (n: number) => `Selected Choice: Option [${n}]`,
    accuracyLabel: 'Pronunciation Accuracy',
    speechAccuracyRetry: (accuracy: number, required: number) =>
      `${accuracy}% accuracy. Try the sentence again to reach at least ${required}%.`,
    bonusPointsEarned: (pts: number) => `+${pts} pts Speaking Bonus!`,
    continueAfterVoice: 'Continue Dialogue',
    typeSimulatorBtn: '⌨️ Practice Simulator',
    simulatorTitle: 'Pronunciation & Speech Practice Simulator',
    simulatorDesc: 'If your mic is blocked or you want to practice spelling/pronunciation, type or copy the Spanish phrase below to test accuracy and score speaking bonus points!',
    simulatorInputPlaceholder: 'Type the Spanish response you want to practice...',
    testPronunciationBtn: 'Score & Submit Accuracy',
    noSpeechDetected: 'No speech recognized yet. Please speak clearly or try the Practice Simulator.',
    assistToggle: (on: boolean) => `Assist: ${on ? 'On' : 'Off'}`,
    trailTitle: 'CERRO DE LA CRUZ TRAIL',
    trailDestination: 'Cerro de la Cruz',
    trailControlHintDesktop: 'Tap SPACE/Click: Hop  •  Hold: Long Jump',
    trailControlHintTouch: 'Tap: Quick Hop  •  Hold: Long Jump',
    trailSoakedAlert: (sec: string) => `SOAKED! SLOWED (${sec}s)`,
    trailReadyGo: '¡VAMOS!',
    trailWinTitle: 'ARRIVED AT CERRO DE LA CRUZ!',
    trailWinSubtitle: 'You and Ximena reached the highland overlook above Antigua!',
    trailWinCulturalEs: 'Desde el Cerro de la Cruz se contempla toda La Antigua Guatemala y el imponente Volcán de Agua (Hunahpú).',
    trailWinCulturalEn: 'From Cerro de la Cruz, travelers take in the colonial skyline of Antigua framed by towering Volcán de Agua (Hunahpú).',
    trailFailDogTitle: 'SPOOKED BY A STRAY DOG!',
    trailFailDogDesc: 'A charging stray dog startled your horse on the highland trail. Listen for Ximena calling "¡Salta!" and hop cleanly over!',
    trailFailSoakedTitle: 'SOAKED TO THE SADDLE (3/3)!',
    trailFailSoakedDesc: 'Your horse splashed through 3 rain puddles and needs to dry off! Hold Jump longer to soar over wide blue puddles.',
    trailTimeSurvived: (sec: string) => `Time Ridden: ${sec}s / 60.0s`,
    trailSplashesLabel: (n: number, max: number) => `Puddle Splashes: ${n}/${max}`,
    trailPointsEarned: (pts: number) => `+${pts} Fluency Points Earned!`,
    trailRideAgainBtn: 'Ride Again',
    trailTryAgainBtn: 'Try Again',
    trailBackAntiguaBtn: 'Back to Antigua',
    trailMilestoneBadge: '🐎 Cerro de la Cruz Trail Complete',
    trailMilestonePending: '🐎 Talk to Ximena to ride to Cerro de la Cruz',
    trailJumpBtnTouch: 'JUMP',
    trailPaceTrot: 'Trot',
    trailPaceCanter: 'Canter',
    trailPaceGallop: 'Gallop!',
    swampTitle: 'BIOKO SWAMP CROSSING',
    swampDestination: 'Cascadas de Iladyi',
    swampGuidingPlayer: 'Guiding: Traveler',
    swampGuidingOkomo: 'Guiding: Okomo',
    swampCuePlayerRoad: 'Cross the highway to the safe terrace ahead!',
    swampCueOkomoRoad: 'Escort Okomo to your exact spot on the terrace!',
    swampCuePlayerSwamp: 'Ride the logs & lily pads to the next bank!',
    swampCueOkomoSwamp: 'Bring Okomo across to reunite at your spot!',
    swampCuePlayerFinal: 'Ride the Iladyi rapids to the waterfall overlook!',
    swampCueOkomoFinal: 'Bring Okomo up to reunite at Cascadas de Iladyi!',
    swampStageLabel: (stage: number) =>
      stage === 1
        ? 'Stage 1/3 • Malabo Outskirts'
        : stage === 2
          ? 'Stage 2/3 • Deep Estuary'
          : 'Stage 3/3 • Iladyi Rapids',
    swampLandmarkMalabo: 'Malabo',
    swampLandmarkCacao: 'Cacao Grove',
    swampLandmarkBasalt: 'Basalt View',
    swampLandmarkIladyi: 'Iladyi Falls',
    swampControlDesktop: 'WASD / Arrows: Hop 1 tile',
    swampControlTouch: 'Swipe ↑ ↓ ← → anywhere to hop',
    swampBackMalaboBtn: 'Back to Malabo',
    swampWinTitle: 'ARRIVED AT CASCADAS DE ILADYI!',
    swampWinSubtitle: 'You and Okomo climbed from Malabo Coast through all 3 stages to the emerald waterfalls!',
    swampWinCulturalEs: 'Las Cascadas de Iladyi caen entre selvas esmeralda en el sur de la Isla de Bioko, corazón natural de Guinea Ecuatorial.',
    swampWinCulturalEn: 'The Iladyi Cascades plunge through emerald rainforests in southern Bioko Island, the lush natural heart of Equatorial Guinea.',
    swampFailTitle: 'CAUGHT IN THE CROSSING!',
    swampFailDesc: 'Every road and river lane speeds up as you climb! Time the traffic gaps and swift upper logs to reunite with Okomo.',
    swampCovesClearedStat: (n: number, total: number) => `Stages Cleared: ${n}/${total}`,
    swampStageProgressStat: (stage: number, total: number, pct: number) =>
      `Stage ${stage}/${total} • Expedition Progress: ${pct}%`,
    swampPlayAgainBtn: 'Cross Again',
    swampTryAgainBtn: 'Try Again',
    swampMilestoneBadge: '🌊 Cascadas de Iladyi Crossing Complete',
    swampMilestonePending: '🌊 Talk to Okomo to cross to Cascadas de Iladyi',
    jamTitle: 'LA PAZ PLAZA JAM',
    jamSubtitle: 'Peña de Calle Jaén',
    jamRoundLabel: (round: number, total: number) => `Phrase ${round}/${total}`,
    jamAccuracyGoalHud: (pct: number, goal: number) => `Accuracy: ${pct}% (Goal: ${goal}%+)`,
    jamAccuracyCompactHud: (pct: number, goal: number) => `${pct}% / ${goal}%+`,
    jamAccuracyNeededStat: (pct: number, goal: number) => `${pct}% / ${goal}% needed`,
    jamBreakdownPerfect: 'Perfect',
    jamBreakdownGood: 'Good',
    jamBreakdownMisses: 'Misses',
    jamPhaseCountIn: 'GET READY • ¡ESCÚCHALO!',
    jamPhaseListen: 'LISTEN • ¡ESCUCHA AL CAJÓN!',
    jamPhasePlay: 'YOUR TURN • ¡TOCA EL RITMO!',
    jamPhaseCelebrate: '¡QUÉ RITMO! • GREAT GROOVE!',
    jamControlDesktop: 'SPACE / J / K / Click: Strum on beat • Goal: 80%+ Accuracy',
    jamControlTouch: 'Tap STRUM or stage on the beat • Goal: 80%+ Accuracy',
    jamStrumBtnTouch: 'STRUM',
    jamBackLaPazBtn: 'Back to La Paz',
    jamWinTitle: '¡JALLALLA! PLAZA ENCORE!',
    jamWinSubtitle: 'You, Mateo, and the cajón played the full song with soaring rhythm for the Calle Jaén crowd!',
    jamWinCulturalEs: 'En las peñas de La Paz, el cajón marca el compás del huayño mientras las guitarras y el charango tejen melodías que unen a toda la plaza.',
    jamWinCulturalEn: 'At traditional Bolivian peñas in La Paz, the wooden cajón drives the upbeat huayño pulse while guitars and charangos weave melodies that bring the plaza together.',
    jamFailTitle: 'SO CLOSE — PLAY AN ENCORE!',
    jamFailDesc: (goal: number) => `You and Mateo finished all 5 phrases! Reach ${goal}%+ Rhythm Accuracy across the full song to earn the plaza ovation.`,
    jamRoundsStat: (done: number, total: number) => `Phrases Played: ${done}/${total}`,
    jamAccuracyStat: (pct: number) => `Rhythm Accuracy: ${pct}%`,
    jamPlayAgainBtn: 'Jam Again',
    jamTryAgainBtn: 'Restart from Round 1',
    jamMilestoneBadge: '🎸 La Paz Plaza Rhythm Jam Complete',
    jamMilestonePending: '🎸 Talk to Mateo to jam in La Paz Plaza',
  },
  es: {
    gameTitle: 'SENDA VIVA',
    gameSubtitle: 'Un viaje cultural en español por Guinea Ecuatorial, Guatemala y Bolivia.',
    startJourney: 'INICIAR VIAJE',
    introBullet1: '✨ Conversa con mentores culturales locales y aprende palabras auténticas con traducciones al inglés.',
    introBullet2: '🎙️ Practica pronunciación en español con puntuación de precisión (¡hasta +50 puntos de bono!).',
    introBullet3: '📖 Colecciona sellos de pasaporte y explora ricas tradiciones regionales y vocabulario.',
    journal: 'Pasaporte',
    atlas: 'Atlas de Viaje',
    menu: 'Menú',
    settings: 'Ajustes',
    language: 'Idioma',
    langName: 'Español',
    confidenceTooltip: 'Corazones de Confianza Conversacional',
    fluencyScore: 'Fluidez',
    ptsSuffix: 'pts',
    hintRegionalStampWon: '¡Sello regional obtenido! Abre el Atlas de Viaje para explorar el siguiente destino.',
    hintTalkToMentor: (mentorName: string) => `Conversa con ${mentorName} para descubrir tradiciones locales y palabras en español.`,
    examinePrompt: '[E] Examinar',
    examineMobilePrompt: 'Toca para leer',
    talkPrompt: '💬 [E] Hablar',
    talkMobilePrompt: '💬 Toca para hablar',
    talkButtonMobile: 'HABLAR',
    hearPronunciation: 'Escuchar Voz',
    showChoiceTranslations: 'Mostrar traducciones de respuestas',
    hideChoiceTranslations: 'Ocultar traducciones de respuestas',
    muteGuideVoice: 'Silenciar voz del guía',
    unmuteGuideVoice: 'Activar voz del guía',
    closeDialogue: 'Cerrar diálogo',
    pronunciationProgress: (points: number, target: number) =>
      `Pronunciación ${points}/${target}`,
    pronunciationGoalRemaining: (points: number, target: number) =>
      `¡Sellos completos! Gana ${Math.max(0, target - points)} puntos más de pronunciación para vencer.`,
    vocabBankTitle: 'Banco de Palabras & Vocabulario',
    vocabBankSubtitle: 'Términos en español clave en esta conversación:',
    chooseResponseOrMic: 'Elige tu respuesta en español (o habla al micrófono):',
    speakInSpanishBonus: '🎤 Hablar en Español (+50 pts máx)',
    listeningVoice: 'Escuchando... ¡Habla en español!',
    transcribingLabel: (text: string) => `Escuchado: "${text}"`,
    culturalTermTitle: 'Término Cultural',
    listenTermButton: 'Escuchar Pronunciación',
    atlasTitle: 'Atlas Regional de Viaje',
    atlasSubtitle: 'Viaja libremente entre los tres destinos hispanohablantes',
    currentLocationBadge: 'Ubicación Actual',
    travelHereButton: 'Viajar Aquí',
    stampEarnedBadge: '✓ Sello Obtenido',
    mentorBadge: 'Mentor Cultural',
    passportTitle: 'Diario de Viaje & Sellos',
    passportSubtitle: 'Obtén los 3 sellos y 400 puntos de pronunciación para completar tu aventura cultural',
    noStampBadge: 'Sin Sello Aún',
    completeDialogueLabel: 'Completa el diálogo',
    totalFluencyLabel: 'Puntuación Total de Fluidez:',
    howToPlayTitle: 'Cómo Jugar',
    howToPlayMovement: 'Movimiento: Usa W/A/S/D o Flechas (o D-Pad en móvil) para explorar las calles de cada pueblo.',
    howToPlayDialogue: 'Diálogo: Acércate a los mentores y presiona E o pulsa Hablar. El diálogo del guía incluye traducción; las respuestas se pueden traducir opcionalmente.',
    howToPlayVoice: 'Voz y precisión: Pronuncia una respuesta con al menos 80% de precisión para enviarla y ganar hasta 50 puntos. Obtén 400 puntos de pronunciación y los 3 sellos para vencer.',
    howToPlayHearts: 'Confianza: Las respuestas respetuosas otorgan puntos y sellos. Rushing o descortesía cuesta corazones.',
    understoodButton: 'Entendido',
    gameMenuTitle: 'MENÚ DE JUEGO',
    continueJourney: 'Continuar Viaje',
    musicToggle: (isMuted: boolean) => `Música: ${isMuted ? 'Off' : 'On'}`,
    sfxToggle: (isMuted: boolean) => `SFX: ${isMuted ? 'Off' : 'On'}`,
    languageSetting: (lang: UiLanguage) => `Idioma de Interfaz: ${lang === 'en' ? 'English' : 'Español'}`,
    restartRegion: 'Reiniciar Región Actual',
    guideButton: 'Guía & Cómo Jugar',
    quitToTitle: 'Salir a la Portada',
    pausedTitle: 'PAUSA',
    pausedDesc: 'Presiona Escape para reanudar tu viaje cultural',
    resumeButton: 'REANUDAR',
    gameOverTitle: 'CONFIANZA AGOTADA',
    gameOverDesc: (score: number) => `Puntuación final: ${score} pts. Reflexiona sobre las cortesías locales y vuelve a intentarlo.`,
    tryAgainButton: 'REINTENTAR VIAJE',
    victoryTitle: '¡PASAPORTE COMPLETO!',
    victoryDesc: (score: number, pronunciationPoints: number, target: number) => `¡Felicitaciones! Obtuviste los tres sellos regionales y ${pronunciationPoints}/${target} puntos de pronunciación, con ${score} puntos en total.`,
    playAgainButton: 'JUGAR DE NUEVO',
    speechNotSupportedNotice: 'El reconocimiento de voz no está habilitado en este navegador. ¡Usa el simulador interactivo abajo!',
    arrivalToast: (name: string, country: string) => `¡Has llegado a ${name}, ${country}!`,
    stampEarnedToast: (title: string) => `¡Excelente! Obtuviste el ${title}. ¡Abre el Atlas para viajar al siguiente destino!`,
    voiceTimbreLabel: 'Timbre de Voz',
    timbreOkomo: 'Timbre profundo y pausado afrohispano',
    timbreXimena: 'Timbre melódico y cálido del altiplano maya',
    timbreMateo: 'Timbre resonante y musical de luthier andino',
    // Speech & Accuracy Scoring
    speechListeningModalTitle: 'Escuchando tu pronunciación...',
    listeningStatus: 'Pronuncia con claridad una de las opciones en español hacia tu micrófono:',
    stopAndEvaluateBtn: 'Terminar y Evaluar Precisión',
    cancelVoiceBtn: 'Cancelar',
    speechResultTitle: '¡Voz Reconocida!',
    selectedChoiceNum: (n: number) => `Opción Seleccionada: [${n}]`,
    accuracyLabel: 'Precisión de Pronunciación',
    speechAccuracyRetry: (accuracy: number, required: number) =>
      `${accuracy}% de precisión. Repite la frase hasta alcanzar al menos ${required}%.`,
    bonusPointsEarned: (pts: number) => `+${pts} pts Bono de Pronunciación!`,
    continueAfterVoice: 'Continuar Diálogo',
    typeSimulatorBtn: '⌨️ Simulador de Práctica',
    simulatorTitle: 'Simulador de Práctica de Pronunciación',
    simulatorDesc: 'Si tu micrófono está bloqueado o deseas practicar la escritura y pronunciación en español, escribe o pega la frase abajo para evaluar precisión y ganar bono.',
    simulatorInputPlaceholder: 'Escribe aquí la respuesta en español...',
    testPronunciationBtn: 'Evaluar Precisión & Enviar',
    noSpeechDetected: 'No se detectó voz aún. Habla claro o prueba el Simulador.',
    assistToggle: (on: boolean) => `Assist: ${on ? 'On' : 'Off'}`,
    trailTitle: 'SENDERO CERRO DE LA CRUZ',
    trailDestination: 'Cerro de la Cruz',
    trailControlHintDesktop: 'Toque ESPACIO/Clic: Salto Corto  •  Mantener: Salto Largo',
    trailControlHintTouch: 'Toque: Salto Corto  •  Mantener: Salto Largo',
    trailSoakedAlert: (sec: string) => `¡EMPAPADO! LENTO (${sec}s)`,
    trailReadyGo: '¡VAMOS!',
    trailWinTitle: '¡LLEGASTE AL CERRO DE LA CRUZ!',
    trailWinSubtitle: '¡Tú y Ximena alcanzaron el mirador sobre La Antigua Guatemala!',
    trailWinCulturalEs: 'Desde el Cerro de la Cruz se contempla toda La Antigua Guatemala y el imponente Volcán de Agua (Hunahpú).',
    trailWinCulturalEn: 'From Cerro de la Cruz, travelers take in the colonial skyline of Antigua framed by towering Volcán de Agua (Hunahpú).',
    trailFailDogTitle: '¡UN PERRO ASUSTÓ AL CABALLO!',
    trailFailDogDesc: 'Un perro callejero se cruzó por el sendero. Escucha a Ximena gritar "¡Salta!" y salta a tiempo para esquivarlo.',
    trailFailSoakedTitle: '¡EMPAPADOS EN CHARCOS (3/3)!',
    trailFailSoakedDesc: 'Tu caballo se mojó en 3 charcos de lluvia. Mantén presionado el salto para cruzar los charcos anchos.',
    trailTimeSurvived: (sec: string) => `Tiempo Cabalgado: ${sec}s / 60.0s`,
    trailSplashesLabel: (n: number, max: number) => `Charcos Pisados: ${n}/${max}`,
    trailPointsEarned: (pts: number) => `¡+${pts} Puntos de Fluidez Ganados!`,
    trailRideAgainBtn: 'Cabalgar de Nuevo',
    trailTryAgainBtn: 'Reintentar',
    trailBackAntiguaBtn: 'Volver a Antigua',
    trailMilestoneBadge: '🐎 Sendero Cerro de la Cruz Completado',
    trailMilestonePending: '🐎 Habla con Ximena para cabalgar al Cerro de la Cruz',
    trailJumpBtnTouch: 'SALTAR',
    trailPaceTrot: 'Trote',
    trailPaceCanter: 'Medio Galope',
    trailPaceGallop: '¡Galope!',
    swampTitle: 'CRUCE DEL MANGLAR',
    swampDestination: 'Cascadas de Iladyi',
    swampGuidingPlayer: 'Guiando: Viajero',
    swampGuidingOkomo: 'Guiando: Okomo',
    swampCuePlayerRoad: '¡Cruza la carretera hasta la terraza segura!',
    swampCueOkomoRoad: '¡Guía a Okomo hasta tu lugar exacto en la terraza!',
    swampCuePlayerSwamp: '¡Cruza por troncos y nenúfares a la siguiente orilla!',
    swampCueOkomoSwamp: '¡Lleva a Okomo hasta tu lugar para seguir juntos!',
    swampCuePlayerFinal: '¡Cruza los rápidos hasta el mirador de la cascada!',
    swampCueOkomoFinal: '¡Trae a Okomo para llegar juntos a Cascadas de Iladyi!',
    swampStageLabel: (stage: number) =>
      stage === 1
        ? 'Etapa 1/3 • Afueras de Malabo'
        : stage === 2
          ? 'Etapa 2/3 • Estuario Profundo'
          : 'Etapa 3/3 • Rápidos de Iladyi',
    swampLandmarkMalabo: 'Malabo',
    swampLandmarkCacao: 'Cacaotal',
    swampLandmarkBasalt: 'Mirador Basalto',
    swampLandmarkIladyi: 'Cascadas Iladyi',
    swampControlDesktop: 'WASD / Flechas: Saltar casilla',
    swampControlTouch: 'Desliza ↑ ↓ ← → en cualquier lugar',
    swampBackMalaboBtn: 'Volver a Malabo',
    swampWinTitle: '¡LLEGASTE A LAS CASCADAS DE ILADYI!',
    swampWinSubtitle: '¡Tú y Okomo ascendieron juntos desde la costa de Malabo hasta las cascadas esmeralda!',
    swampWinCulturalEs: 'Las Cascadas de Iladyi caen entre selvas esmeralda en el sur de la Isla de Bioko, corazón natural de Guinea Ecuatorial.',
    swampWinCulturalEn: 'The Iladyi Cascades plunge through emerald rainforests in southern Bioko Island, the lush natural heart of Equatorial Guinea.',
    swampFailTitle: '¡ATRAPADOS EN EL CRUCE!',
    swampFailDesc: 'Cada carretera y río se acelera al subir. Calcula bien los huecos del tráfico y los troncos rápidos para reunirte con Okomo.',
    swampCovesClearedStat: (n: number, total: number) => `Etapas Completadas: ${n}/${total}`,
    swampStageProgressStat: (stage: number, total: number, pct: number) =>
      `Etapa ${stage}/${total} • Avance de Expedición: ${pct}%`,
    swampPlayAgainBtn: 'Cruzar de Nuevo',
    swampTryAgainBtn: 'Reintentar',
    swampMilestoneBadge: '🌊 Cruce del Manglar Completado',
    swampMilestonePending: '🌊 Habla con Okomo para viajar a Cascadas de Iladyi',
    jamTitle: 'PEÑA DE CALLE JAÉN',
    jamSubtitle: 'Ritmo en la Plaza de La Paz',
    jamRoundLabel: (round: number, total: number) => `Frase ${round}/${total}`,
    jamAccuracyGoalHud: (pct: number, goal: number) => `Precisión: ${pct}% (Meta: ${goal}%+)`,
    jamAccuracyCompactHud: (pct: number, goal: number) => `${pct}% / ${goal}%+`,
    jamAccuracyNeededStat: (pct: number, goal: number) => `${pct}% / ${goal}% necesario`,
    jamBreakdownPerfect: 'Perfecto',
    jamBreakdownGood: 'Bien',
    jamBreakdownMisses: 'Fallos',
    jamPhaseCountIn: '¡PREPÁRATE! • 1 - 2 - 3',
    jamPhaseListen: '¡ESCUCHA AL CAJÓN! • LISTEN',
    jamPhasePlay: '¡TU TURNO! • TOCA EL RITMO',
    jamPhaseCelebrate: '¡QUÉ RITMO! • ¡BRAVO!',
    jamControlDesktop: 'ESPACIO / J / K / Clic: Tocar al compás • Meta: 80%+ Precisión',
    jamControlTouch: 'Toca TOCAR o la pantalla al compás • Meta: 80%+',
    jamStrumBtnTouch: 'TOCAR',
    jamBackLaPazBtn: 'Volver a La Paz',
    jamWinTitle: '¡JALLALLA! ¡OVACIÓN EN LA PLAZA!',
    jamWinSubtitle: '¡Tú, Mateo y el cajón tocaron toda la canción con gran ritmo para la gente de Calle Jaén!',
    jamWinCulturalEs: 'En las peñas de La Paz, el cajón marca el compás del huayño mientras las guitarras y el charango tejen melodías que unen a toda la plaza.',
    jamWinCulturalEn: 'At traditional Bolivian peñas in La Paz, the wooden cajón drives the upbeat huayño pulse while guitars and charangos weave melodies that bring the plaza together.',
    jamFailTitle: '¡CASI LO LOGRAS — OTRA VEZ!',
    jamFailDesc: (goal: number) => `¡Tú y Mateo terminaron las 5 frases! Alcanza ${goal}%+ de precisión de ritmo en toda la canción para ganar la ovación.`,
    jamRoundsStat: (done: number, total: number) => `Frases Tocadas: ${done}/${total}`,
    jamAccuracyStat: (pct: number) => `Precisión de Ritmo: ${pct}%`,
    jamPlayAgainBtn: 'Tocar de Nuevo',
    jamTryAgainBtn: 'Reiniciar desde Frase 1',
    jamMilestoneBadge: '🎸 Peña de Calle Jaén Completada',
    jamMilestonePending: '🎸 Habla con Mateo para tocar en la plaza de La Paz',
  },
};
