// tslint:disable
/* eslint-disable */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Play,
  RotateCw,
  Volume2,
  VolumeX,
  Menu,
  X,
  Heart,
  Star,
  Sparkles,
  Info,
  HelpCircle,
  Trophy,
  ArrowLeft,
  Zap,
  Globe,
  Settings,
} from 'lucide-react';
import {getConfig} from './constants';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  createFixedStepper,
  drawAsset,
  drawBackground,
  Entity,
  formatTime,
  gameAudio,
  GameState,
  MenuOverlay,
  Overlay,
  prepareCanvas,
  useAssets,
  useAutoFocus,
  useInput,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';
import {findSpanishSpeechVoice} from './utils/speech';
import {
  hasAllRegionalStamps,
  MINIMUM_SPEECH_ACCURACY,
  meetsMinimumSpeechAccuracy,
  meetsPassportRequirements,
  PRONUNCIATION_POINTS_REQUIRED,
} from './utils/gameProgress';
import {
  REGIONS,
  RegionId,
  RegionData,
  DialogueStep,
  DialogueOption,
  VocabWord,
} from './dialogueData';
import {
  drawMentor,
  drawTraveler,
  drawCharacterPortrait,
  getMentorSpriteTopY,
} from './characterRenderer';
import {CountryFlag} from './CountryFlag';
import {TRANSLATIONS, UiLanguage} from './translations';
import {HorsebackTrailRun} from './HorsebackTrailRun';
import {BiokoSwampCrossing} from './BiokoSwampCrossing';
import {LaPazPlazaJam} from './LaPazPlazaJam';
import {
  createTouchState,
  useTouchMode,
  useTouchReset,
  FloatingStick,
  TapButton,
  shapeStick,
  approach,
} from './TouchControls';

const BACKGROUND_MUSIC_URL = 'assets/audio/bgm_cultural_journey.mp3';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

// Word normalization and matching helpers for Spanish accuracy evaluation
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove accents for fuzzy token comparison
    .replace(/[¿?¡!.,;:()"\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeWords(text: string): string[] {
  const norm = normalizeText(text);
  if (!norm) return [];
  return norm.split(' ').filter((w) => w.length > 0);
}

interface AccuracyResult {
  matchedOption: DialogueOption;
  matchedOptionIndex: number;
  accuracy: number; // 0 to 1
  bonusPoints: number; // 0 to 50
  targetWords: string[];
  spokenWords: string[];
  matchedWordsSet: Set<string>;
  rawTranscript: string;
}

function evaluateSpeechAccuracy(
  transcript: string,
  options: DialogueOption[],
): AccuracyResult | null {
  const spokenTokens = tokenizeWords(transcript);
  if (spokenTokens.length === 0 || options.length === 0) return null;

  let bestOption = options[0];
  let bestIndex = 0;
  let bestMatchScore = -1;
  let bestMatchedSet = new Set<string>();

  options.forEach((opt, idx) => {
    const targetTokens = tokenizeWords(opt.spanish);
    const targetSet = new Set(targetTokens);
    let matchedCount = 0;
    const currentMatchedSet = new Set<string>();

    spokenTokens.forEach((token) => {
      if (targetSet.has(token)) {
        matchedCount++;
        currentMatchedSet.add(token);
      } else {
        // Partial prefix/stem match for conjugated forms
        for (const targetWord of targetTokens) {
          if (
            targetWord.length >= 4 &&
            (token.startsWith(targetWord.slice(0, 4)) ||
              targetWord.startsWith(token.slice(0, 4)))
          ) {
            matchedCount += 0.8;
            currentMatchedSet.add(targetWord);
            break;
          }
        }
      }
    });

    const score = matchedCount / Math.max(1, targetTokens.length);
    if (score > bestMatchScore) {
      bestMatchScore = score;
      bestOption = opt;
      bestIndex = idx;
      bestMatchedSet = currentMatchedSet;
    }
  });

  const targetTokens = tokenizeWords(bestOption.spanish);
  let finalMatched = 0;
  targetTokens.forEach((tw) => {
    if (bestMatchedSet.has(tw)) {
      finalMatched++;
    }
  });

  const accuracy = Math.min(
    1,
    Math.max(0.15, finalMatched / Math.max(1, targetTokens.length)),
  );
  const bonusPoints = Math.round(accuracy * 50);

  return {
    matchedOption: bestOption,
    matchedOptionIndex: bestIndex,
    accuracy,
    bonusPoints,
    targetWords: targetTokens,
    spokenWords: spokenTokens,
    matchedWordsSet: bestMatchedSet,
    rawTranscript: transcript,
  };
}

function CharacterPortraitBox({
  regionId,
  assets,
}: {
  regionId: RegionId;
  assets: Record<string, HTMLImageElement | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCharacterPortrait(ctx, regionId, 64, assets);
  }, [regionId, assets]);

  return (
    <div className="relative w-12 h-12 md:w-14 md:h-14 rounded-xl border-2 border-amber-500/80 bg-stone-950 p-0.5 shadow-lg shrink-0 overflow-hidden flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={64}
        height={64}
        className="w-full h-full object-contain rounded-lg"
        style={{imageRendering: 'pixelated'}}
      />
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const lastCancelRef = useRef(false);

  // Playground SDK Integration
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  const canvasWidth = getConfig('baseCanvasWidth') as number;
  const canvasHeight = getConfig('baseCanvasHeight') as number;
  const isMobile = useIsMobile();

  // UI Language: English by default, toggleable to Spanish
  const [uiLang, setUiLang] = useState<UiLanguage>('en');
  const t = TRANSLATIONS[uiLang];

  // Assets Manifest - Prioritizes High-Tier 16-bit / 32-bit Retro Digital Sprites
  const ASSETS_MANIFEST: Record<string, string> = {
    bg_malabo_plaza: 'assets/images/bg_malabo_plaza.png',
    bg_antigua_street: 'assets/images/bg_antigua_street.png',
    bg_lapaz_plaza: 'assets/images/bg_lapaz_plaza.png',
    bg_guatemala_trail: 'assets/images/bg_guatemala_trail.png',
    item_travel_passport: 'assets/images/item_travel_passport.png',
    item_cacao_basket: 'assets/images/item_cacao_basket.png',
    item_woven_textile: 'assets/images/item_woven_textile.png',
    item_charango_instrument: 'assets/images/item_charango_instrument.png',
    ui_microphone_retro: 'assets/images/ui_microphone_retro.png',
    player_traveler: 'assets/images/player_traveler.png',
    player_traveler_idle: 'assets/images/player_traveler_idle.png',
    player_traveler_walk: 'assets/images/player_traveler_walk.png',
    npc_okomo_guinea: 'assets/images/npc_okomo_guinea.png',
    npc_okomo_guinea_idle: 'assets/images/npc_okomo_guinea_idle.png',
    npc_okomo_guinea_walk: 'assets/images/npc_okomo_guinea_walk.png',
    npc_ximena_guatemala: 'assets/images/npc_ximena_guatemala.png',
    npc_ximena_guatemala_idle: 'assets/images/npc_ximena_guatemala_idle.png',
    npc_ximena_guatemala_walk: 'assets/images/npc_ximena_guatemala_walk.png',
    npc_mateo_bolivia: 'assets/images/npc_mateo_bolivia.png',
    npc_mateo_bolivia_idle: 'assets/images/npc_mateo_bolivia_idle.png',
    npc_mateo_bolivia_walk: 'assets/images/npc_mateo_bolivia_walk.png',
    horse_chestnut_quad_running: 'assets/images/horse_chestnut_quad_running.png',
    horse_chestnut_quad_jump: 'assets/images/horse_chestnut_quad_jump.png',
    horse_dapple_quad_running: 'assets/images/horse_dapple_quad_running.png',
    horse_dapple_quad_jump: 'assets/images/horse_dapple_quad_jump.png',
    rider_traveler_seated: 'assets/images/rider_traveler_seated.png',
    rider_ximena_seated: 'assets/images/rider_ximena_seated.png',
    stray_dog_gray_quad_running: 'assets/images/stray_dog_gray_quad_running.png',
    vehicle_malabo_taxi: 'assets/images/vehicle_malabo_taxi.png',
    vehicle_cacao_truck: 'assets/images/vehicle_cacao_truck.png',
    vehicle_island_bus: 'assets/images/vehicle_island_bus.png',
    swamp_floating_log: 'assets/images/swamp_floating_log.png',
    swamp_lily_pad: 'assets/images/swamp_lily_pad.png',
    bg_bioko_cascades_goal: 'assets/images/bg_bioko_cascades_goal.png',
    env_bioko_ceiba_tree: 'assets/images/env_bioko_ceiba_tree.png',
    env_bioko_flora_cluster: 'assets/images/env_bioko_flora_cluster.png',
    bg_lapaz_busker_plaza: 'assets/images/bg_lapaz_busker_plaza.png',
    cajon_player_idle: 'assets/images/cajon_player_idle.png',
    cajon_player_strike: 'assets/images/cajon_player_strike.png',
    guitarist_traveler_idle: 'assets/images/guitarist_traveler_idle.png',
    guitarist_traveler_strum: 'assets/images/guitarist_traveler_strum.png',
    guitarist_traveler_miss: 'assets/images/guitarist_traveler_miss.png',
    guitarist_mateo_idle: 'assets/images/guitarist_mateo_idle.png',
    guitarist_mateo_strum: 'assets/images/guitarist_mateo_strum.png',
    crowd_lapaz_plaza: 'assets/images/crowd_lapaz_plaza.png',
  };

  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);

  if (!stepperRef.current) {
    const stepMs = getConfig('stepMs');
    const maxSubSteps = getConfig('maxSubSteps');
    stepperRef.current = createFixedStepper(stepMs, maxSubSteps);
  }

  // Playground Save & Resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(Math.max(1, initialLevel), 3);
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  // Active Region
  const regionKeys: RegionId[] = ['malabo', 'antigua', 'lapaz'];
  const [currentRegionId, setCurrentRegionId] = useState<RegionId>(
    regionKeys[startLevel - 1] || 'malabo',
  );
  const currentRegionRef = useRef<RegionId>(currentRegionId);
  currentRegionRef.current = currentRegionId;

  // Confidence Hearts (Max 5)
  const startingHearts = (getConfig('startingConfidenceHearts') as number) || 5;
  const [hearts, setHearts] = useState<number>(startingHearts);
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;

  // Stamps, Trail Milestone & Collectibles Unlocked
  const [unlockedStamps, setUnlockedStamps] = useState<Record<RegionId, boolean>>({
    malabo: false,
    antigua: false,
    lapaz: false,
  });
  const unlockedStampsRef = useRef(unlockedStamps);
  unlockedStampsRef.current = unlockedStamps;
  const [pronunciationPoints, setPronunciationPoints] = useState(0);
  const pronunciationPointsRef = useRef(0);
  const [cerroTrailCompleted, setCerroTrailCompleted] = useState(false);
  const [isTrailMinigameActive, setIsTrailMinigameActive] = useState(false);
  const isTrailMinigameActiveRef = useRef(false);
  isTrailMinigameActiveRef.current = isTrailMinigameActive;
  const [biokoSwampCompleted, setBiokoSwampCompleted] = useState(false);
  const [isSwampMinigameActive, setIsSwampMinigameActive] = useState(false);
  const isSwampMinigameActiveRef = useRef(false);
  isSwampMinigameActiveRef.current = isSwampMinigameActive;
  const [laPazJamCompleted, setLaPazJamCompleted] = useState(false);
  const [isJamMinigameActive, setIsJamMinigameActive] = useState(false);
  const isJamMinigameActiveRef = useRef(false);
  isJamMinigameActiveRef.current = isJamMinigameActive;

  // UI Overlays & Drawers
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isPassportOpen, setIsPassportOpen] = useState(false);
  const [isAtlasOpen, setIsAtlasOpen] = useState(false);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const [isSfxMuted, setIsSfxMuted] = useState(false);
  const [assistOn, setAssistOn] = useState(false);

  // Adaptive Touch Controls (via useTouchMode, never useIsMobile())
  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);
  useTouchReset(
    touchRef,
    `${gameState.status}:${isTrailMinigameActive}:${isSwampMinigameActive}:${isJamMinigameActive}`,
    showTouchControls,
    isGameMenuOpen,
  );

  // Active Cutscene Dialogue State
  const [activeDialogueStep, setActiveDialogueStep] = useState<DialogueStep | null>(
    null,
  );
  const [dialogueFeedback, setDialogueFeedback] = useState<{
    text: string;
    insight: string;
    isCorrect: boolean;
  } | null>(null);
  const [showChoiceTranslations, setShowChoiceTranslations] = useState(false);
  const [showVocabNotes, setShowVocabNotes] = useState(true);
  const [isGuideVoiceMuted, setIsGuideVoiceMuted] = useState(false);

  // Speech Recognition States
  const [isListening, setIsListening] = useState(false);
  const [transcribedText, setTranscribedText] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [speechAccuracyFeedback, setSpeechAccuracyFeedback] =
    useState<AccuracyResult | null>(null);
  const [speechRetryAccuracy, setSpeechRetryAccuracy] = useState<number | null>(
    null,
  );
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [simulatorInputText, setSimulatorInputText] = useState('');
  const recognitionRef = useRef<any>(null);
  const latestTranscriptRef = useRef('');
  const dialogueTransitionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const isResponsePendingRef = useRef(false);

  // Interactive Toast Message
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<any>(null);

  const showToast = useCallback((msg: string, dur = 3500) => {
    setToastMessage(msg);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, dur);
  }, []);

  const tryCompletePassport = useCallback(
    (stamps: Record<RegionId, boolean>, points: number) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        runWonRef.current ||
        !meetsPassportRequirements(stamps, points)
      ) {
        return false;
      }

      runWonRef.current = true;
      setTimeout(() => {
        setGameState((prev) => ({...prev, status: 'VICTORY'}));
      }, 450);
      return true;
    },
    [],
  );

  const awardPronunciationPoints = useCallback(
    (points: number) => {
      const earned = Math.max(0, Math.floor(points));
      if (!earned) return;

      const total = pronunciationPointsRef.current + earned;
      pronunciationPointsRef.current = total;
      setPronunciationPoints(total);
      setGameState((prev) => ({...prev, score: prev.score + earned}));
      tryCompletePassport(unlockedStampsRef.current, total);
    },
    [tryCompletePassport],
  );

  const awardRegionalStamp = useCallback(
    (regionId: RegionId, announce = false) => {
      const previous = unlockedStampsRef.current;
      const updated = {...previous, [regionId]: true};
      unlockedStampsRef.current = updated;
      setUnlockedStamps(updated);

      const allNowEarned = hasAllRegionalStamps(updated);
      const allJustEarned =
        allNowEarned && !hasAllRegionalStamps(previous);
      if (allJustEarned) {
        gameAudio.playLevelUpStinger();
        if (pronunciationPointsRef.current < PRONUNCIATION_POINTS_REQUIRED) {
          showToast(
            t.pronunciationGoalRemaining(
              pronunciationPointsRef.current,
              PRONUNCIATION_POINTS_REQUIRED,
            ),
            5000,
          );
        }
      } else if (announce && !previous[regionId]) {
        gameAudio.playLevelUpStinger();
        const region = REGIONS[regionId];
        const stampName =
          uiLang === 'en' ? region.stampTitleEn : region.stampTitle;
        showToast(t.stampEarnedToast(stampName), 5000);
      }

      return updated;
    },
    [showToast, t, uiLang],
  );

  // Animation Timer Ref for smooth breathing & strides
  const animTimerRef = useRef(0);

  // Simulation Refs: Player & Mentor stand firmly in stable 2D oblique view
  const initialRegionData = REGIONS[regionKeys[startLevel - 1] || 'malabo'];
  const playerRef = useRef({
    x: initialRegionData.playerSpawnX,
    y: initialRegionData.playerSpawnY,
    width: 90,
    height: 90,
    vx: 0,
    vy: 0,
    facingRight: initialRegionData.playerFacingRight,
    isMoving: false,
  });

  const mentorRef = useRef({
    x: initialRegionData.mentorX,
    y: initialRegionData.mentorY,
    width: 96,
    height: 96,
  });

  const particlesRef = useRef<Particle[]>([]);
  const nearMentorRef = useRef(false);

  // Smoothed analog movement vector ref
  const moveSmoothRef = useRef({vx: 0, vy: 0});

  // Level & score sync
  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
      const targetRegion = regionKeys[gameState.level - 1] || 'malabo';
      setCurrentRegionId(targetRegion);
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
      gameAudio.playVictoryFanfare();
    } else if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey = gameState.status !== 'START';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  const inputRef = useInput(canvasRef, true, {
    width: canvasWidth,
    height: canvasHeight,
  });

  // Spawn celebratory confetti particles
  const spawnCelebrationParticles = useCallback((cx: number, cy: number) => {
    const colors = ['#f59e0b', '#10b981', '#ef4444', '#3b82f6', '#ec4899', '#ffffff'];
    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 240;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        size: 3 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        life: 0,
        maxLife: 1.2 + Math.random() * 0.8,
      });
    }
  }, []);

  // Web Speech Synthesis with Region-Specific Voice Timbre & Audio Chirps
  const speakSpanishPhrase = useCallback(
    (text: string, characterId?: RegionId, forcePlayback = false) => {
      if (isGuideVoiceMuted && !forcePlayback) return;
      const targetChar = characterId || currentRegionRef.current;
      gameAudio.playCharacterDialogueChirp(targetChar);

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = 'es-ES';

          if (targetChar === 'malabo') {
            utterance.pitch = 0.85;
            utterance.rate = 0.90;
          } else if (targetChar === 'antigua') {
            utterance.pitch = 1.20;
            utterance.rate = 1.00;
          } else {
            utterance.pitch = 0.95;
            utterance.rate = 0.98;
          }

          const voice = findSpanishSpeechVoice(
            window.speechSynthesis.getVoices(),
            targetChar === 'antigua',
          );
          if (voice) {
            utterance.voice = voice;
            utterance.lang = voice.lang || utterance.lang;
          }

          window.speechSynthesis.speak(utterance);
        } catch (err) {
          console.warn('Speech synthesis error:', err);
        }
      }
    },
    [isGuideVoiceMuted],
  );

  const closeDialogue = useCallback(() => {
    if (dialogueTransitionTimeoutRef.current !== null) {
      clearTimeout(dialogueTransitionTimeoutRef.current);
      dialogueTransitionTimeoutRef.current = null;
    }
    isResponsePendingRef.current = false;
    latestTranscriptRef.current = '';
    if (recognitionRef.current && isListening) {
      try {
        recognitionRef.current.abort();
      } catch (error) {
        console.warn('Speech recognition abort error:', error);
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsListening(false);
    setTranscribedText('');
    setIsSimulatorOpen(false);
    setSpeechAccuracyFeedback(null);
    setSpeechRetryAccuracy(null);
    setDialogueFeedback(null);
    setActiveDialogueStep(null);
  }, [isListening]);

  useEffect(() => {
    if (gameState.status === 'GAME_OVER' || gameState.status === 'VICTORY') {
      closeDialogue();
    }
  }, [closeDialogue, gameState.status]);

  useEffect(() => {
    const minigameActive =
      isTrailMinigameActive || isSwampMinigameActive || isJamMinigameActive;
    if (
      (!activeDialogueStep && !minigameActive) ||
      gameState.status !== 'PLAYING'
    ) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }, [
    activeDialogueStep,
    gameState.status,
    isJamMinigameActive,
    isSwampMinigameActive,
    isTrailMinigameActive,
  ]);

  // Setup / Switch Region
  const switchRegion = useCallback(
    (regionId: RegionId) => {
      closeDialogue();
      setCurrentRegionId(regionId);
      currentRegionRef.current = regionId;
      const rData = REGIONS[regionId];

      setGameState((prev) => ({
        ...prev,
        level: rData.level,
      }));

      playerRef.current.x = rData.playerSpawnX;
      playerRef.current.y = rData.playerSpawnY;
      playerRef.current.vx = 0;
      playerRef.current.vy = 0;
      playerRef.current.facingRight = rData.playerFacingRight;
      playerRef.current.isMoving = false;

      mentorRef.current.x = rData.mentorX;
      mentorRef.current.y = rData.mentorY;

      setIsTrailMinigameActive(false);
      setIsSwampMinigameActive(false);
      setIsJamMinigameActive(false);
      setIsAtlasOpen(false);

      const rName = uiLang === 'en' ? rData.nameEn : rData.name;
      const rCountry = uiLang === 'en' ? rData.countryEn : rData.country;
      showToast(t.arrivalToast(rName, rCountry));
      gameAudio.playPowerupChime();
    },
    [closeDialogue, showToast, t, uiLang],
  );

  // Start / Init Game
  const startRun = useCallback(
    (level: number, score: number) => {
      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;

      const targetRegion = regionKeys[level - 1] || 'malabo';
      setCurrentRegionId(targetRegion);
      currentRegionRef.current = targetRegion;

      setHearts(startingHearts);
      heartsRef.current = startingHearts;

      const rData = REGIONS[targetRegion];
      playerRef.current.x = rData.playerSpawnX;
      playerRef.current.y = rData.playerSpawnY;
      playerRef.current.vx = 0;
      playerRef.current.vy = 0;
      playerRef.current.facingRight = rData.playerFacingRight;
      playerRef.current.isMoving = false;
      mentorRef.current.x = rData.mentorX;
      mentorRef.current.y = rData.mentorY;

      closeDialogue();
      setIsTrailMinigameActive(false);
      setIsSwampMinigameActive(false);
      setIsJamMinigameActive(false);
      setIsGameMenuOpen(false);
      setIsSettingsOpen(false);
      setIsHowToPlayOpen(false);
      setIsPassportOpen(false);
      setIsAtlasOpen(false);

      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level,
        score,
      }));

      if (sdk) {
        sdk.startGame();
      }
      gameAudio.playConfirmSelect();
    },
    [closeDialogue, sdk, startingHearts],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    const emptyStamps = {
      malabo: false,
      antigua: false,
      lapaz: false,
    };
    unlockedStampsRef.current = emptyStamps;
    setUnlockedStamps(emptyStamps);
    pronunciationPointsRef.current = 0;
    setPronunciationPoints(0);
    setCerroTrailCompleted(false);
    setIsTrailMinigameActive(false);
    setBiokoSwampCompleted(false);
    setIsSwampMinigameActive(false);
    setLaPazJamCompleted(false);
    setIsJamMinigameActive(false);
    startRun(1, 0);
  }, [startRun]);

  const handleTrailWin = useCallback(
    (bonusPoints: number) => {
      setGameState((prev) => ({...prev, score: prev.score + bonusPoints}));
      setCerroTrailCompleted(true);
      awardRegionalStamp('antigua');
    },
    [awardRegionalStamp],
  );

  const handleExitTrailToAntigua = useCallback(() => {
    setIsTrailMinigameActive(false);
    gameAudio.playCrispClick();
    tryCompletePassport(
      unlockedStampsRef.current,
      pronunciationPointsRef.current,
    );
  }, [tryCompletePassport]);

  const handleSwampWin = useCallback(
    (bonusPoints: number) => {
      setGameState((prev) => ({...prev, score: prev.score + bonusPoints}));
      setBiokoSwampCompleted(true);
      awardRegionalStamp('malabo');
    },
    [awardRegionalStamp],
  );

  const handleExitSwampToMalabo = useCallback(() => {
    setIsSwampMinigameActive(false);
    gameAudio.playCrispClick();
    tryCompletePassport(
      unlockedStampsRef.current,
      pronunciationPointsRef.current,
    );
  }, [tryCompletePassport]);

  const handleJamWin = useCallback((bonusPoints: number) => {
    setGameState((prev) => ({...prev, score: prev.score + bonusPoints}));
    setLaPazJamCompleted(true);
    awardRegionalStamp('lapaz');
  }, [awardRegionalStamp]);

  const handleExitJamToLaPaz = useCallback(() => {
    setIsJamMinigameActive(false);
    gameAudio.playCrispClick();
    tryCompletePassport(
      unlockedStampsRef.current,
      pronunciationPointsRef.current,
    );
  }, [tryCompletePassport]);

  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start (?autoplay)
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  // Open Dialogue with Regional Mentor
  const openMentorDialogue = useCallback(() => {
    const rData = REGIONS[currentRegionRef.current];
    const initialStep = rData.dialogueSteps[0];
    isResponsePendingRef.current = false;
    setActiveDialogueStep(initialStep);
    setDialogueFeedback(null);
    setSpeechAccuracyFeedback(null);
    setSpeechRetryAccuracy(null);
    gameAudio.playConfirmSelect();
    speakSpanishPhrase(initialStep.npcText.spanish, rData.id);
  }, [speakSpanishPhrase]);

  // Handle Response Selection (Click, Tap, Key 1/2/3, or Speech Recognition)
  const handleSelectOption = useCallback(
    (opt: DialogueOption, fromVoice = false, customBonus?: number) => {
      if (!activeDialogueStep || isResponsePendingRef.current) return;
      isResponsePendingRef.current = true;
      setSpeechRetryAccuracy(null);

      const rData = REGIONS[currentRegionRef.current];
      const bonusVoice = fromVoice
        ? (customBonus ?? (getConfig('voiceBonusPoints') as number))
        : 0;

      if (fromVoice && bonusVoice > 0) {
        awardPronunciationPoints(bonusVoice);
        showToast(t.bonusPointsEarned(bonusVoice), 2600);
      }

      if (opt.isRespectful) {
        gameAudio.playPowerupChime();
        setGameState((prev) => ({...prev, score: prev.score + opt.scoreBonus}));
        spawnCelebrationParticles(mentorRef.current.x + 48, mentorRef.current.y);

        setDialogueFeedback({
          text: opt.npcReaction.spanish,
          insight: opt.culturalInsight,
          isCorrect: true,
        });

        speakSpanishPhrase(opt.npcReaction.spanish, rData.id);

        if (opt.triggersMinigame === 'guatemala_trail') {
          dialogueTransitionTimeoutRef.current = setTimeout(() => {
            dialogueTransitionTimeoutRef.current = null;
            closeDialogue();
            setIsTrailMinigameActive(true);
          }, 2100);
          return;
        }

        if (opt.triggersMinigame === 'malabo_swamp') {
          dialogueTransitionTimeoutRef.current = setTimeout(() => {
            dialogueTransitionTimeoutRef.current = null;
            closeDialogue();
            setIsSwampMinigameActive(true);
          }, 2100);
          return;
        }

        if (opt.triggersMinigame === 'lapaz_jam') {
          dialogueTransitionTimeoutRef.current = setTimeout(() => {
            dialogueTransitionTimeoutRef.current = null;
            closeDialogue();
            setIsJamMinigameActive(true);
          }, 2100);
          return;
        }

        dialogueTransitionTimeoutRef.current = setTimeout(() => {
          dialogueTransitionTimeoutRef.current = null;
          const nextStep = rData.dialogueSteps.find(
            (s) => s.stepId === activeDialogueStep.stepId + 1,
          );

          if (nextStep) {
            isResponsePendingRef.current = false;
            setActiveDialogueStep(nextStep);
            setDialogueFeedback(null);
            setSpeechAccuracyFeedback(null);
            setSpeechRetryAccuracy(null);
            speakSpanishPhrase(nextStep.npcText.spanish, rData.id);
          } else {
            const updatedStamps = awardRegionalStamp(rData.id, true);
            tryCompletePassport(
              updatedStamps,
              pronunciationPointsRef.current,
            );
            closeDialogue();
          }
        }, 3200);
      } else {
        // Disrespectful / Misunderstanding
        gameAudio.playErrorBuzz();
        const nextHearts = Math.max(0, heartsRef.current - 1);
        setHearts(nextHearts);
        heartsRef.current = nextHearts;

        setDialogueFeedback({
          text: opt.npcReaction.spanish,
          insight: opt.culturalInsight,
          isCorrect: false,
        });

        speakSpanishPhrase(opt.npcReaction.spanish, rData.id);
        dialogueTransitionTimeoutRef.current = setTimeout(() => {
          dialogueTransitionTimeoutRef.current = null;
          closeDialogue();
        }, 2400);

        if (nextHearts <= 0) {
          setTimeout(() => {
            setGameState((prev) => ({...prev, status: 'GAME_OVER'}));
          }, 2400);
        }
      }
    },
    [
      activeDialogueStep,
      awardPronunciationPoints,
      awardRegionalStamp,
      closeDialogue,
      showToast,
      spawnCelebrationParticles,
      speakSpanishPhrase,
      t,
      tryCompletePassport,
    ],
  );

  // Evaluate Final Transcript against Dialogue Options
  const processFinalTranscript = useCallback(
    (finalText: string) => {
      if (!activeDialogueStep || !finalText.trim()) return;
      const result = evaluateSpeechAccuracy(
        finalText,
        activeDialogueStep.options,
      );

      if (result) {
        if (!meetsMinimumSpeechAccuracy(result.accuracy)) {
          setSpeechAccuracyFeedback(null);
          setSpeechRetryAccuracy(result.accuracy);
          return;
        }
        setSpeechRetryAccuracy(null);
        setSpeechAccuracyFeedback(result);
        gameAudio.playCoinPickup();
      } else {
        setSpeechRetryAccuracy(null);
        showToast(t.noSpeechDetected, 3000);
      }
    },
    [activeDialogueStep, showToast, t],
  );

  // Initialize Speech Recognition on Mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setSpeechSupported(false);
      } else {
        try {
          const rec = new SpeechRecognition();
          rec.lang = 'es-ES';
          rec.continuous = false;
          rec.interimResults = true;
          rec.maxAlternatives = 3;

          rec.onstart = () => {
            setIsListening(true);
            setTranscribedText('');
            latestTranscriptRef.current = '';
          };

          rec.onresult = (event: any) => {
            let current = '';
            for (let i = 0; i < event.results.length; i++) {
              current += event.results[i][0].transcript;
            }
            setTranscribedText(current);
            latestTranscriptRef.current = current;
          };

          rec.onerror = (e: any) => {
            console.warn('SpeechRecognition error:', e);
            setIsListening(false);
          };

          rec.onend = () => {
            setIsListening(false);
            if (latestTranscriptRef.current) {
              processFinalTranscript(latestTranscriptRef.current);
            }
          };

          recognitionRef.current = rec;
        } catch (err) {
          console.warn('SpeechRecognition init error:', err);
          setSpeechSupported(false);
        }
      }
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
    };
  }, [processFinalTranscript]);

  // Toggle Microphone
  const toggleSpeechRecognition = useCallback(() => {
    if (!speechSupported || !recognitionRef.current) {
      setIsSimulatorOpen(true);
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
      if (latestTranscriptRef.current) {
        processFinalTranscript(latestTranscriptRef.current);
      }
    } else {
      try {
        latestTranscriptRef.current = '';
        setTranscribedText('');
        setSpeechAccuracyFeedback(null);
        setSpeechRetryAccuracy(null);
        recognitionRef.current.start();
        gameAudio.playCrispClick();
      } catch (err) {
        console.warn('Speech start error:', err);
        setIsSimulatorOpen(true);
      }
    }
  }, [isListening, speechSupported, processFinalTranscript]);

  // Submit Simulator Text
  const handleSimulatorSubmit = useCallback(() => {
    if (!simulatorInputText.trim()) return;
    setIsSimulatorOpen(false);
    processFinalTranscript(simulatorInputText);
    setSimulatorInputText('');
  }, [processFinalTranscript, simulatorInputText]);

  // Keyboard shortcut listener for (1, 2, 3, E, M, J)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current.status !== 'PLAYING') return;
      if (
        isTrailMinigameActiveRef.current ||
        isSwampMinigameActiveRef.current ||
        isJamMinigameActiveRef.current
      ) {
        return;
      }

      if (e.key === '1' && activeDialogueStep?.options[0]) {
        handleSelectOption(activeDialogueStep.options[0]);
      } else if (e.key === '2' && activeDialogueStep?.options[1]) {
        handleSelectOption(activeDialogueStep.options[1]);
      } else if (e.key === '3' && activeDialogueStep?.options[2]) {
        handleSelectOption(activeDialogueStep.options[2]);
      } else if (
        (e.key === 'e' || e.key === 'E') &&
        !activeDialogueStep
      ) {
        if (nearMentorRef.current) {
          openMentorDialogue();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        setIsAtlasOpen((prev) => !prev);
        gameAudio.playCrispClick();
      } else if (e.key === 'j' || e.key === 'J' || e.key === 'p' || e.key === 'P') {
        setIsPassportOpen((prev) => !prev);
        gameAudio.playCrispClick();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDialogueStep, handleSelectOption, openMentorDialogue]);

  // -------------------------------------------------------------
  // UPDATE LOOP (Frame-independent, Stable 2D Movement)
  // -------------------------------------------------------------
  const update = (deltaTime: number) => {
    if (gameState.status !== 'PLAYING') return;

    animTimerRef.current += deltaTime;

    const isPausedInModal =
      isGameMenuOpen ||
      isSettingsOpen ||
      isHowToPlayOpen ||
      isPassportOpen ||
      isAtlasOpen ||
      isSimulatorOpen ||
      isTrailMinigameActiveRef.current ||
      isSwampMinigameActiveRef.current ||
      isJamMinigameActiveRef.current ||
      Boolean(activeDialogueStep);

    // Update Particles
    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
      const p = particlesRef.current[i];
      p.life += deltaTime;
      if (p.life >= p.maxLife) {
        particlesRef.current.splice(i, 1);
        continue;
      }
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
      p.vy += 120 * deltaTime;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);
    }

    if (isPausedInModal) {
      playerRef.current.isMoving = false;
      return;
    }

    const input = inputRef.current.actions;
    const tState = touchRef.current;

    // Keyboard directional vector (always active every frame on every device!)
    let kbX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let kbY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (kbX !== 0 && kbY !== 0) {
      kbX *= 0.7071;
      kbY *= 0.7071;
    }

    // Analog FloatingStick vector shaped with deadzone + expo curve
    const stickVec = tState.stickActive
      ? shapeStick(
          tState.stickX,
          tState.stickY,
          getConfig('touchDeadZone') as number,
          getConfig('touchSteerExpo') as number,
        )
      : {x: 0, y: 0};

    const targetDirX = tState.stickActive ? stickVec.x : kbX;
    const targetDirY = tState.stickActive ? stickVec.y : kbY;

    const baseSpeed = getConfig('playerSpeed') as number;
    const rate =
      targetDirX === 0 && targetDirY === 0
        ? (getConfig('steerReturnRate') as number)
        : (getConfig('steerRate') as number);

    moveSmoothRef.current.vx = approach(
      moveSmoothRef.current.vx,
      targetDirX * baseSpeed,
      rate,
      deltaTime,
    );
    moveSmoothRef.current.vy = approach(
      moveSmoothRef.current.vy,
      targetDirY * baseSpeed * 0.7,
      rate,
      deltaTime,
    );

    const vx = Math.abs(moveSmoothRef.current.vx) < 2 ? 0 : moveSmoothRef.current.vx;
    const vy = Math.abs(moveSmoothRef.current.vy) < 2 ? 0 : moveSmoothRef.current.vy;

    const touchTalkTapped = (tState.taps.talk ?? 0) > 0;
    if (touchTalkTapped) {
      tState.taps.talk = 0;
    }
    const actionPressed = input.confirm || touchTalkTapped;

    const p = playerRef.current;
    p.vx = vx;
    p.vy = vy;

    if (vx > 5) p.facingRight = true;
    else if (vx < -5) p.facingRight = false;

    p.isMoving = Math.abs(vx) > 5 || Math.abs(vy) > 5;

    const currentR = REGIONS[currentRegionRef.current];
    const minX = currentR.walkMinX;
    const maxX = currentR.walkMaxX;
    const minY = currentR.walkMinY;
    const maxY = currentR.walkMaxY;

    p.x = Math.max(minX, Math.min(maxX, p.x + vx * deltaTime));
    p.y = Math.max(minY, Math.min(maxY, p.y + vy * deltaTime));

    // Interaction Check with Mentor (measured feet-center to feet-center)
    const m = mentorRef.current;
    const distToMentor = Math.hypot(
      p.x + p.width / 2 - (m.x + m.width / 2),
      p.y + p.height - (m.y + m.height),
    );
    const interactRadius = getConfig('interactionRadius') as number;
    const isNearMentor = distToMentor <= interactRadius;
    nearMentorRef.current = isNearMentor;

    if (actionPressed && isNearMentor) {
      openMentorDialogue();
    }
  };

  // -------------------------------------------------------------
  // DRAW LOOP (Stable 2D Rendering, Strictly ZERO Spinning)
  // -------------------------------------------------------------
  const draw = (ctx: CanvasRenderingContext2D) => {
    prepareCanvas(ctx, canvasWidth, canvasHeight);

    const rData = REGIONS[currentRegionRef.current];
    const bgImage = assets[rData.bgKey];

    drawBackground(ctx, bgImage, canvasWidth, canvasHeight, '#1e1b18');

    // Y-sorting by ground/feet Y so depth is natural across different sprite heights
    const m = mentorRef.current;
    const p = playerRef.current;
    const entities = [
      {type: 'mentor', y: m.y + m.height},
      {type: 'player', y: p.y + p.height},
    ].sort((a, b) => a.y - b.y);

    for (const ent of entities) {
      if (ent.type === 'mentor') {
        // In Malabo and La Paz, orient the mentor naturally toward the player's horizontal side
        const mentorFacingRight =
          rData.id === 'lapaz' || rData.id === 'malabo'
            ? p.x + p.width / 2 >= m.x + m.width / 2
            : true;
        // Draw Authentic Regional Mentor with calm stance and ZERO spinning
        drawMentor(
          ctx,
          rData.id,
          m.x,
          m.y,
          m.width,
          m.height,
          false,
          animTimerRef.current,
          assets,
          mentorFacingRight,
        );

        // Mentor Name Badge & Interaction Prompt cleanly raised above sprite head/hair/hat
        ctx.save();
        const badgeHeight = 22;
        const spriteTopY = getMentorSpriteTopY(m.y, m.height);
        const badgeY = Math.round(spriteTopY - badgeHeight - 13);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(m.x - 14, badgeY, m.width + 28, badgeHeight, 6);
        ctx.fill();
        ctx.strokeStyle = rData.themeColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rData.mentorName, m.x + m.width / 2, badgeY + badgeHeight / 2);

        if (nearMentorRef.current && !activeDialogueStep) {
          const bounce = Math.sin(Date.now() * 0.007) * 3.5;
          const bubbleHeight = 26;
          const bubbleY = badgeY - bubbleHeight - 12 + bounce;

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(m.x - 18, bubbleY, m.width + 36, bubbleHeight, 8);
          ctx.fill();
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Pointer
          ctx.beginPath();
          ctx.moveTo(m.x + m.width / 2 - 6, bubbleY + bubbleHeight);
          ctx.lineTo(m.x + m.width / 2, bubbleY + bubbleHeight + 6);
          ctx.lineTo(m.x + m.width / 2 + 6, bubbleY + bubbleHeight);
          ctx.fill();

          ctx.fillStyle = '#1e1b18';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(
            touchRef.current.usingTouch ? t.talkMobilePrompt : t.talkPrompt,
            m.x + m.width / 2,
            bubbleY + bubbleHeight / 2,
          );
        }
        ctx.restore();
      } else {
        // Draw Player Traveler with stable stance and STRICTLY ZERO spinning or nodding!
        drawTraveler(
          ctx,
          p.x,
          p.y,
          p.width,
          p.height,
          p.isMoving,
          p.facingRight,
          animTimerRef.current,
          assets,
        );
      }
    }

    // Render Confetti & Fanfare Particles
    for (const pt of particlesRef.current) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(0.5, pt.size), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // Main Loop Wiring
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;
    const loop = (time: number) => {
      if (inputRef.current) {
        const cancelPressed = inputRef.current.actions.cancel;
        if (cancelPressed && !lastCancelRef.current) {
          const currentStatus = gameStateRef.current.status;
          if (currentStatus === 'PLAYING') {
            setIsGameMenuOpen((prev) => !prev);
          } else if (currentStatus === 'START') {
            exitChat({}).catch(() => {});
          } else if (
            ['GAME_OVER', 'VICTORY', 'LEVEL_COMPLETE'].includes(currentStatus)
          ) {
            setGameState((prev) => ({...prev, status: 'START'}));
          }
        }
        lastCancelRef.current = cancelPressed;
      }

      stepperRef.current?.(time, (dt) => updateRef.current(dt));

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [exitChat]);

  // Pause overworld BGM cleanly during La Paz Plaza Jam so cajón & guitar rhythm cues are razor-clear
  const isMusicPlaying =
    !['START', 'GAME_OVER', 'VICTORY'].includes(gameState.status) &&
    !isMusicMuted &&
    !isJamMinigameActive;

  const currentRegion = REGIONS[currentRegionId];
  const regionName = uiLang === 'en' ? currentRegion.nameEn : currentRegion.name;
  const countryName = uiLang === 'en' ? currentRegion.countryEn : currentRegion.country;
  const mentorTitle =
    uiLang === 'en' ? currentRegion.mentorTitleEn : currentRegion.mentorTitle;

  return (
    <div className="fixed inset-0 overflow-hidden touch-none flex flex-col items-center justify-between bg-stone-950 text-white font-sans select-none">
      {/* Loading Assets Overlay */}
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-stone-900 text-amber-200">
          <Sparkles className="animate-spin mb-4" size={40} />
          <div className="text-2xl font-bold tracking-widest font-serif">
            {uiLang === 'en'
              ? 'Preparing Cultural Passport...'
              : 'Preparando Pasaporte Cultural...'}
          </div>
          <p className="text-sm text-stone-400 mt-2">
            {uiLang === 'en'
              ? 'Loading destinations, voices, and audio'
              : 'Cargando destinos, voces y música'}
          </p>
        </div>
      )}

      <BackgroundMusic
        url={BACKGROUND_MUSIC_URL}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
      />

      {/* TOP DEDICATED HUD BAR (Responsive & 0px Overflow on 360px Portrait) */}
      <header className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 bg-stone-900/95 border-b border-amber-800/40 z-30 shrink-0 shadow-lg">
        {/* Left: Prominent National Flag, Region Badge, Hearts & Score */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 bg-stone-800/90 px-1.5 py-0.5 rounded-lg border border-amber-600/40 shadow-sm whitespace-nowrap">
            <CountryFlag country={currentRegion.id} className="w-6 h-4 shrink-0" />
            <span className="text-[10px] sm:text-xs font-black tracking-wide text-amber-300">
              {regionName}
            </span>
            <span className="text-[10px] text-stone-400 hidden sm:inline">
              ({countryName})
            </span>
          </div>

          {/* Confidence Hearts */}
          <div
            className="flex items-center gap-0.5 bg-stone-800/80 px-1.5 py-0.5 rounded-lg border border-red-900/40 whitespace-nowrap"
            title={t.confidenceTooltip}>
            {Array.from({length: startingHearts}).map((_, i) => (
              <Heart
                key={i}
                size={12}
                className={
                  i < hearts
                    ? 'text-red-500 fill-red-500'
                    : 'text-stone-600 fill-stone-700'
                }
              />
            ))}
          </div>

          {/* Fluency Score */}
          <div className="flex items-center gap-1 bg-stone-800/80 px-1.5 py-0.5 rounded-lg border border-amber-500/30 text-amber-400 text-[10px] sm:text-xs font-bold whitespace-nowrap">
            <Trophy size={12} />
            <span>
              {gameState.score} {t.ptsSuffix}
            </span>
          </div>
          <div
            className="flex items-center gap-1 bg-stone-800/80 px-1.5 py-0.5 rounded-lg border border-emerald-500/30 text-emerald-300 text-[10px] sm:text-xs font-bold whitespace-nowrap"
            title={t.pronunciationProgress(
              pronunciationPoints,
              PRONUNCIATION_POINTS_REQUIRED,
            )}>
            <Volume2 size={12} />
            <span>
              {t.pronunciationProgress(
                pronunciationPoints,
                PRONUNCIATION_POINTS_REQUIRED,
              )}
            </span>
          </div>
        </div>

        {/* Center: Quick Objective Hint (Desktop Wide Only) */}
        <div className="hidden lg:flex items-center gap-1.5 text-xs text-amber-200/90 bg-stone-950/60 px-2.5 py-0.5 rounded-full border border-amber-700/30 min-w-0">
          <Sparkles size={12} className="text-yellow-400 shrink-0" />
          <span className="truncate max-w-xs">
            {unlockedStamps[currentRegionId]
              ? t.hintRegionalStampWon
              : t.hintTalkToMentor(currentRegion.mentorName)}
          </span>
        </div>

        {/* Right: Language Toggle, Passport, Travel Atlas & Menu */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0 shrink-0">
          <button
            onClick={() => {
              setUiLang((prev) => (prev === 'en' ? 'es' : 'en'));
              gameAudio.playCrispClick();
            }}
            className="flex items-center gap-1 bg-stone-800 hover:bg-stone-700 text-amber-300 px-1.5 py-1 rounded-lg border border-amber-500/40 text-[10px] sm:text-xs font-bold transition active:scale-95 whitespace-nowrap"
            title={
              uiLang === 'en'
                ? 'Switch UI language to Español'
                : 'Cambiar idioma de interfaz a English'
            }>
            <Globe size={12} className="text-amber-400" />
            <span>{uiLang === 'en' ? 'ES' : 'EN'}</span>
          </button>

          <button
            onClick={() => {
              setIsPassportOpen(true);
              gameAudio.playCrispClick();
            }}
            className="flex items-center gap-1 bg-amber-900/40 hover:bg-amber-800/60 text-amber-300 px-2 py-1 rounded-lg border border-amber-600/50 text-[10px] sm:text-xs font-semibold transition active:scale-95 whitespace-nowrap"
            title="Open Cultural Passport (J / P)">
            <span>📖</span>
            <span className="max-[400px]:hidden">{t.journal}</span>
          </button>

          <button
            onClick={() => {
              setIsAtlasOpen(true);
              gameAudio.playCrispClick();
            }}
            className="flex items-center gap-1 bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 px-2 py-1 rounded-lg border border-emerald-600/50 text-[10px] sm:text-xs font-semibold transition active:scale-95 whitespace-nowrap"
            title="Open Travel Atlas (M)">
            <span>🗺️</span>
            <span className="max-[400px]:hidden">{t.atlas}</span>
          </button>

          <button
            onClick={() => {
              setIsGameMenuOpen((prev) => !prev);
              gameAudio.playCrispClick();
            }}
            aria-label={t.menu}
            className="shrink-0 flex items-center justify-center min-w-[36px] h-8 px-2 bg-stone-800 hover:bg-amber-600 text-white rounded-lg border border-amber-500/40 transition active:scale-95">
            <Menu size={16} />
          </button>
        </div>
      </header>

      {/* Interactive Toast Notification */}
      {toastMessage && (
        <div className="absolute top-16 z-40 bg-stone-900/95 border-2 border-amber-500 text-amber-200 px-4 py-2 rounded-xl shadow-2xl flex items-center gap-2 text-xs md:text-sm animate-bounce max-w-md text-center">
          <Sparkles size={16} className="text-yellow-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* GAME CANVAS WRAPPER */}
      <main className="flex-1 w-full min-h-0 relative flex items-center justify-center bg-stone-950">
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          style={{
            aspectRatio: `${canvasWidth} / ${canvasHeight}`,
            width: `min(100%, calc(100vh * ${canvasWidth} / ${canvasHeight}))`,
          }}
          className="h-auto max-w-full max-h-full drop-shadow-2xl shadow-stone-900"
        />

        {/* DIALOGUE CUTSCENE WINDOW WITH ENGLISH TRANSLATIONS & WORD BANK */}
        {activeDialogueStep && (
          <div className="absolute bottom-2 left-2 right-2 md:left-6 md:right-6 z-30 bg-stone-900/95 border-2 border-amber-600/90 rounded-2xl p-3 md:p-4 shadow-2xl backdrop-blur-md flex flex-col gap-2.5 max-w-4xl mx-auto max-h-[82vh] overflow-y-auto">
            {/* NPC Header Line with Prominent National Flag & Voice Timbre Badge */}
            <div className="flex flex-wrap items-center justify-between border-b border-amber-800/40 pb-2 gap-2">
              <div className="flex items-center gap-2.5">
                {/* Character Retro Portrait Frame */}
                <CharacterPortraitBox
                  regionId={currentRegion.id}
                  assets={assets}
                />

                <CountryFlag
                  country={currentRegion.id}
                  className="w-8 h-5.5 shadow shrink-0"
                />

                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-amber-300 text-sm md:text-base">
                      {currentRegion.mentorName}
                    </span>
                    <span className="text-[11px] bg-stone-800 px-2 py-0.5 rounded text-amber-200/80 border border-stone-700">
                      {mentorTitle}
                    </span>
                  </div>
                  <span className="text-[10px] text-stone-400">
                    {countryName} •{' '}
                    <span className="text-amber-400 font-mono">
                      {currentRegion.id === 'malabo'
                        ? t.timbreOkomo
                        : currentRegion.id === 'antigua'
                          ? t.timbreXimena
                          : t.timbreMateo}
                    </span>
                  </span>
                </div>
              </div>

              {/* Dialogue audio and learning controls */}
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <button
                  onClick={() =>
                    speakSpanishPhrase(
                      activeDialogueStep.npcText.spanish,
                      currentRegion.id,
                    )
                  }
                  className="px-2.5 py-1 bg-amber-950/70 hover:bg-amber-900 border border-amber-600/50 rounded-lg text-amber-300 text-xs flex items-center gap-1.5 transition active:scale-95"
                  title="Hear pronunciation in regional voice">
                  <Volume2 size={14} className="text-amber-400" />
                  <span>{t.hearPronunciation}</span>
                </button>
                <button
                  onClick={() => setShowVocabNotes((prev) => !prev)}
                  className="px-2 py-1 bg-stone-800 hover:bg-stone-700 border border-amber-500/40 rounded-lg text-amber-300 text-xs flex items-center gap-1 transition"
                  title="Toggle Word Bank">
                  <span>📚</span>
                  <span className="hidden sm:inline">{t.vocabBankTitle}</span>
                </button>
                <button
                  onClick={() => setShowChoiceTranslations((prev) => !prev)}
                  className="px-2 py-1 bg-stone-800 hover:bg-stone-700 border border-stone-600 rounded-lg text-stone-300 text-xs flex items-center gap-1.5 transition"
                  title={showChoiceTranslations ? t.hideChoiceTranslations : t.showChoiceTranslations}>
                  <Info size={14} />
                  <span>
                    {showChoiceTranslations
                      ? t.hideChoiceTranslations
                      : t.showChoiceTranslations}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !isGuideVoiceMuted;
                    setIsGuideVoiceMuted(nextMuted);
                    if (
                      nextMuted &&
                      typeof window !== 'undefined' &&
                      'speechSynthesis' in window
                    ) {
                      window.speechSynthesis.cancel();
                    }
                  }}
                  className="px-2 py-1 bg-stone-800 hover:bg-stone-700 border border-stone-600 rounded-lg text-stone-300 text-xs flex items-center gap-1 transition"
                  aria-label={isGuideVoiceMuted ? t.unmuteGuideVoice : t.muteGuideVoice}
                  title={isGuideVoiceMuted ? t.unmuteGuideVoice : t.muteGuideVoice}>
                  {isGuideVoiceMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span className="hidden sm:inline">
                    {isGuideVoiceMuted ? t.unmuteGuideVoice : t.muteGuideVoice}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={closeDialogue}
                  className="p-1.5 bg-stone-800 hover:bg-red-900/70 border border-stone-600 rounded-lg text-stone-300 hover:text-white transition"
                  aria-label={t.closeDialogue}
                  title={t.closeDialogue}>
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* NPC Spoken Line (Spanish prominent + Elegant English translation underneath) */}
            <div className="bg-stone-950/80 p-3 rounded-xl border border-amber-900/50 shadow-inner">
              <p className="text-base md:text-lg text-amber-100 font-serif leading-snug">
                "{activeDialogueStep.npcText.spanish}"
              </p>
              <p className="text-xs md:text-sm text-amber-200/80 mt-1.5 italic font-sans border-t border-stone-800/60 pt-1">
                ({activeDialogueStep.npcText.english})
              </p>
            </div>

            {/* Word Bank & Vocab Notes Panel (Key Spanish words defined in English) */}
            {showVocabNotes && activeDialogueStep.vocabNotes && (
              <div className="bg-stone-900/90 border border-amber-700/40 rounded-xl p-2.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[11px] text-amber-400 font-bold uppercase tracking-wider">
                  <span className="flex items-center gap-1">
                    <span>💡</span>
                    <span>{t.vocabBankTitle}</span>
                  </span>
                  <span className="text-[10px] text-stone-400 lowercase font-normal">
                    {t.vocabBankSubtitle}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {activeDialogueStep.vocabNotes.map((vocab, vIdx) => (
                    <div
                      key={vIdx}
                      className="bg-stone-950/70 px-2 py-1 rounded border border-stone-800 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          speakSpanishPhrase(vocab.term, currentRegion.id, true)
                        }
                        className="font-semibold text-amber-200 font-serif inline-flex items-center gap-1 hover:text-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                        aria-label={`${t.listenTermButton}: ${vocab.term}`}
                        title={t.listenTermButton}>
                        <span>{vocab.term}</span>
                        <Volume2 size={12} className="shrink-0" />
                      </button>
                      <span className="text-[11px] text-stone-300 italic text-right">
                        = {vocab.definition}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Speech Accuracy Recognition Result Celebratory Card */}
            {speechAccuracyFeedback && (
              <div className="p-3 rounded-xl bg-gradient-to-r from-amber-950/90 via-stone-900 to-emerald-950/90 border-2 border-amber-400 shadow-xl flex flex-col gap-2 text-xs md:text-sm animate-fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🎉</span>
                    <span className="font-bold text-amber-300 text-sm md:text-base">
                      {t.speechResultTitle}
                    </span>
                  </div>
                  <span className="bg-amber-400 text-stone-950 font-black px-2.5 py-0.5 rounded-full text-xs">
                    {t.bonusPointsEarned(speechAccuracyFeedback.bonusPoints)}
                  </span>
                </div>

                <div className="text-stone-300 text-xs">
                  <strong>
                    {t.selectedChoiceNum(
                      speechAccuracyFeedback.matchedOptionIndex + 1,
                    )}
                    :
                  </strong>{' '}
                  <span className="text-amber-100 font-serif">
                    "{speechAccuracyFeedback.matchedOption.spanish}"
                  </span>
                  {showChoiceTranslations && (
                    <div className="text-stone-400 italic mt-0.5">
                      ({speechAccuracyFeedback.matchedOption.english})
                    </div>
                  )}
                </div>

                {/* Spoken Transcription Preview with highlighted matched words */}
                <div className="bg-stone-950/90 p-2 rounded-lg border border-stone-800 flex flex-col gap-1">
                  <div className="text-[11px] text-stone-400">
                    What we heard:{' '}
                    <span className="text-stone-200">
                      "{speechAccuracyFeedback.rawTranscript}"
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="text-xs text-amber-300 font-bold shrink-0">
                      {t.accuracyLabel}:{' '}
                      {Math.round(speechAccuracyFeedback.accuracy * 100)}%
                    </div>
                    {/* Accuracy Progress Bar */}
                    <div className="flex-1 h-2.5 bg-stone-800 rounded-full overflow-hidden border border-stone-700">
                      <div
                        className="h-full bg-gradient-to-r from-yellow-500 to-emerald-400 transition-all duration-500"
                        style={{
                          width: `${Math.round(
                            speechAccuracyFeedback.accuracy * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    const result = speechAccuracyFeedback;
                    setSpeechAccuracyFeedback(null);
                    handleSelectOption(
                      result.matchedOption,
                      true,
                      result.bonusPoints,
                    );
                  }}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold py-2 rounded-xl text-xs md:text-sm flex items-center justify-center gap-2 transition active:scale-95 shadow-md">
                  <Sparkles size={16} />
                  <span>{t.continueAfterVoice}</span>
                </button>
              </div>
            )}

            {speechRetryAccuracy !== null && !speechAccuracyFeedback && (
              <div
                role="status"
                className="p-3 rounded-xl bg-amber-950/80 border border-amber-500 text-amber-100 text-xs md:text-sm">
                {t.speechAccuracyRetry(
                  Math.round(speechRetryAccuracy * 100),
                  Math.round(MINIMUM_SPEECH_ACCURACY * 100),
                )}
              </div>
            )}

            {/* Active Speech Recognition Listening Banner */}
            {isListening && (
              <div className="bg-stone-950 border-2 border-red-500 p-3 rounded-xl flex flex-col gap-2 animate-pulse">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-red-400 font-bold text-xs md:text-sm">
                    <span className="w-3 h-3 rounded-full bg-red-500 animate-ping shrink-0" />
                    <span>{t.listeningVoice}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="w-1 h-4 bg-red-400 animate-bounce" />
                    <span className="w-1 h-6 bg-amber-400 animate-bounce delay-75" />
                    <span className="w-1 h-3 bg-emerald-400 animate-bounce delay-150" />
                    <span className="w-1 h-5 bg-cyan-400 animate-bounce delay-200" />
                  </div>
                </div>
                <div className="text-stone-300 text-xs">
                  {transcribedText ? (
                    <span className="text-cyan-300 font-medium">
                      "{transcribedText}"
                    </span>
                  ) : (
                    <span className="text-stone-400 italic">
                      {t.listeningStatus}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={toggleSpeechRecognition}
                    className="flex-1 bg-red-600 hover:bg-red-500 text-white font-bold py-1.5 rounded-lg text-xs transition">
                    {t.stopAndEvaluateBtn}
                  </button>
                  <button
                    onClick={() => {
                      latestTranscriptRef.current = '';
                      if (recognitionRef.current) {
                        try {
                          recognitionRef.current.abort();
                        } catch {}
                      }
                      setIsListening(false);
                      setTranscribedText('');
                    }}
                    className="px-3 bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs rounded-lg transition">
                    {t.cancelVoiceBtn}
                  </button>
                </div>
              </div>
            )}

            {/* Feedback reaction toast (after respectful / misunderstanding choice) */}
            {dialogueFeedback ? (
              <div
                className={`p-3 rounded-xl border ${
                  dialogueFeedback.isCorrect
                    ? 'bg-emerald-950/80 border-emerald-500 text-emerald-200'
                    : 'bg-red-950/80 border-red-500 text-red-200'
                } flex flex-col gap-1 text-xs md:text-sm animate-fade-in`}>
                <div className="flex items-center gap-2 font-bold">
                  <span>{dialogueFeedback.isCorrect ? '✨' : '⚠️'}</span>
                  <span>"{dialogueFeedback.text}"</span>
                </div>
                <p className="text-[11px] text-stone-300 italic">
                  💡 {dialogueFeedback.insight}
                </p>
              </div>
            ) : (
              /* Player Response Options with optional English translations */
              !speechAccuracyFeedback && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs text-stone-400">
                    <span>{t.chooseResponseOrMic}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setIsSimulatorOpen(true)}
                        className="px-2.5 py-1 rounded-full text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-600 transition"
                        title="Practice Spanish typing and pronunciation simulator">
                        {t.typeSimulatorBtn}
                      </button>
                      <button
                        onClick={toggleSpeechRecognition}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition ${
                          isListening
                            ? 'bg-red-600 text-white animate-pulse'
                            : 'bg-amber-600/30 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-500/50'
                        }`}>
                        <span>🎙️</span>
                        <span>
                          {isListening
                            ? t.listeningVoice
                            : t.speakInSpanishBonus}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {activeDialogueStep.options.map((opt, idx) => (
                      <button
                        key={opt.id}
                        onClick={() => handleSelectOption(opt, false)}
                        className="group flex flex-col text-left p-2.5 rounded-xl bg-stone-800/80 hover:bg-amber-950/60 border border-stone-700 hover:border-amber-500 transition-all text-xs md:text-sm text-stone-200 active:scale-[0.99]">
                        <div className="flex items-start gap-2">
                          <span className="font-mono text-amber-400 font-bold shrink-0 bg-stone-900 px-1.5 py-0.5 rounded text-[11px]">
                            [{idx + 1}]
                          </span>
                          {/* Authentic Spanish Line */}
                          <span className="font-medium group-hover:text-amber-200">
                            {opt.spanish}
                          </span>
                        </div>
                        {/* Always-available English Translation in parentheses */}
                        {showChoiceTranslations && (
                          <span className="text-[11px] text-amber-200/70 mt-1 pl-6 italic">
                            ({opt.english})
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* PRONUNCIATION PRACTICE & SIMULATOR MODAL */}
        {isSimulatorOpen && (
          <div className="absolute inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
            <div className="bg-stone-900 border-2 border-amber-500 rounded-2xl p-6 max-w-md w-full shadow-2xl flex flex-col gap-4 text-stone-200">
              <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🎙️</span>
                  <h3 className="text-lg font-bold text-amber-400">
                    {t.simulatorTitle}
                  </h3>
                </div>
                <button
                  onClick={() => setIsSimulatorOpen(false)}
                  className="p-1 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-white">
                  <X size={18} />
                </button>
              </div>

              <p className="text-xs text-stone-300 leading-relaxed">
                {t.simulatorDesc}
              </p>

              {/* Quick Choice Fillers */}
              {activeDialogueStep && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] text-stone-400">
                    Quickly paste a response option to practice:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeDialogueStep.options.map((opt, idx) => (
                      <button
                        key={opt.id}
                        onClick={() => setSimulatorInputText(opt.spanish)}
                        className="text-[11px] bg-stone-800 hover:bg-amber-900 px-2.5 py-1 rounded-lg border border-stone-700 text-amber-300 transition">
                        Option [{idx + 1}]
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <textarea
                value={simulatorInputText}
                onChange={(e) => setSimulatorInputText(e.target.value)}
                placeholder={t.simulatorInputPlaceholder}
                rows={3}
                className="w-full bg-stone-950 border border-amber-700/60 rounded-xl p-3 text-xs md:text-sm text-amber-100 placeholder-stone-500 focus:outline-none focus:border-amber-400"
              />

              <div className="flex gap-2">
                <button
                  onClick={handleSimulatorSubmit}
                  disabled={!simulatorInputText.trim()}
                  className="flex-1 bg-amber-500 hover:bg-amber-400 disabled:bg-stone-700 disabled:text-stone-500 text-stone-950 font-bold py-2.5 rounded-xl transition text-xs md:text-sm shadow-md">
                  {t.testPronunciationBtn}
                </button>
                <button
                  onClick={() => setIsSimulatorOpen(false)}
                  className="px-4 bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs rounded-xl transition">
                  {t.cancelVoiceBtn}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 60-SECOND HORSEBACK TRAIL RUN MINIGAME (Cerro de la Cruz, Antigua) */}
        {isTrailMinigameActive && gameState.status === 'PLAYING' && (
          <HorsebackTrailRun
            assets={assets}
            uiLang={uiLang}
            showTouchControls={showTouchControls}
            touchRef={touchRef}
            assistOn={assistOn}
            isPaused={
              isGameMenuOpen ||
              isSettingsOpen ||
              isHowToPlayOpen ||
              isPassportOpen ||
              isAtlasOpen
            }
            onWin={handleTrailWin}
            onExitToAntigua={handleExitTrailToAntigua}
          />
        )}

        {/* BIOKO SWAMP CROSSING MINIGAME (Cascadas de Iladyi, Malabo) */}
        {isSwampMinigameActive && gameState.status === 'PLAYING' && (
          <BiokoSwampCrossing
            assets={assets}
            uiLang={uiLang}
            showTouchControls={showTouchControls}
            assistOn={assistOn}
            isPaused={
              isGameMenuOpen ||
              isSettingsOpen ||
              isHowToPlayOpen ||
              isPassportOpen ||
              isAtlasOpen
            }
            onWin={handleSwampWin}
            onExitToMalabo={handleExitSwampToMalabo}
          />
        )}

        {/* LA PAZ PLAZA RHYTHM JAM MINIGAME (Peña de Calle Jaén, La Paz) */}
        {isJamMinigameActive && gameState.status === 'PLAYING' && (
          <LaPazPlazaJam
            assets={assets}
            uiLang={uiLang}
            showTouchControls={showTouchControls}
            touchRef={touchRef}
            assistOn={assistOn}
            isPaused={
              isGameMenuOpen ||
              isSettingsOpen ||
              isHowToPlayOpen ||
              isPassportOpen ||
              isAtlasOpen
            }
            onWin={handleJamWin}
            onExitToLaPaz={handleExitJamToLaPaz}
          />
        )}

      </main>

      {/* OVERWORLD ADAPTIVE TOUCH CONTROLS (FloatingStick + Context Talk TapButton, gated on useTouchMode) */}
      {showTouchControls &&
        gameState.status === 'PLAYING' &&
        !activeDialogueStep &&
        !isTrailMinigameActive &&
        !isSwampMinigameActive &&
        !isJamMinigameActive &&
        !isGameMenuOpen && (
          <div className="absolute inset-0 z-20 pointer-events-none">
            <FloatingStick
              touch={touchRef}
              radius={getConfig('stickRadiusPx') as number}
              axis="xy"
              className="left-8 w-[calc(50%-40px)] max-w-[220px] h-[45%] max-h-[200px] min-h-[120px]"
              style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}
            />
            <div
              className="absolute right-8 flex flex-wrap justify-end items-end gap-3 max-w-[calc(50%-40px)]"
              style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}>
              <TapButton
                touch={touchRef}
                name="talk"
                className="w-16 h-16 min-w-[48px] min-h-[48px] rounded-full border-2 border-amber-200 bg-amber-600/80 text-white font-black text-xs shadow-xl flex flex-col items-center justify-center shrink-0">
                <span className="text-base leading-none">💬</span>
                <span>{t.talkButtonMobile}</span>
              </TapButton>
            </div>
          </div>
        )}

      {/* TRAVEL ATLAS MODAL (Region Travel Hub with Prominent National Flags) */}
      {isAtlasOpen && (
        <MenuOverlay tone="neutral" zIndex={45}>
          <div className="w-full max-w-lg bg-stone-900 border-2 border-amber-500 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-stone-200">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl">🗺️</span>
                <div>
                  <h2 className="text-xl font-bold text-amber-400">
                    {t.atlasTitle}
                  </h2>
                  <p className="text-xs text-stone-400">{t.atlasSubtitle}</p>
                </div>
              </div>
              <button
                onClick={() => setIsAtlasOpen(false)}
                className="p-1 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {regionKeys.map((rKey) => {
                const reg = REGIONS[rKey];
                const isCurrent = currentRegionId === rKey;
                const isCompleted = unlockedStamps[rKey];
                const rName = uiLang === 'en' ? reg.nameEn : reg.name;
                const rCountry = uiLang === 'en' ? reg.countryEn : reg.country;
                const rTitle =
                  uiLang === 'en' ? reg.mentorTitleEn : reg.mentorTitle;

                return (
                  <div
                    key={rKey}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition ${
                      isCurrent
                        ? 'bg-amber-950/60 border-amber-500 shadow-md'
                        : 'bg-stone-800/80 border-stone-700 hover:border-amber-600/60'
                    }`}>
                    <div className="flex items-center gap-3">
                      <CountryFlag country={rKey} className="w-10 h-7" />

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-amber-200">
                            {rName}
                          </span>
                          <span className="text-xs text-stone-400">
                            ({rCountry})
                          </span>
                          {isCompleted && (
                            <span className="text-emerald-400 text-xs font-semibold">
                              {t.stampEarnedBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-300">
                          {t.mentorBadge}: {reg.mentorName} • {rTitle}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => switchRegion(rKey)}
                      disabled={isCurrent}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        isCurrent
                          ? 'bg-stone-700 text-stone-400 cursor-default'
                          : 'bg-amber-600 hover:bg-amber-500 text-white active:scale-95'
                      }`}>
                      {isCurrent ? t.currentLocationBadge : t.travelHereButton}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* TRAVELER'S PASSPORT JOURNAL MODAL WITH NATIONAL FLAGS */}
      {isPassportOpen && (
        <MenuOverlay tone="neutral" zIndex={45}>
          <div className="w-full max-w-lg bg-stone-900 border-2 border-amber-600 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-stone-200">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src="assets/images/item_travel_passport.png"
                  alt="Pasaporte Cultural"
                  className="w-10 h-10 object-contain rounded"
                />
                <div>
                  <h2 className="text-xl font-bold text-amber-400">
                    {t.passportTitle}
                  </h2>
                  <p className="text-xs text-stone-400">{t.passportSubtitle}</p>
                </div>
              </div>
              <button
                onClick={() => setIsPassportOpen(false)}
                className="p-1 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="bg-stone-950/70 border border-emerald-800/50 rounded-xl p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-200">
                  {t.pronunciationProgress(
                    pronunciationPoints,
                    PRONUNCIATION_POINTS_REQUIRED,
                  )}
                </span>
                <span className="text-stone-400">
                  {hasAllRegionalStamps(unlockedStamps) ? '3/3' : `${Object.values(unlockedStamps).filter(Boolean).length}/3`}
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-stone-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      (pronunciationPoints / PRONUNCIATION_POINTS_REQUIRED) * 100,
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {regionKeys.map((rKey) => {
                const reg = REGIONS[rKey];
                const hasStamp = unlockedStamps[rKey];
                const rName = uiLang === 'en' ? reg.nameEn : reg.name;
                const rItem = uiLang === 'en' ? reg.itemNameEn : reg.itemName;

                return (
                  <div
                    key={rKey}
                    className={`p-3 rounded-xl border flex flex-col items-center text-center gap-2 ${
                      hasStamp
                        ? 'bg-amber-950/40 border-amber-500'
                        : 'bg-stone-950/60 border-stone-800 opacity-60'
                    }`}>
                    <CountryFlag country={rKey} className="w-7 h-4.5" />

                    <div className="w-14 h-14 rounded-full border-2 border-dashed flex items-center justify-center p-1">
                      {hasStamp ? (
                        <img
                          src={
                            rKey === 'malabo'
                              ? 'assets/images/item_cacao_basket.png'
                              : rKey === 'antigua'
                                ? 'assets/images/item_woven_textile.png'
                                : 'assets/images/item_charango_instrument.png'
                          }
                          alt={rItem}
                          className="w-12 h-12 object-contain"
                        />
                      ) : (
                        <span className="text-stone-600 text-xs">
                          {t.noStampBadge}
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-xs text-amber-300">
                      {rName}
                    </span>
                    <span className="text-[10px] text-stone-400 leading-tight">
                      {hasStamp ? rItem : t.completeDialogueLabel}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Regional Adventure Milestones */}
            <div className="flex flex-col gap-2">
              <div
                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  biokoSwampCompleted
                    ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200 font-bold'
                    : 'bg-stone-950/70 border-stone-800 text-stone-400'
                }`}>
                <span>
                  {biokoSwampCompleted
                    ? t.swampMilestoneBadge
                    : t.swampMilestonePending}
                </span>
                {biokoSwampCompleted && (
                  <span className="text-amber-300 font-black shrink-0">
                    ✓ 3/3
                  </span>
                )}
              </div>

              <div
                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  cerroTrailCompleted
                    ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200 font-bold'
                    : 'bg-stone-950/70 border-stone-800 text-stone-400'
                }`}>
                <span>
                  {cerroTrailCompleted
                    ? t.trailMilestoneBadge
                    : t.trailMilestonePending}
                </span>
                {cerroTrailCompleted && (
                  <span className="text-amber-300 font-black shrink-0">
                    ✓ 60s
                  </span>
                )}
              </div>

              <div
                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  laPazJamCompleted
                    ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200 font-bold'
                    : 'bg-stone-950/70 border-stone-800 text-stone-400'
                }`}>
                <span>
                  {laPazJamCompleted
                    ? t.jamMilestoneBadge
                    : t.jamMilestonePending}
                </span>
                {laPazJamCompleted && (
                  <span className="text-amber-300 font-black shrink-0">
                    ✓ 5/5
                  </span>
                )}
              </div>
            </div>

            <div className="bg-stone-950 p-3 rounded-xl border border-stone-800 text-xs text-stone-300 flex justify-between items-center">
              <span>{t.totalFluencyLabel}</span>
              <span className="font-bold text-amber-400 text-sm">
                {gameState.score} {t.ptsSuffix}
              </span>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* HOW TO PLAY MODAL */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={50}>
          <div className="w-full max-w-md bg-stone-900 border-2 border-amber-500 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-stone-200">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <h3 className="text-xl font-bold text-amber-400">
                {t.howToPlayTitle}
              </h3>
              <button
                onClick={() => setIsHowToPlayOpen(false)}
                className="p-1 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3 text-xs md:text-sm text-stone-300 leading-relaxed">
              <p>
                <strong>🚶 {t.howToPlayMovement.split(':')[0]}:</strong>{' '}
                {t.howToPlayMovement.split(':')[1]}
              </p>
              <p>
                <strong>💬 {t.howToPlayDialogue.split(':')[0]}:</strong>{' '}
                {t.howToPlayDialogue.split(':')[1]}
              </p>
              <p>
                <strong>🎙️ {t.howToPlayVoice.split(':')[0]}:</strong>{' '}
                {t.howToPlayVoice.split(':')[1]}
              </p>
              <p>
                <strong>❤️ {t.howToPlayHearts.split(':')[0]}:</strong>{' '}
                {t.howToPlayHearts.split(':')[1]}
              </p>
            </div>

            <button
              onClick={() => setIsHowToPlayOpen(false)}
              className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-2.5 rounded-xl transition">
              {t.understoodButton}
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* DEDICATED SETTINGS MODAL */}
      {isSettingsOpen && (
        <MenuOverlay tone="neutral" zIndex={48}>
          <div className="w-full max-w-md bg-stone-900 border-2 border-amber-500 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 text-stone-200">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <div className="flex items-center gap-2">
                <Settings size={20} className="text-amber-400" />
                <h3 className="text-xl font-bold text-amber-400">
                  {t.settings}
                </h3>
              </div>
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="p-1 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <div className="bg-stone-950 p-3 rounded-xl border border-stone-800 flex items-center justify-between">
              <div>
                <div className="font-bold text-sm text-stone-200">
                  {t.language}
                </div>
                <div className="text-xs text-stone-400">
                  {uiLang === 'en'
                    ? 'English (default)'
                    : 'Español (interfaz)'}
                </div>
              </div>
              <button
                onClick={() => {
                  setUiLang((prev) => (prev === 'en' ? 'es' : 'en'));
                  gameAudio.playCrispClick();
                }}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-xs transition">
                {uiLang === 'en' ? 'Cambiar a Español' : 'Switch to English'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  setIsMusicMuted((prev) => !prev);
                  gameAudio.playCrispClick();
                }}
                className="flex items-center justify-center gap-2 bg-stone-800 hover:bg-stone-700 border border-stone-700 py-2.5 rounded-xl text-xs md:text-sm font-semibold transition">
                {isMusicMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                <span>{t.musicToggle(isMusicMuted)}</span>
              </button>

              <button
                onClick={() => {
                  const newMuted = gameAudio.toggleMute();
                  setIsSfxMuted(newMuted);
                }}
                className="flex items-center justify-center gap-2 bg-stone-800 hover:bg-stone-700 border border-stone-700 py-2.5 rounded-xl text-xs md:text-sm font-semibold transition">
                {isSfxMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                <span>{t.sfxToggle(isSfxMuted)}</span>
              </button>
            </div>

            <p className="text-[11px] text-amber-200/70 italic bg-amber-950/30 p-2.5 rounded-lg border border-amber-900/30">
              💡 {uiLang === 'en'
                ? 'Note: Spoken NPC dialogue and player response choices always remain in authentic regional Spanish accompanied by English translations.'
                : 'Nota: El diálogo oral de los mentores y las opciones de respuesta se mantienen siempre en español auténtico con traducciones.'}
            </p>

            <button
              onClick={() => setIsSettingsOpen(false)}
              className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-2 rounded-xl transition">
              {t.understoodButton}
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* GAME MENU OVERLAY (Short-Landscape Safe Pause Menu: Resume full-width + 2-col secondary grid) */}
      {isGameMenuOpen && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-stone-900 border-2 border-amber-600/80 rounded-2xl p-5 [@media(max-height:450px)]:p-3 shadow-2xl gap-3 [@media(max-height:450px)]:gap-1.5">
            <h2 className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-amber-400 tracking-wider font-serif leading-tight">
              {t.gameMenuTitle}
            </h2>

            <button
              onClick={() => setIsGameMenuOpen(false)}
              autoFocus
              className="w-full min-h-[48px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-black py-2.5 rounded-xl transition flex items-center justify-center gap-2 shadow-md">
              <Play size={18} />
              {t.continueJourney}
            </button>

            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                onClick={() => {
                  setIsMusicMuted((prev) => !prev);
                  gameAudio.playCrispClick();
                }}
                className="min-h-[48px] flex items-center justify-center gap-1.5 bg-stone-800 hover:bg-stone-700 border border-stone-700 text-white py-2 px-2 rounded-xl text-xs font-semibold transition">
                {isMusicMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>{t.musicToggle(isMusicMuted)}</span>
              </button>

              <button
                onClick={() => {
                  const newMuted = gameAudio.toggleMute();
                  setIsSfxMuted(newMuted);
                }}
                className="min-h-[48px] flex items-center justify-center gap-1.5 bg-stone-800 hover:bg-stone-700 border border-stone-700 text-white py-2 px-2 rounded-xl text-xs font-semibold transition">
                {isSfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>{t.sfxToggle(isSfxMuted)}</span>
              </button>

              <button
                onClick={() => {
                  setAssistOn((prev) => !prev);
                  gameAudio.playCrispClick();
                }}
                className="min-h-[48px] flex items-center justify-center gap-1.5 bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-200 py-2 px-2 rounded-xl text-xs font-semibold transition">
                <Sparkles size={14} />
                <span>{t.assistToggle(assistOn)}</span>
              </button>

              <button
                onClick={() => {
                  setUiLang((prev) => (prev === 'en' ? 'es' : 'en'));
                  gameAudio.playCrispClick();
                }}
                className="min-h-[48px] flex items-center justify-center gap-1.5 bg-stone-800 hover:bg-stone-700 border border-amber-500/40 text-amber-300 py-2 px-2 rounded-xl text-xs font-semibold transition">
                <Globe size={14} />
                <span>{uiLang === 'en' ? 'UI: EN → ES' : 'UI: ES → EN'}</span>
              </button>

              <button
                onClick={() => {
                  setIsGameMenuOpen(false);
                  startRun(gameStateRef.current.level, levelStartScoreRef.current);
                }}
                className="min-h-[48px] bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-100 py-2 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5">
                <RotateCw size={14} />
                <span>{t.restartRegion}</span>
              </button>

              <button
                onClick={() => setIsHowToPlayOpen(true)}
                className="min-h-[48px] bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-100 py-2 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5">
                <HelpCircle size={14} />
                <span>{t.guideButton}</span>
              </button>

              <button
                onClick={() => setIsSettingsOpen(true)}
                className="min-h-[48px] bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-100 py-2 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5">
                <Settings size={14} />
                <span>{t.settings}</span>
              </button>

              <button
                onClick={() => {
                  setIsGameMenuOpen(false);
                  setIsTrailMinigameActive(false);
                  setIsSwampMinigameActive(false);
                  setIsJamMinigameActive(false);
                  setGameState((prev) => ({...prev, status: 'START'}));
                }}
                className="min-h-[48px] bg-red-950/70 hover:bg-red-900 border border-red-700/60 text-red-100 py-2 px-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5">
                <ArrowLeft size={14} />
                <span>{t.quitToTitle}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* START TITLE SCREEN OVERLAY (Short-Landscape Compact Safe, Primary CTA Above Info) */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <MenuOverlay>
          <div className="bg-stone-900/95 max-h-[calc(100dvh-16px)] overflow-y-auto p-5 [@media(max-height:450px)]:p-3 rounded-2xl shadow-2xl flex flex-col items-center w-full max-w-md border-2 border-amber-500/80 gap-3 [@media(max-height:450px)]:gap-1.5 text-center">
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 bg-stone-950/60 px-2.5 py-1 rounded-lg border border-stone-800">
                <CountryFlag country="malabo" className="w-6 h-4" />
                <CountryFlag country="antigua" className="w-6 h-4" />
                <CountryFlag country="lapaz" className="w-6 h-4" />
              </div>
              <button
                onClick={() => {
                  setUiLang((prev) => (prev === 'en' ? 'es' : 'en'));
                  gameAudio.playCrispClick();
                }}
                className="flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 text-amber-300 px-3 py-1 rounded-full border border-amber-500/40 text-xs font-bold transition">
                <Globe size={13} />
                <span>{uiLang === 'en' ? 'ES | Español' : 'EN | English'}</span>
              </button>
            </div>

            <div className="w-14 h-14 rounded-2xl bg-amber-950/60 border border-amber-500/60 flex items-center justify-center shadow-inner [@media(max-height:450px)]:hidden">
              <img
                src="assets/images/item_travel_passport.png"
                alt="Senda Viva"
                className="w-10 h-10 object-contain"
              />
            </div>

            <div>
              <h1 className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-black text-amber-400 tracking-wider font-serif leading-tight">
                {t.gameTitle}
              </h1>
              <p className="text-xs sm:text-sm text-stone-300 mt-1 font-medium line-clamp-2">
                {t.gameSubtitle}
              </p>
            </div>

            <button
              onClick={initGame}
              autoFocus
              data-testid="start-button"
              className="w-full min-h-[48px] bg-amber-500 text-stone-950 px-6 py-3 rounded-full font-black text-base sm:text-lg hover:bg-amber-400 transition-all flex items-center justify-center gap-2 shadow-lg active:scale-95">
              <Play size={22} />
              {t.startJourney}
            </button>

            <div className="bg-stone-950/70 p-2.5 rounded-xl border border-stone-800 text-xs text-stone-300 text-left space-y-1 w-full [@media(max-height:450px)]:hidden">
              <p>{t.introBullet1}</p>
              <p>{t.introBullet2}</p>
              <p>{t.introBullet3}</p>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* PAUSED OVERLAY */}
      {gameState.status === 'PAUSED' && (
        <Overlay
          title={t.pausedTitle}
          description={t.pausedDesc}
          actionLabel={t.resumeButton}
          onAction={() =>
            setGameState((prev) => ({...prev, status: 'PLAYING'}))
          }
          icon={<Play size={24} />}
          tone="neutral"
        />
      )}

      {/* GAME OVER OVERLAY */}
      {gameState.status === 'GAME_OVER' && (
        <Overlay
          title={t.gameOverTitle}
          description={t.gameOverDesc(gameState.score)}
          actionLabel={t.tryAgainButton}
          onAction={initGame}
          icon={<RotateCw size={24} />}
          tone="danger"
        />
      )}

      {/* VICTORY OVERLAY */}
      {gameState.status === 'VICTORY' && (
        <Overlay
          title={t.victoryTitle}
          description={t.victoryDesc(
            gameState.score,
            pronunciationPoints,
            PRONUNCIATION_POINTS_REQUIRED,
          )}
          actionLabel={t.playAgainButton}
          onAction={resetGame}
          icon={<RotateCw size={24} />}
          tone="victory"
        />
      )}
    </div>
  );
}
