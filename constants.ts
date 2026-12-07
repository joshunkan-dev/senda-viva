import {SpriteConfig} from './utils/helper';

/**
 * Configuration for Senda Viva: Spanish Cultural Journey.
 */
export const CONFIG = {
  // Game Info
  title: {
    value: 'Senda Viva',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1376,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 768,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // System
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Theme
  backgroundColor: {
    value: '#1e1b18',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#e0a944',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Cinzel', 'Trajan Pro', Georgia, serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // Audio
  defaultMusicVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.7,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Gameplay Rules
  playerSpeed: {
    value: 280,
    type: 'number',
    label: 'Traveler Movement Speed',
    group: 'Rules',
  },
  interactionRadius: {
    value: 95,
    type: 'number',
    label: 'Interaction Radius',
    group: 'Rules',
  },
  startingConfidenceHearts: {
    value: 5,
    type: 'number',
    label: 'Starting Confidence Hearts',
    group: 'Rules',
  },
  fluencyPointsPerSuccess: {
    value: 100,
    type: 'number',
    label: 'Points Per Dialogue Success',
    group: 'Rules',
  },
  voiceBonusPoints: {
    value: 50,
    type: 'number',
    label: 'Voice Input Bonus Points',
    group: 'Rules',
  },
  speechRecognitionTimeout: {
    value: 6,
    type: 'number',
    label: 'Voice Recognition Timeout (sec)',
    group: 'Rules',
  },

  // Assets Aspect Ratios and Dimensions from read_assets_metadata
  assetBgMalaboAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Malabo Bg Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgAntiguaAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Antigua Bg Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgLaPazAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'La Paz Bg Aspect Ratio',
    group: 'ASSETS',
  },
  assetPassportAspectRatio: {
    value: 731 / 720,
    type: 'number',
    label: 'Passport Aspect Ratio',
    group: 'ASSETS',
  },
  assetCacaoAspectRatio: {
    value: 722 / 670,
    type: 'number',
    label: 'Cacao Basket Aspect Ratio',
    group: 'ASSETS',
  },
  assetTextileAspectRatio: {
    value: 822 / 572,
    type: 'number',
    label: 'Woven Textile Aspect Ratio',
    group: 'ASSETS',
  },
  assetCharangoAspectRatio: {
    value: 669 / 678,
    type: 'number',
    label: 'Charango Aspect Ratio',
    group: 'ASSETS',
  },
  assetMicrophoneAspectRatio: {
    value: 660 / 660,
    type: 'number',
    label: 'Retro Mic Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgGuatemalaTrailAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Guatemala Trail Bg Aspect Ratio',
    group: 'ASSETS',
  },
  assetHorseFrameAspectRatio: {
    value: 512 / 512,
    type: 'number',
    label: 'Horse Sprite Frame Aspect Ratio',
    group: 'ASSETS',
  },
  assetDogFrameAspectRatio: {
    value: 512 / 512,
    type: 'number',
    label: 'Stray Dog Frame Aspect Ratio',
    group: 'ASSETS',
  },
  assetRiderTravelerSeatedAspectRatio: {
    value: 394 / 722,
    type: 'number',
    label: 'Seated Traveler Rider Aspect Ratio',
    group: 'ASSETS',
  },
  assetRiderXimenaSeatedAspectRatio: {
    value: 680 / 779,
    type: 'number',
    label: 'Seated Ximena Rider Aspect Ratio',
    group: 'ASSETS',
  },
  assetVehicleTaxiAspectRatio: {
    value: 852 / 461,
    type: 'number',
    label: 'Malabo Taxi Aspect Ratio',
    group: 'ASSETS',
  },
  assetVehicleCacaoTruckAspectRatio: {
    value: 1007 / 597,
    type: 'number',
    label: 'Bioko Cacao Truck Aspect Ratio',
    group: 'ASSETS',
  },
  assetVehicleIslandBusAspectRatio: {
    value: 726 / 604,
    type: 'number',
    label: 'Island Minibus Aspect Ratio',
    group: 'ASSETS',
  },
  assetSwampLogAspectRatio: {
    value: 729 / 374,
    type: 'number',
    label: 'Swamp Mahogany Log Aspect Ratio',
    group: 'ASSETS',
  },
  assetSwampLilyPadAspectRatio: {
    value: 660 / 651,
    type: 'number',
    label: 'Swamp Lily Pad Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgBiokoCascadesAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Bioko Cascades Goal Aspect Ratio',
    group: 'ASSETS',
  },
  assetEnvBiokoCeibaAspectRatio: {
    value: 772 / 948,
    type: 'number',
    label: 'Bioko Ceiba Tree Aspect Ratio',
    group: 'ASSETS',
  },
  assetEnvBiokoFloraAspectRatio: {
    value: 732 / 696,
    type: 'number',
    label: 'Bioko Flora Cluster Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgLaPazBuskerPlazaAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'La Paz Busker Plaza Bg Aspect Ratio',
    group: 'ASSETS',
  },
  assetCajonPlayerIdleAspectRatio: {
    value: 401 / 722,
    type: 'number',
    label: 'Cajon Player Idle Aspect Ratio',
    group: 'ASSETS',
  },
  assetCajonPlayerStrikeAspectRatio: {
    value: 546 / 848,
    type: 'number',
    label: 'Cajon Player Strike Aspect Ratio',
    group: 'ASSETS',
  },
  assetGuitaristTravelerIdleAspectRatio: {
    value: 527 / 849,
    type: 'number',
    label: 'Guitarist Traveler Idle Aspect Ratio',
    group: 'ASSETS',
  },
  assetGuitaristTravelerStrumAspectRatio: {
    value: 658 / 843,
    type: 'number',
    label: 'Guitarist Traveler Strum Aspect Ratio',
    group: 'ASSETS',
  },
  assetGuitaristTravelerMissAspectRatio: {
    value: 580 / 845,
    type: 'number',
    label: 'Guitarist Traveler Miss Aspect Ratio',
    group: 'ASSETS',
  },
  assetGuitaristMateoIdleAspectRatio: {
    value: 560 / 828,
    type: 'number',
    label: 'Guitarist Mateo Idle Aspect Ratio',
    group: 'ASSETS',
  },
  assetGuitaristMateoStrumAspectRatio: {
    value: 581 / 840,
    type: 'number',
    label: 'Guitarist Mateo Strum Aspect Ratio',
    group: 'ASSETS',
  },
  assetCrowdLaPazPlazaAspectRatio: {
    value: 1298 / 581,
    type: 'number',
    label: 'La Paz Plaza Crowd Aspect Ratio',
    group: 'ASSETS',
  },

  // La Paz Plaza Rhythm Jam Minigame Tuning (Peña de Calle Jaén, Bolivia)
  jamPassAccuracyPct: {
    value: 80,
    type: 'number',
    label: 'Rhythm Jam Win Accuracy (%)',
    group: 'MINIGAME',
  },
  jamWinBonusPoints: {
    value: 150,
    type: 'number',
    label: 'Plaza Jam Fluency Bonus',
    group: 'MINIGAME',
  },
  jamPerfectWindowMs: {
    value: 95,
    type: 'number',
    label: 'Rhythm Perfect Window (ms)',
    group: 'MINIGAME',
  },
  jamGoodWindowMs: {
    value: 175,
    type: 'number',
    label: 'Rhythm Good Window (ms)',
    group: 'MINIGAME',
  },
  jamPerfectPoints: {
    value: 25,
    type: 'number',
    label: 'Perfect Beat Bonus Points',
    group: 'MINIGAME',
  },
  jamGoodPoints: {
    value: 15,
    type: 'number',
    label: 'Good Beat Bonus Points',
    group: 'MINIGAME',
  },

  // Bioko Swamp Crossing Minigame Tuning (Malabo, Equatorial Guinea)
  swampStartingLives: {
    value: 4,
    type: 'number',
    label: 'Swamp Crossing Shared Lives',
    group: 'MINIGAME',
  },
  swampFinishSlots: {
    value: 3,
    type: 'number',
    label: 'Swamp Crossing Finish Coves',
    group: 'MINIGAME',
  },
  swampWinBonusPoints: {
    value: 150,
    type: 'number',
    label: 'Swamp Crossing Fluency Bonus',
    group: 'MINIGAME',
  },
  swampBaseLogSpeed: {
    value: 82,
    type: 'number',
    label: 'Swamp Base Log Speed',
    group: 'MINIGAME',
  },
  swampRowSpeedStep: {
    value: 26,
    type: 'number',
    label: 'Swamp Speed Increase Per Row',
    group: 'MINIGAME',
  },
  swampClearSpeedBonus: {
    value: 0.12,
    type: 'number',
    label: 'Swamp Speed Ramp Per Cove',
    group: 'MINIGAME',
  },

  // Horseback Trail Run Minigame Tuning
  trailDurationSeconds: {
    value: 60,
    type: 'number',
    label: 'Trail Run Duration (sec)',
    group: 'MINIGAME',
  },
  trailBaseSpeed: {
    value: 420,
    type: 'number',
    label: 'Trail Base Scroll Speed',
    group: 'MINIGAME',
  },
  trailMaxSpeed: {
    value: 820,
    type: 'number',
    label: 'Trail Max Scroll Speed',
    group: 'MINIGAME',
  },
  trailSlowMultiplier: {
    value: 0.62,
    type: 'number',
    label: 'Soaked Speed Multiplier',
    group: 'MINIGAME',
  },
  trailSlowDuration: {
    value: 5.0,
    type: 'number',
    label: 'Soaked Slow-Down Duration (sec)',
    group: 'MINIGAME',
  },
  trailMaxSplashes: {
    value: 3,
    type: 'number',
    label: 'Max Puddle Splashes',
    group: 'MINIGAME',
  },
  trailWinBonusPoints: {
    value: 150,
    type: 'number',
    label: 'Trail Arrival Fluency Bonus',
    group: 'MINIGAME',
  },

  // Touch & Analog Controls Tuning
  touchDeadZone: {
    value: 0.15,
    type: 'number',
    label: 'Touch Stick Dead Zone',
    group: 'CONTROLS',
  },
  touchSteerExpo: {
    value: 1.6,
    type: 'number',
    label: 'Touch Stick Curve Exponent',
    group: 'CONTROLS',
  },
  steerRate: {
    value: 12,
    type: 'number',
    label: 'Input Smooth Rate',
    group: 'CONTROLS',
  },
  steerReturnRate: {
    value: 18,
    type: 'number',
    label: 'Input Return Rate',
    group: 'CONTROLS',
  },
  stickRadiusPx: {
    value: 60,
    type: 'number',
    label: 'Virtual Stick Radius (px)',
    group: 'CONTROLS',
  },

  // Spritesheet configs
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/**
 * Type helper for reading values in game code
 */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 * @param key The configuration key.
 * @return The configuration value.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}
