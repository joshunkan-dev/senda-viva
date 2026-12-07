// tslint:disable
/* eslint-disable */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Activity, ArrowLeft, RotateCw, Sparkles, Trophy} from 'lucide-react';
import {getConfig} from './constants';
import {
  drawAsset,
  drawBackground,
  gameAudio,
  prepareCanvas,
} from './utils/helper';
import {TapButton, TouchState} from './TouchControls';
import {TRANSLATIONS, UiLanguage} from './translations';

interface LaPazPlazaJamProps {
  assets: Record<string, HTMLImageElement | null>;
  uiLang: UiLanguage;
  showTouchControls: boolean;
  touchRef: React.MutableRefObject<TouchState>;
  assistOn: boolean;
  isPaused: boolean;
  onWin: (bonusPoints: number) => void;
  onExitToLaPaz: () => void;
}

interface BeatNote {
  beat: number; // 0..3.5 inside a 4-beat measure
  cajonType: 'bass' | 'slap';
  chordIndex: number;
}

interface JamRound {
  id: number;
  titleEn: string;
  titleEs: string;
  bpm: number;
  notes: BeatNote[];
  mateoCelebrate: string;
}

type NoteResult = 'pending' | 'perfect' | 'good' | 'miss';
type JamPhase =
  | 'COUNT_IN'
  | 'CALL'
  | 'RESPONSE'
  | 'CELEBRATE'
  | 'FINALE_PLAY'
  | 'ENCORE_HOLD'
  | 'WIN'
  | 'FAIL';

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

interface FloatingToken {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  color: string;
  life: number;
  maxLife: number;
}

const JAM_ROUNDS: JamRound[] = [
  {
    id: 1,
    titleEn: 'Warm-Up Pulse',
    titleEs: 'Pulso de la Plaza',
    bpm: 92,
    notes: [
      {beat: 0.0, cajonType: 'bass', chordIndex: 0}, // Am
      {beat: 1.0, cajonType: 'slap', chordIndex: 0}, // Am
      {beat: 2.0, cajonType: 'bass', chordIndex: 2}, // G
    ],
    mateoCelebrate: '¡Qué ritmo!',
  },
  {
    id: 2,
    titleEn: 'Plaza Clap',
    titleEs: 'Palmas de Calle Jaén',
    bpm: 98,
    notes: [
      {beat: 0.0, cajonType: 'bass', chordIndex: 0}, // Am
      {beat: 1.0, cajonType: 'slap', chordIndex: 1}, // C
      {beat: 2.0, cajonType: 'bass', chordIndex: 2}, // G
      {beat: 3.0, cajonType: 'slap', chordIndex: 5}, // Am high
    ],
    mateoCelebrate: '¡Eso es, amigo!',
  },
  {
    id: 3,
    titleEn: 'Huayño Groove',
    titleEs: 'Ritmo de Huayño',
    bpm: 104,
    notes: [
      {beat: 0.0, cajonType: 'bass', chordIndex: 0}, // Am
      {beat: 1.0, cajonType: 'bass', chordIndex: 1}, // C
      {beat: 1.5, cajonType: 'slap', chordIndex: 6}, // C bright
      {beat: 2.0, cajonType: 'bass', chordIndex: 2}, // G
      {beat: 3.0, cajonType: 'slap', chordIndex: 5}, // Am high
    ],
    mateoCelebrate: '¡Puro huayño!',
  },
  {
    id: 4,
    titleEn: 'Calle Jaén Riff',
    titleEs: 'Punteo de Calle Jaén',
    bpm: 110,
    notes: [
      {beat: 0.0, cajonType: 'bass', chordIndex: 3}, // F
      {beat: 0.5, cajonType: 'slap', chordIndex: 3}, // F
      {beat: 1.5, cajonType: 'slap', chordIndex: 1}, // C
      {beat: 2.0, cajonType: 'bass', chordIndex: 2}, // G
      {beat: 3.0, cajonType: 'slap', chordIndex: 4}, // E7
    ],
    mateoCelebrate: '¡Qué melodía!',
  },
  {
    id: 5,
    titleEn: 'Grand Fiesta Finale',
    titleEs: 'Gran Fiesta Paceña',
    bpm: 116,
    notes: [
      {beat: 0.0, cajonType: 'bass', chordIndex: 0}, // Am
      {beat: 0.5, cajonType: 'slap', chordIndex: 5}, // Am high
      {beat: 1.0, cajonType: 'bass', chordIndex: 1}, // C
      {beat: 2.0, cajonType: 'bass', chordIndex: 2}, // G
      {beat: 2.5, cajonType: 'slap', chordIndex: 7}, // Dm
      {beat: 3.0, cajonType: 'slap', chordIndex: 6}, // C bright
    ],
    mateoCelebrate: '¡Jallalla! ¡Bravo!',
  },
];

// Stage layout anchors (1376x768 logical canvas)
const CANVAS_W = 1376;
const CANVAS_H = 768;

const CROWD_X = 20;
const CROWD_GROUND_Y = 626;
const CROWD_HEIGHT = 178;

const CAJON_CENTER_X = 565;
const CAJON_GROUND_Y = 598;
const CAJON_HEIGHT = 236;

const TRAVELER_CENTER_X = 835;
const TRAVELER_GROUND_Y = 608;
const TRAVELER_HEIGHT = 266;

const MATEO_CENTER_X = 1110;
const MATEO_GROUND_Y = 600;
const MATEO_HEIGHT = 280;

export function LaPazPlazaJam({
  assets,
  uiLang,
  showTouchControls,
  touchRef,
  assistOn,
  isPaused,
  onWin,
  onExitToLaPaz,
}: LaPazPlazaJamProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const t = TRANSLATIONS[uiLang];

  const passAccuracyPct = (getConfig('jamPassAccuracyPct') as number) || 80;
  const winBonusPoints = (getConfig('jamWinBonusPoints') as number) || 150;
  const basePerfectMs = (getConfig('jamPerfectWindowMs') as number) || 95;
  const baseGoodMs = (getConfig('jamGoodWindowMs') as number) || 175;
  const perfectPoints = (getConfig('jamPerfectPoints') as number) || 25;
  const goodPoints = (getConfig('jamGoodPoints') as number) || 15;

  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const showTouchRef = useRef(showTouchControls);
  showTouchRef.current = showTouchControls;
  const assetsRef = useRef(assets);
  assetsRef.current = assets;
  const onWinRef = useRef(onWin);
  onWinRef.current = onWin;

  // Lightweight React HUD state (only updated on discrete transitions)
  const [hud, setHud] = useState<{
    phase: JamPhase;
    roundIndex: number;
    misses: number;
    jamScore: number;
    combo: number;
    roundsCompleted: number;
    accuracyPct: number;
    totalHits: number;
    perfectHits: number;
    goodHits: number;
    hasJudgedAny: boolean;
  }>({
    phase: 'COUNT_IN',
    roundIndex: 0,
    misses: 0,
    jamScore: 0,
    combo: 0,
    roundsCompleted: 0,
    accuracyPct: 100,
    totalHits: 0,
    perfectHits: 0,
    goodHits: 0,
    hasJudgedAny: false,
  });

  // High-frequency simulation state inside ref
  const simRef = useRef({
    phase: 'COUNT_IN' as JamPhase,
    roundIndex: 0,
    barBeat: 0,
    elapsedSec: 0,
    lastCountInTick: -1,
    callTriggered: [] as boolean[],
    noteResults: [] as NoteResult[],
    slotFlash: [] as number[],
    preHitFirstNote: false,
    celebrateTimer: 0,
    finaleTimer: 0,
    encoreHoldTimer: 0,
    missedBeats: 0,
    offBeatMisses: 0,
    jamScore: 0,
    combo: 0,
    roundsCompleted: 0,
    perfectHits: 0,
    goodHits: 0,
    winReported: false,

    // Character animation timers
    cajonStrikeTimer: 0,
    cajonSlapAccent: false,
    travelerPose: 'idle' as 'idle' | 'strum' | 'miss',
    travelerPoseTimer: 0,
    travelerShakeTimer: 0,
    mateoStrumTimer: 0,
    mateoBubbleText: '¡Escucha!',
    mateoBubbleTimer: 1.8,
    crowdCheerTimer: 0,
    crowdOhhTimer: 0,
    stageFlash: 0,
    stageFlashColor: '#fbbf24',
    listenReminderTimer: 0,
    lastQuarterBeat: -1,

    // Visual VFX pools
    shockwaves: [] as ShockwaveRing[],
    tokens: [] as FloatingToken[],
    confetti: [] as ConfettiPiece[],
    lastMateoSpokenAt: 0,
  });

  // Cleanly debounced Mateo Spanish Web Speech encouragement (only on transitions, never over drum beats)
  const speakMateoCue = useCallback((phrase: string) => {
    const now = performance.now();
    if (now - simRef.current.lastMateoSpokenAt < 1600) return;
    simRef.current.lastMateoSpokenAt = now;
    if (gameAudio.getMuteState()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(phrase);
      utt.lang = 'es-ES';
      utt.pitch = 0.95;
      utt.rate = 1.04;
      utt.volume = 0.85;
      const voices = window.speechSynthesis.getVoices();
      const esVoice = voices.find((v) => v.lang.startsWith('es'));
      if (esVoice) utt.voice = esVoice;
      window.speechSynthesis.speak(utt);
    } catch {
      // Ignore synthesis errors
    }
  }, []);

  const computeAccuracyPct = useCallback(() => {
    const s = simRef.current;
    const hits = s.perfectHits + s.goodHits;
    const resolvedTargetBeats = hits + s.missedBeats;
    const denom = resolvedTargetBeats + s.offBeatMisses;
    if (denom <= 0) return 100;
    return Math.round((hits / Math.max(1, denom)) * 100);
  }, []);

  const syncHud = useCallback(() => {
    const s = simRef.current;
    const totalHits = s.perfectHits + s.goodHits;
    const totalMisses = s.missedBeats + s.offBeatMisses;
    const hasJudgedAny = totalHits + totalMisses > 0;
    const accuracyPct = computeAccuracyPct();
    setHud({
      phase: s.phase,
      roundIndex: s.roundIndex,
      misses: totalMisses,
      jamScore: s.jamScore,
      combo: s.combo,
      roundsCompleted: s.roundsCompleted,
      accuracyPct,
      totalHits,
      perfectHits: s.perfectHits,
      goodHits: s.goodHits,
      hasJudgedAny,
    });
  }, [computeAccuracyPct]);

  const prepareRoundNotes = useCallback((roundIdx: number) => {
    const round = JAM_ROUNDS[roundIdx] ?? JAM_ROUNDS[0];
    const s = simRef.current;
    s.callTriggered = round.notes.map(() => false);
    s.noteResults = round.notes.map(() => 'pending');
    s.slotFlash = round.notes.map(() => 0);
    s.preHitFirstNote = false;
  }, []);

  const resetJam = useCallback(() => {
    const s = simRef.current;
    s.phase = 'COUNT_IN';
    s.roundIndex = 0;
    s.barBeat = 0;
    s.elapsedSec = 0;
    s.lastCountInTick = -1;
    s.celebrateTimer = 0;
    s.finaleTimer = 0;
    s.encoreHoldTimer = 0;
    s.missedBeats = 0;
    s.offBeatMisses = 0;
    s.jamScore = 0;
    s.combo = 0;
    s.roundsCompleted = 0;
    s.perfectHits = 0;
    s.goodHits = 0;
    s.winReported = false;
    s.cajonStrikeTimer = 0;
    s.travelerPose = 'idle';
    s.travelerPoseTimer = 0;
    s.travelerShakeTimer = 0;
    s.mateoStrumTimer = 0;
    s.mateoBubbleText = '¡Escucha!';
    s.mateoBubbleTimer = 2.0;
    s.crowdCheerTimer = 0;
    s.crowdOhhTimer = 0;
    s.stageFlash = 0;
    s.listenReminderTimer = 0;
    s.lastQuarterBeat = -1;
    s.shockwaves = [];
    s.tokens = [];
    s.confetti = [];
    prepareRoundNotes(0);
    gameAudio.resume();
    syncHud();
  }, [prepareRoundNotes, syncHud]);

  // Initialize on mount
  useEffect(() => {
    resetJam();
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
    };
  }, [resetJam]);

  const spawnMusicNotes = useCallback(
    (cx: number, cy: number, color: string, count = 4) => {
      const symbols = ['♪', '♫', '♩', '★'];
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
        const spd = 65 + Math.random() * 115;
        simRef.current.tokens.push({
          x: cx + (Math.random() - 0.5) * 44,
          y: cy + (Math.random() - 0.5) * 20,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 45,
          text: symbols[Math.floor(Math.random() * symbols.length)],
          color,
          size: 20 + Math.floor(Math.random() * 10),
          life: 0,
          maxLife: 0.75 + Math.random() * 0.35,
        });
      }
    },
    [],
  );

  const spawnCrowdHearts = useCallback((count = 7) => {
    const colors = ['#f43f5e', '#fbbf24', '#34d399', '#fb7185', '#fde047'];
    const glyphs = ['♥', '✨', '👏', '♪'];
    for (let i = 0; i < count; i++) {
      simRef.current.tokens.push({
        x: CROWD_X + 40 + Math.random() * 320,
        y: CROWD_GROUND_Y - CROWD_HEIGHT + 10 + Math.random() * 40,
        vx: (Math.random() - 0.5) * 40,
        vy: -(70 + Math.random() * 75),
        text: glyphs[i % glyphs.length],
        color: colors[i % colors.length],
        size: 20 + Math.floor(Math.random() * 8),
        life: 0,
        maxLife: 1.0 + Math.random() * 0.45,
      });
    }
  }, []);

  const spawnAndeanConfetti = useCallback((count = 75) => {
    const colors = [
      '#ef4444', // Bolivia red
      '#facc15', // Bolivia gold
      '#10b981', // Bolivia green
      '#22d3ee', // Andean turquoise
      '#f97316', // Aguayo orange
      '#f472b6', // Festive magenta
      '#ffffff',
    ];
    for (let i = 0; i < count; i++) {
      simRef.current.confetti.push({
        x: 120 + Math.random() * (CANVAS_W - 240),
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 180,
        vy: 110 + Math.random() * 210,
        w: 8 + Math.random() * 7,
        h: 5 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 2.2 + Math.random() * 1.4,
      });
    }
  }, []);

  const getEffectiveBpm = useCallback((roundIdx: number) => {
    const base = (JAM_ROUNDS[roundIdx] ?? JAM_ROUNDS[0]).bpm;
    return assistOnRef.current ? Math.round(base * 0.9) : base;
  }, []);

  const getTimingWindowsSec = useCallback(() => {
    const touchBonusMs = touchRef.current.usingTouch ? 15 : 0;
    const assistBonusMs = assistOnRef.current ? 35 : 0;
    const perfectSec = (basePerfectMs + touchBonusMs + assistBonusMs) / 1000;
    const goodSec = (baseGoodMs + touchBonusMs + assistBonusMs) / 1000;
    const lateSec = goodSec + 0.015;
    const offBeatSec = goodSec + 0.022;
    return {perfectSec, goodSec, lateSec, offBeatSec};
  }, [baseGoodMs, basePerfectMs, touchRef]);

  const registerMiss = useCallback(
    (noteIdx: number | null, offBeat: boolean) => {
      const s = simRef.current;
      if (s.phase !== 'RESPONSE') return;

      if (noteIdx !== null) {
        s.noteResults[noteIdx] = 'miss';
        s.slotFlash[noteIdx] = 1.0;
        s.missedBeats += 1;
      } else {
        s.offBeatMisses += 1;
      }
      s.combo = 0;
      s.travelerPose = 'miss';
      s.travelerPoseTimer = 0.39;
      s.travelerShakeTimer = 0.22;
      s.crowdOhhTimer = 0.55;
      s.stageFlash = 0.42;
      s.stageFlashColor = '#ef4444';

      gameAudio.playGuitarMissedMute();
      gameAudio.playCrowdClapCheer('ohh');

      s.tokens.push({
        x: TRAVELER_CENTER_X,
        y: TRAVELER_GROUND_Y - TRAVELER_HEIGHT - 12,
        vx: 0,
        vy: -55,
        text: offBeat ? '✕ ¡FALLASTE!' : '✕ MISS / ¡FALLASTE!',
        color: '#f87171',
        size: 23,
        life: 0,
        maxLife: 0.72,
      });

      s.tokens.push({
        x: TRAVELER_CENTER_X + 32,
        y: TRAVELER_GROUND_Y - TRAVELER_HEIGHT * 0.55,
        vx: 26,
        vy: -38,
        text: '✕♪',
        color: '#fca5a5',
        size: 22,
        life: 0,
        maxLife: 0.55,
      });

      // Never cut the song short on misses — keep encouraging and finish all 5 rounds!
      s.mateoBubbleText = '¡Sigue el ritmo!';
      s.mateoBubbleTimer = 1.1;

      syncHud();
    },
    [syncHud],
  );

  const applyCleanHit = useCallback(
    (noteIdx: number, quality: 'perfect' | 'good') => {
      const s = simRef.current;
      const round = JAM_ROUNDS[s.roundIndex] ?? JAM_ROUNDS[0];
      const note = round.notes[noteIdx];
      if (!note) return;

      s.noteResults[noteIdx] = quality;
      s.slotFlash[noteIdx] = 1.0;
      s.combo += 1;
      if (quality === 'perfect') {
        s.perfectHits += 1;
        s.jamScore += perfectPoints;
      } else {
        s.goodHits += 1;
        s.jamScore += goodPoints;
      }

      s.travelerPose = 'strum';
      s.travelerPoseTimer = 0.23;
      s.mateoStrumTimer = 0.23;
      s.stageFlash = quality === 'perfect' ? 0.75 : 0.45;
      s.stageFlashColor = quality === 'perfect' ? '#fbbf24' : '#34d399';

      gameAudio.playGuitarFolkChord(note.chordIndex, quality);

      // Golden starburst & floating notes from both guitarists
      const color = quality === 'perfect' ? '#fde047' : '#34d399';
      spawnMusicNotes(
        TRAVELER_CENTER_X + 12,
        TRAVELER_GROUND_Y - TRAVELER_HEIGHT * 0.62,
        color,
        quality === 'perfect' ? 5 : 3,
      );
      spawnMusicNotes(
        MATEO_CENTER_X - 10,
        MATEO_GROUND_Y - MATEO_HEIGHT * 0.6,
        '#fbbf24',
        2,
      );

      s.shockwaves.push({
        x: TRAVELER_CENTER_X,
        y: TRAVELER_GROUND_Y - TRAVELER_HEIGHT * 0.48,
        radius: 18,
        maxRadius: quality === 'perfect' ? 128 : 96,
        alpha: 0.9,
        color,
        lineWidth: quality === 'perfect' ? 5 : 3.5,
      });

      s.tokens.push({
        x: TRAVELER_CENTER_X,
        y: TRAVELER_GROUND_Y - TRAVELER_HEIGHT - 16,
        vx: 0,
        vy: -62,
        text: quality === 'perfect' ? '★ ¡PERFECTO!' : '✓ ¡BIEN!',
        color,
        size: quality === 'perfect' ? 27 : 23,
        life: 0,
        maxLife: 0.72,
      });

      syncHud();
    },
    [goodPoints, perfectPoints, spawnMusicNotes, syncHud],
  );

  // Unified Player Strum Handler (Keyboard, Mouse Click, Stage Touch, or Touch STRUM Pad)
  const handleStrum = useCallback(() => {
    if (isPausedRef.current) return;
    const s = simRef.current;
    gameAudio.resume();

    const round = JAM_ROUNDS[s.roundIndex] ?? JAM_ROUNDS[0];
    const bpm = getEffectiveBpm(s.roundIndex);
    const secPerBeat = 60 / bpm;
    const {perfectSec, goodSec, offBeatSec} = getTimingWindowsSec();

    // Early downbeat grace window at the very tail of CALL for note 0 at beat 0.0
    if (s.phase === 'CALL') {
      const firstNote = round.notes[0];
      const timeToResponseStart = (4.0 - s.barBeat) * secPerBeat;
      if (
        firstNote &&
        firstNote.beat === 0 &&
        !s.preHitFirstNote &&
        timeToResponseStart <= goodSec
      ) {
        s.preHitFirstNote = true;
        const quality =
          timeToResponseStart <= perfectSec ? 'perfect' : 'good';
        applyCleanHit(0, quality);
        return;
      }
      // Gentle non-punishing feedback if player taps mid-listen
      s.listenReminderTimer = 0.55;
      return;
    }

    if (s.phase !== 'RESPONSE') return;

    // Find closest pending note in this bar
    let bestIdx = -1;
    let bestDeltaSec = Infinity;
    for (let i = 0; i < round.notes.length; i++) {
      if (s.noteResults[i] !== 'pending') continue;
      const deltaSec = Math.abs(s.barBeat - round.notes[i].beat) * secPerBeat;
      if (deltaSec < bestDeltaSec) {
        bestDeltaSec = deltaSec;
        bestIdx = i;
      }
    }

    if (bestIdx !== -1 && bestDeltaSec <= perfectSec) {
      applyCleanHit(bestIdx, 'perfect');
    } else if (bestIdx !== -1 && bestDeltaSec <= goodSec) {
      applyCleanHit(bestIdx, 'good');
    } else if (bestIdx !== -1 && bestDeltaSec <= offBeatSec) {
      // Edge of good window: reward tight effort cleanly
      applyCleanHit(bestIdx, 'good');
    } else {
      registerMiss(null, true);
    }
  }, [applyCleanHit, getEffectiveBpm, getTimingWindowsSec, registerMiss]);

  // Keyboard bindings (always active on every device: Space, J, K, Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPausedRef.current) return;
      if (e.repeat) return;
      const s = simRef.current;
      if (s.phase === 'WIN' || s.phase === 'FAIL') return;

      if (
        e.code === 'Space' ||
        e.key === ' ' ||
        e.key === 'j' ||
        e.key === 'J' ||
        e.key === 'k' ||
        e.key === 'K' ||
        e.key === 'Enter'
      ) {
        e.preventDefault();
        handleStrum();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStrum]);

  // Main 60 FPS Simulation & Crisp Pixel Canvas Loop
  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();

    const step = (dt: number) => {
      const s = simRef.current;
      if (isPausedRef.current) return;

      // Cap delta to prevent huge jumps after tab switch
      const safeDt = Math.min(dt, 0.05);
      s.elapsedSec += safeDt;

      // Decay animation timers
      if (s.cajonStrikeTimer > 0) s.cajonStrikeTimer = Math.max(0, s.cajonStrikeTimer - safeDt);
      if (s.travelerPoseTimer > 0) {
        s.travelerPoseTimer = Math.max(0, s.travelerPoseTimer - safeDt);
        if (s.travelerPoseTimer === 0) s.travelerPose = 'idle';
      }
      if (s.travelerShakeTimer > 0) s.travelerShakeTimer = Math.max(0, s.travelerShakeTimer - safeDt);
      if (s.mateoStrumTimer > 0) s.mateoStrumTimer = Math.max(0, s.mateoStrumTimer - safeDt);
      if (s.mateoBubbleTimer > 0) s.mateoBubbleTimer = Math.max(0, s.mateoBubbleTimer - safeDt);
      if (s.crowdCheerTimer > 0) s.crowdCheerTimer = Math.max(0, s.crowdCheerTimer - safeDt);
      if (s.crowdOhhTimer > 0) s.crowdOhhTimer = Math.max(0, s.crowdOhhTimer - safeDt);
      if (s.stageFlash > 0) s.stageFlash = Math.max(0, s.stageFlash - safeDt * 2.8);
      if (s.listenReminderTimer > 0) s.listenReminderTimer = Math.max(0, s.listenReminderTimer - safeDt);

      for (let i = 0; i < s.slotFlash.length; i++) {
        if (s.slotFlash[i] > 0) s.slotFlash[i] = Math.max(0, s.slotFlash[i] - safeDt * 3.0);
      }

      // Update Shockwaves
      for (let i = s.shockwaves.length - 1; i >= 0; i--) {
        const ring = s.shockwaves[i];
        ring.radius += (ring.maxRadius - ring.radius) * Math.min(1, safeDt * 8.5) + 45 * safeDt;
        ring.alpha -= safeDt * 2.4;
        if (ring.alpha <= 0) s.shockwaves.splice(i, 1);
      }

      // Update Floating Tokens
      for (let i = s.tokens.length - 1; i >= 0; i--) {
        const tok = s.tokens[i];
        tok.life += safeDt;
        if (tok.life >= tok.maxLife) {
          s.tokens.splice(i, 1);
          continue;
        }
        tok.x += tok.vx * safeDt;
        tok.y += tok.vy * safeDt;
        tok.vy += 40 * safeDt;
      }

      // Update Confetti
      for (let i = s.confetti.length - 1; i >= 0; i--) {
        const c = s.confetti[i];
        c.life += safeDt;
        if (c.life >= c.maxLife) {
          s.confetti.splice(i, 1);
          continue;
        }
        c.x += c.vx * safeDt;
        c.y += c.vy * safeDt;
        c.vx *= Math.pow(0.96, safeDt * 60);
        c.rot += c.vrot * safeDt;
      }

      const round = JAM_ROUNDS[s.roundIndex] ?? JAM_ROUNDS[0];
      const bpm = getEffectiveBpm(s.roundIndex);
      const beatsPerSec = bpm / 60;
      const secPerBeat = 60 / bpm;

      if (s.phase === 'COUNT_IN') {
        s.barBeat += beatsPerSec * safeDt;
        const tick = Math.floor(s.barBeat);
        if (tick >= 0 && tick <= 3 && tick !== s.lastCountInTick) {
          s.lastCountInTick = tick;
          gameAudio.playRimCountIn(tick === 0 || tick === 3);
          if (tick === 3) {
            s.mateoBubbleText = '¡Escucha!';
            s.mateoBubbleTimer = 1.3;
          }
        }
        if (s.barBeat >= 4.0) {
          s.barBeat -= 4.0;
          s.phase = 'CALL';
          s.lastQuarterBeat = -1;
          syncHud();
        }
      } else if (s.phase === 'CALL') {
        s.barBeat += beatsPerSec * safeDt;

        // Steady quarter-note wooden rim-click metronome pulse (accented on beat 1)
        const qBeat = Math.floor(s.barBeat);
        if (qBeat >= 0 && qBeat <= 3 && qBeat !== s.lastQuarterBeat) {
          s.lastQuarterBeat = qBeat;
          gameAudio.playMetronomeTick(qBeat === 0, 'call');
        }

        // Fire Cajón percussion hits strictly on beat
        for (let i = 0; i < round.notes.length; i++) {
          const note = round.notes[i];
          if (!s.callTriggered[i] && s.barBeat >= note.beat) {
            s.callTriggered[i] = true;
            s.cajonStrikeTimer = 0.21;
            s.cajonSlapAccent = note.cajonType === 'slap';
            s.slotFlash[i] = 1.0;
            s.stageFlash = note.cajonType === 'bass' ? 0.42 : 0.32;
            s.stageFlashColor = note.cajonType === 'bass' ? '#f59e0b' : '#fb923c';

            gameAudio.playCajonHit(note.cajonType);

            // Wooden box radial shockwave + rhythm note
            s.shockwaves.push({
              x: CAJON_CENTER_X,
              y: CAJON_GROUND_Y - CAJON_HEIGHT * 0.28,
              radius: 14,
              maxRadius: note.cajonType === 'bass' ? 122 : 95,
              alpha: 0.92,
              color: note.cajonType === 'bass' ? '#fbbf24' : '#fdba74',
              lineWidth: note.cajonType === 'bass' ? 5 : 3.5,
            });
            spawnMusicNotes(
              CAJON_CENTER_X,
              CAJON_GROUND_Y - CAJON_HEIGHT * 0.55,
              note.cajonType === 'bass' ? '#fde047' : '#fb923c',
              2,
            );
          }
        }

        // Visual anticipation cue before handoff to RESPONSE
        if (s.barBeat >= 3.25 && s.mateoBubbleText !== '¡Tu turno!') {
          s.mateoBubbleText = '¡Tu turno!';
          s.mateoBubbleTimer = 1.4;
        }

        if (s.barBeat >= 4.0) {
          s.barBeat -= 4.0;
          s.phase = 'RESPONSE';
          s.lastQuarterBeat = -1;
          syncHud();
        }
      } else if (s.phase === 'RESPONSE') {
        s.barBeat += beatsPerSec * safeDt;
        const {lateSec} = getTimingWindowsSec();

        // Steady quarter-note wooden rim-click metronome pulse during player's turn
        const qBeat = Math.floor(s.barBeat);
        if (qBeat >= 0 && qBeat <= 3 && qBeat !== s.lastQuarterBeat) {
          s.lastQuarterBeat = qBeat;
          gameAudio.playMetronomeTick(qBeat === 0, 'response');
        }

        // Check for missed notes whose late window has elapsed (never interrupts song)
        for (let i = 0; i < round.notes.length; i++) {
          if (s.noteResults[i] !== 'pending') continue;
          const lateBySec = (s.barBeat - round.notes[i].beat) * secPerBeat;
          if (lateBySec > lateSec) {
            registerMiss(i, false);
          }
        }

        if (s.barBeat >= 4.0) {
          // Sweep any trailing unplayed note before completing the measure
          for (let i = 0; i < round.notes.length; i++) {
            if (s.noteResults[i] === 'pending') {
              registerMiss(i, false);
            }
          }

          s.roundsCompleted = s.roundIndex + 1;
          if (s.roundIndex >= JAM_ROUNDS.length - 1) {
            // Entire 5-round song finished! Evaluate >= 80% Rhythm Accuracy
            const finalAccuracy = computeAccuracyPct();
            if (finalAccuracy >= passAccuracyPct) {
              // Victory! Ring out lush Final Victory Chord & crowd ovation
              s.phase = 'FINALE_PLAY';
              s.finaleTimer = 1.75;
              s.travelerPose = 'strum';
              s.travelerPoseTimer = 1.0;
              s.mateoStrumTimer = 1.0;
              s.crowdCheerTimer = 1.8;
              s.mateoBubbleText = '¡Jallalla! ¡Qué melodía!';
              s.mateoBubbleTimer = 2.0;
              s.stageFlash = 0.95;
              s.stageFlashColor = '#fde047';

              gameAudio.playPlazaVictoryChordAndCheer();
              speakMateoCue('¡Jallalla! ¡Qué melodía!');
              spawnAndeanConfetti(90);
              spawnCrowdHearts(12);
              spawnMusicNotes(TRAVELER_CENTER_X, TRAVELER_GROUND_Y - 190, '#fde047', 8);
              spawnMusicNotes(MATEO_CENTER_X, MATEO_GROUND_Y - 190, '#34d399', 8);
              syncHud();
            } else {
              // Graceful end-of-song Encore transition (< 80% accuracy)
              s.phase = 'ENCORE_HOLD';
              s.encoreHoldTimer = 0.95;
              s.mateoStrumTimer = 0.4;
              s.crowdOhhTimer = 0.85;
              s.mateoBubbleText = '¡Casi! ¡Otro intento!';
              s.mateoBubbleTimer = 1.8;
              gameAudio.playCrowdClapCheer('ohh');
              speakMateoCue('¡Casi lo logras! ¡Vamos otra vez!');
              syncHud();
            }
          } else {
            // Advance smoothly to the next round without ever cutting off mid-song
            const roundHits = s.noteResults.filter(
              (r) => r === 'perfect' || r === 'good',
            ).length;
            s.phase = 'CELEBRATE';
            s.celebrateTimer = 1.15;
            if (roundHits >= Math.ceil(round.notes.length * 0.5)) {
              s.crowdCheerTimer = 1.15;
              s.mateoBubbleText = round.mateoCelebrate;
              s.mateoBubbleTimer = 1.25;
              gameAudio.playCrowdClapCheer('phrase');
              speakMateoCue(round.mateoCelebrate);
              spawnCrowdHearts(7);
            } else {
              s.mateoBubbleText = '¡Vamos a la siguiente!';
              s.mateoBubbleTimer = 1.25;
              speakMateoCue('¡Vamos a la siguiente!');
            }
            syncHud();
          }
        }
      } else if (s.phase === 'CELEBRATE') {
        s.celebrateTimer -= safeDt;
        if (s.celebrateTimer <= 0) {
          s.roundIndex += 1;
          prepareRoundNotes(s.roundIndex);
          s.barBeat = 0;
          s.lastQuarterBeat = -1;
          s.phase = 'CALL';
          s.mateoBubbleText = '¡Escucha!';
          s.mateoBubbleTimer = 1.2;
          syncHud();
        }
      } else if (s.phase === 'FINALE_PLAY') {
        s.finaleTimer -= safeDt;
        if (s.finaleTimer <= 0) {
          s.phase = 'WIN';
          if (!s.winReported) {
            s.winReported = true;
            onWinRef.current(winBonusPoints);
          }
          syncHud();
        }
      } else if (s.phase === 'ENCORE_HOLD') {
        s.encoreHoldTimer -= safeDt;
        if (s.encoreHoldTimer <= 0) {
          s.phase = 'FAIL';
          syncHud();
        }
      }
    };

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      prepareCanvas(ctx, CANVAS_W, CANVAS_H);
      ctx.imageSmoothingEnabled = false;

      const s = simRef.current;
      const imgs = assetsRef.current;
      const round = JAM_ROUNDS[s.roundIndex] ?? JAM_ROUNDS[0];
      const bpm = getEffectiveBpm(s.roundIndex);
      const beatPhase = ((s.elapsedSec * bpm) / 60) % 1;
      const beatPulse = Math.pow(Math.max(0, 1 - beatPhase * 2.2), 2);

      // 1. Golden-Hour La Paz Busker Plaza Background
      drawBackground(ctx, imgs.bg_lapaz_busker_plaza, CANVAS_W, CANVAS_H, '#291c14');

      // Subtle warm golden-hour lantern glow pulse synced to tempo
      ctx.save();
      const lanternGrad = ctx.createRadialGradient(
        CANVAS_W * 0.52,
        240,
        40,
        CANVAS_W * 0.52,
        240,
        520,
      );
      lanternGrad.addColorStop(0, `rgba(253, 224, 71, ${0.09 + beatPulse * 0.08})`);
      lanternGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = lanternGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();

      // Subtle warm performance stage glow on cobblestones during active hits
      if (s.stageFlash > 0.01) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.32, s.stageFlash * 0.3);
        const stageGrad = ctx.createRadialGradient(
          TRAVELER_CENTER_X - 40,
          590,
          30,
          TRAVELER_CENTER_X - 40,
          590,
          440,
        );
        stageGrad.addColorStop(0, s.stageFlashColor);
        stageGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = stageGrad;
        ctx.fillRect(280, 320, 980, 360);
        ctx.restore();
      }

      // 2. Ground Contact Shadows (anchored cleanly on La Paz cobblestones)
      const drawShadow = (cx: number, cy: number, rx: number, ry: number) => {
        ctx.save();
        ctx.fillStyle = 'rgba(20, 12, 8, 0.44)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      const crowdAspect =
        (getConfig('assetCrowdLaPazPlazaAspectRatio') as number) || 1298 / 581;
      const crowdW = CROWD_HEIGHT * crowdAspect;
      drawShadow(CROWD_X + crowdW * 0.5, CROWD_GROUND_Y - 2, crowdW * 0.46, 14);
      drawShadow(CAJON_CENTER_X, CAJON_GROUND_Y - 2, 74, 15);
      drawShadow(TRAVELER_CENTER_X, TRAVELER_GROUND_Y - 2, 78, 16);
      drawShadow(MATEO_CENTER_X, MATEO_GROUND_Y - 2, 80, 16);

      // 3. Cheering Plaza Crowd (Lower-Left Edge watching & clapping toward musicians)
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      let crowdSwayX = 0;
      let crowdBounceY = 0;
      if (s.crowdOhhTimer > 0) {
        crowdSwayX = 0;
        crowdBounceY = 2; // brief sympathetic pause
      } else if (s.crowdCheerTimer > 0) {
        crowdBounceY = -Math.abs(Math.sin(s.elapsedSec * 14)) * 12;
        crowdSwayX = Math.sin(s.elapsedSec * 9) * 3;
      } else {
        crowdSwayX = Math.sin(s.elapsedSec * Math.PI * (bpm / 60)) * 2.5;
        crowdBounceY = -beatPulse * 4.5;
      }
      drawAsset(
        ctx,
        imgs.crowd_lapaz_plaza,
        CROWD_X + crowdSwayX,
        CROWD_GROUND_Y - CROWD_HEIGHT + crowdBounceY,
        crowdW,
        CROWD_HEIGHT,
        (c) => {
          c.fillStyle = '#92400e';
          c.fillRect(CROWD_X, CROWD_GROUND_Y - CROWD_HEIGHT, crowdW, CROWD_HEIGHT);
        },
      );
      if (s.crowdOhhTimer > 0) {
        ctx.fillStyle = 'rgba(28, 25, 23, 0.88)';
        ctx.beginPath();
        ctx.roundRect(CROWD_X + 140, CROWD_GROUND_Y - CROWD_HEIGHT - 34, 96, 28, 10);
        ctx.fill();
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('ohh...', CROWD_X + 188, CROWD_GROUND_Y - CROWD_HEIGHT - 20);
      }
      ctx.restore();

      // 4. Cajón Percussionist (Center-Left, seated on wooden box drum)
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const cajonActive = s.cajonStrikeTimer > 0;
      const cajonImg = cajonActive
        ? imgs.cajon_player_strike
        : imgs.cajon_player_idle;
      const cajonAspect = cajonActive
        ? ((getConfig('assetCajonPlayerStrikeAspectRatio') as number) || 546 / 848)
        : ((getConfig('assetCajonPlayerIdleAspectRatio') as number) || 401 / 722);
      const cajonRecoil = cajonActive ? Math.sin((s.cajonStrikeTimer / 0.21) * Math.PI) : 0;
      const cajonH = CAJON_HEIGHT * (1 - cajonRecoil * 0.035);
      const cajonW = cajonH * cajonAspect;
      const cajonBobY = cajonActive ? cajonRecoil * 3 : -beatPulse * 2.5;
      const cajonLeanX = cajonActive ? cajonRecoil * 4 : 0;

      // Active highlight halo during CALL phase
      if (s.phase === 'CALL') {
        ctx.save();
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.42 + beatPulse * 0.45})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(CAJON_CENTER_X, CAJON_GROUND_Y - 2, 86, 19, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawAsset(
        ctx,
        cajonImg,
        CAJON_CENTER_X - cajonW / 2 + cajonLeanX,
        CAJON_GROUND_Y - cajonH + cajonBobY,
        cajonW,
        cajonH,
        (c) => {
          c.fillStyle = '#0d9488';
          c.fillRect(CAJON_CENTER_X - 55, CAJON_GROUND_Y - 210, 110, 210);
        },
      );
      ctx.restore();

      // 5. Main Guitarist — Player Traveler (Center Stage)
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      let travImg = imgs.guitarist_traveler_idle;
      let travAspect =
        (getConfig('assetGuitaristTravelerIdleAspectRatio') as number) || 527 / 849;
      let travOffsetY = -beatPulse * 3;
      let travOffsetX = 0;

      if (s.travelerPose === 'strum') {
        travImg = imgs.guitarist_traveler_strum;
        travAspect =
          (getConfig('assetGuitaristTravelerStrumAspectRatio') as number) || 658 / 843;
        const pop = Math.sin(Math.min(1, s.travelerPoseTimer / 0.23) * Math.PI);
        travOffsetY = -pop * 10;
      } else if (s.travelerPose === 'miss') {
        travImg = imgs.guitarist_traveler_miss;
        travAspect =
          (getConfig('assetGuitaristTravelerMissAspectRatio') as number) || 580 / 845;
        travOffsetY = 2;
        if (s.travelerShakeTimer > 0) {
          travOffsetX = Math.sin(s.travelerShakeTimer * 58) * 8;
        }
      }

      // Active highlight ring during RESPONSE phase
      if (s.phase === 'RESPONSE') {
        ctx.save();
        ctx.strokeStyle = `rgba(34, 211, 238, ${0.48 + beatPulse * 0.45})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(TRAVELER_CENTER_X, TRAVELER_GROUND_Y - 2, 92, 20, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const travH = TRAVELER_HEIGHT;
      const travW = travH * travAspect;
      drawAsset(
        ctx,
        travImg,
        TRAVELER_CENTER_X - travW / 2 + travOffsetX,
        TRAVELER_GROUND_Y - travH + travOffsetY,
        travW,
        travH,
        (c) => {
          c.fillStyle = '#d97706';
          c.fillRect(TRAVELER_CENTER_X - 60, TRAVELER_GROUND_Y - 240, 120, 240);
        },
      );
      ctx.restore();

      // 6. Buddy Guitarist — Mateo (Center-Right, mirroring player rhythm)
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const mateoStrumming = s.mateoStrumTimer > 0;
      const mateoImg = mateoStrumming
        ? imgs.guitarist_mateo_strum
        : imgs.guitarist_mateo_idle;
      const mateoAspect = mateoStrumming
        ? ((getConfig('assetGuitaristMateoStrumAspectRatio') as number) || 581 / 840)
        : ((getConfig('assetGuitaristMateoIdleAspectRatio') as number) || 560 / 828);
      const mateoPopY = mateoStrumming
        ? -Math.sin(Math.min(1, s.mateoStrumTimer / 0.23) * Math.PI) * 9
        : -beatPulse * 3;
      const mateoH = MATEO_HEIGHT;
      const mateoW = mateoH * mateoAspect;

      drawAsset(
        ctx,
        mateoImg,
        MATEO_CENTER_X - mateoW / 2,
        MATEO_GROUND_Y - mateoH + mateoPopY,
        mateoW,
        mateoH,
        (c) => {
          c.fillStyle = '#b91c1c';
          c.fillRect(MATEO_CENTER_X - 60, MATEO_GROUND_Y - 250, 120, 250);
        },
      );

      // Mateo's Crisp Spanish Speech Bubble
      if (s.mateoBubbleTimer > 0 && s.mateoBubbleText) {
        ctx.save();
        ctx.font = 'bold 17px sans-serif';
        const textW = Math.max(110, ctx.measureText(s.mateoBubbleText).width + 30);
        const bx = Math.min(CANVAS_W - textW - 20, MATEO_CENTER_X - textW / 2);
        const by = MATEO_GROUND_Y - MATEO_HEIGHT - 44 + Math.sin(s.elapsedSec * 7) * 3;

        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.roundRect(bx, by, textW, 34, 12);
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Pointer triangle
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.moveTo(MATEO_CENTER_X - 8, by + 33);
        ctx.lineTo(MATEO_CENTER_X, by + 43);
        ctx.lineTo(MATEO_CENTER_X + 8, by + 33);
        ctx.fill();

        ctx.fillStyle = '#78350f';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.mateoBubbleText, bx + textW / 2, by + 17);
        ctx.restore();
      }
      ctx.restore();

      // 7. Shockwave Rings (wooden cajón strike ripples & golden guitar resonance)
      for (const ring of s.shockwaves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ring.alpha);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.lineWidth;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, Math.max(0.5, ring.radius), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 8. Floating Musical Notes, Hearts & Judgement Callouts
      for (const tok of s.tokens) {
        const progress = tok.life / tok.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - progress * progress);
        ctx.font = `900 ${tok.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(20, 12, 8, 0.85)';
        ctx.strokeText(tok.text, tok.x, tok.y);
        ctx.fillStyle = tok.color;
        ctx.fillText(tok.text, tok.x, tok.y);
        ctx.restore();
      }

      // 9. Festive Andean Confetti (Finale)
      for (const c of s.confetti) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = Math.max(0, 1 - c.life / c.maxLife);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }

      // 10. HORIZONTAL MUSICAL BEAT TIMELINE BAR (Bottom-Center, zero overlap with right-thumb STRUM button)
      const isTouch = showTouchRef.current;
      const barW = isTouch ? 800 : 860;
      const barH = 112;
      const barX = isTouch ? 180 : (CANVAS_W - barW) / 2;
      const barY = CANVAS_H - barH - 16;

      ctx.save();
      // Outer timber & aguayo frame
      ctx.fillStyle = 'rgba(24, 18, 14, 0.92)';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 16);
      ctx.fill();

      const borderCol =
        s.phase === 'RESPONSE'
          ? '#22d3ee'
          : s.phase === 'CELEBRATE' || s.phase === 'FINALE_PLAY'
            ? '#34d399'
            : '#f59e0b';
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Phase Banner Strip
      const bannerH = 30;
      ctx.fillStyle =
        s.phase === 'RESPONSE'
          ? 'rgba(8, 145, 178, 0.45)'
          : s.phase === 'CELEBRATE' || s.phase === 'FINALE_PLAY'
            ? 'rgba(5, 150, 105, 0.45)'
            : 'rgba(180, 83, 9, 0.45)';
      ctx.beginPath();
      ctx.roundRect(barX + 4, barY + 4, barW - 8, bannerH, 11);
      ctx.fill();

      let bannerLabel = t.jamPhaseListen;
      if (s.phase === 'COUNT_IN') {
        const countNum = Math.min(4, Math.floor(s.barBeat) + 1);
        bannerLabel =
          countNum <= 3
            ? `${t.jamPhaseCountIn}   [ ${countNum} ]`
            : '🥁 ¡ESCUCHA! • LISTEN!';
      } else if (s.phase === 'CALL') {
        bannerLabel =
          s.listenReminderTimer > 0
            ? '👂 LISTEN FIRST • ¡ESCUCHA PRIMERO AL CAJÓN!'
            : s.barBeat >= 3.25
              ? '⚡ GET READY... • ¡PREPÁRATE!'
              : `🥁 ${t.jamPhaseListen}`;
      } else if (s.phase === 'RESPONSE') {
        bannerLabel = `🎸 ${t.jamPhasePlay}`;
      } else if (s.phase === 'CELEBRATE' || s.phase === 'FINALE_PLAY') {
        bannerLabel = `✨ ${t.jamPhaseCelebrate}`;
      }

      ctx.fillStyle =
        s.phase === 'RESPONSE'
          ? '#cffafe'
          : s.phase === 'CELEBRATE' || s.phase === 'FINALE_PLAY'
            ? '#d1fae5'
            : '#fef3c7';
      ctx.font = '900 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bannerLabel, barX + barW / 2, barY + 4 + bannerH / 2);

      // Measure Track Grid (4 beats: 0.0 -> 4.0)
      const trackPadX = 48;
      const trackX = barX + trackPadX;
      const trackW = barW - trackPadX * 2;
      const trackY = barY + 68;

      // Track baseline rail
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.roundRect(trackX, trackY - 5, trackW, 10, 5);
      ctx.fill();

      // Quarter-beat & eighth-beat ticks (with active metronome pulse highlight)
      const activeQuarterBeat =
        s.phase === 'COUNT_IN' || s.phase === 'CALL' || s.phase === 'RESPONSE'
          ? Math.floor(Math.max(0, Math.min(3.99, s.barBeat)))
          : -1;
      for (let sub = 0; sub <= 8; sub++) {
        const beatVal = sub * 0.5;
        const tx = trackX + (beatVal / 4.0) * trackW;
        const isMajor = sub % 2 === 0;
        const beatIdx = sub / 2;
        const isCurrentBeat = isMajor && beatIdx === activeQuarterBeat;

        ctx.strokeStyle = isCurrentBeat
          ? s.phase === 'RESPONSE'
            ? '#67e8f9'
            : '#fde047'
          : isMajor
            ? 'rgba(251, 191, 36, 0.55)'
            : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = isCurrentBeat ? 3 : isMajor ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(tx, trackY - (isMajor ? 21 : 12));
        ctx.lineTo(tx, trackY + (isMajor ? 21 : 12));
        ctx.stroke();

        if (isMajor && sub < 8) {
          ctx.fillStyle = isCurrentBeat
            ? '#ffffff'
            : 'rgba(253, 230, 138, 0.72)';
          ctx.font = isCurrentBeat ? '900 13px monospace' : 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${beatIdx + 1}`, tx, trackY + 31);
        }
      }

      // Draw Target Beat Markers
      for (let i = 0; i < round.notes.length; i++) {
        const note = round.notes[i];
        const nx = trackX + (note.beat / 4.0) * trackW;
        const result = s.noteResults[i] ?? 'pending';
        const flash = s.slotFlash[i] ?? 0;
        const isBass = note.cajonType === 'bass';
        const baseR = isBass ? 18 : 15;

        // Approaching anticipation pulse during RESPONSE
        let approachBoost = 0;
        if (s.phase === 'RESPONSE' && result === 'pending') {
          const distBeats = Math.abs(s.barBeat - note.beat);
          if (distBeats < 0.35) {
            approachBoost = (1 - distBeats / 0.35) * 6;
          }
        }

        // Glow ring on flash or approach
        if (flash > 0.05 || approachBoost > 0.5) {
          ctx.save();
          ctx.globalAlpha = Math.max(flash * 0.75, approachBoost * 0.1);
          ctx.strokeStyle =
            result === 'miss'
              ? '#ef4444'
              : result === 'perfect'
                ? '#fde047'
                : result === 'good'
                  ? '#34d399'
                  : s.phase === 'RESPONSE'
                    ? '#22d3ee'
                    : '#fbbf24';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(
            nx,
            trackY,
            Math.max(1, baseR + 6 + flash * 12 + approachBoost),
            0,
            Math.PI * 2,
          );
          ctx.stroke();
          ctx.restore();
        }

        // Marker fill
        let fillCol = isBass ? '#d97706' : '#ea580c';
        let strokeCol = '#fef3c7';
        let glyph = isBass ? '●' : '◆';

        if (s.phase === 'RESPONSE' || s.phase === 'CELEBRATE' || s.phase === 'FINALE_PLAY') {
          if (result === 'perfect') {
            fillCol = '#eab308';
            strokeCol = '#fef9c3';
            glyph = '★';
          } else if (result === 'good') {
            fillCol = '#10b981';
            strokeCol = '#d1fae5';
            glyph = '✓';
          } else if (result === 'miss') {
            fillCol = '#991b1b';
            strokeCol = '#fca5a5';
            glyph = '✕';
          } else {
            fillCol = '#0891b2';
            strokeCol = '#a5f3fc';
            glyph = '♪';
          }
        } else if (s.callTriggered[i]) {
          fillCol = '#f59e0b';
          strokeCol = '#ffffff';
          glyph = '♫';
        }

        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.arc(nx, trackY, Math.max(1, baseR + flash * 3), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(glyph, nx, trackY + 0.5);
      }

      // Sweeping Playhead Cursor (visible during COUNT_IN, CALL, RESPONSE)
      if (s.phase === 'COUNT_IN' || s.phase === 'CALL' || s.phase === 'RESPONSE') {
        const clampedBeat = Math.max(0, Math.min(4.0, s.barBeat));
        const px = trackX + (clampedBeat / 4.0) * trackW;

        ctx.save();
        ctx.strokeStyle =
          s.phase === 'RESPONSE'
            ? '#67e8f9'
            : s.phase === 'CALL'
              ? '#fde047'
              : '#fdba74';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px, trackY - 26);
        ctx.lineTo(px, trackY + 26);
        ctx.stroke();

        // Top triangle pointer
        ctx.fillStyle =
          s.phase === 'RESPONSE' ? '#22d3ee' : '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(px - 7, trackY - 30);
        ctx.lineTo(px + 7, trackY - 30);
        ctx.lineTo(px, trackY - 21);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      step(dt);
      render();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [
    computeAccuracyPct,
    getEffectiveBpm,
    getTimingWindowsSec,
    passAccuracyPct,
    prepareRoundNotes,
    registerMiss,
    spawnAndeanConfetti,
    spawnCrowdHearts,
    spawnMusicNotes,
    speakMateoCue,
    syncHud,
    t.jamPhaseCelebrate,
    t.jamPhaseCountIn,
    t.jamPhaseListen,
    t.jamPhasePlay,
    winBonusPoints,
  ]);

  const currentRound = JAM_ROUNDS[hud.roundIndex] ?? JAM_ROUNDS[0];
  const roundTitle = uiLang === 'en' ? currentRound.titleEn : currentRound.titleEs;
  const isPlayingActive =
    hud.phase === 'COUNT_IN' ||
    hud.phase === 'CALL' ||
    hud.phase === 'RESPONSE' ||
    hud.phase === 'CELEBRATE' ||
    hud.phase === 'FINALE_PLAY' ||
    hud.phase === 'ENCORE_HOLD';
  const isPassingAccuracy = hud.accuracyPct >= passAccuracyPct;

  return (
    <div className="absolute inset-0 z-30 bg-stone-950 flex flex-col items-center justify-between overflow-hidden select-none touch-none">
      {/* Compact Top Rhythm Jam HUD Bar (Zero Overflow at 360px) */}
      <div className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 bg-stone-900/90 border-b border-amber-600/40 z-20 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 bg-amber-950/70 px-1.5 sm:px-2 py-0.5 rounded-lg border border-amber-500/50 text-amber-300 text-[10px] sm:text-xs font-black whitespace-nowrap">
            <span className="shrink-0" aria-hidden="true">🎸</span>
            <span>{t.jamRoundLabel(hud.roundIndex + 1, JAM_ROUNDS.length)}</span>
            <span className="text-amber-100/80 font-semibold max-[400px]:hidden">
              • {roundTitle}
            </span>
          </div>

          {/* Live Rhythm Accuracy % + 80% Goal Mini Color-Coded Gauge */}
          <div
            className={`flex items-center gap-1.5 px-1.5 sm:px-2 py-0.5 rounded-lg border text-[10px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
              isPassingAccuracy
                ? 'bg-emerald-950/80 border-emerald-400/70 text-emerald-200 shadow-[0_0_10px_rgba(16,185,129,0.22)]'
                : 'bg-rose-950/75 border-amber-500/70 text-amber-200'
            }`}
            title={t.jamAccuracyGoalHud(hud.accuracyPct, passAccuracyPct)}>
            <Activity
              size={12}
              className={
                isPassingAccuracy ? 'text-emerald-300 shrink-0' : 'text-amber-400 shrink-0'
              }
            />
            <span className="max-[400px]:hidden">
              {t.jamAccuracyGoalHud(hud.accuracyPct, passAccuracyPct)}
            </span>
            <span className="hidden max-[400px]:inline">
              {t.jamAccuracyCompactHud(hud.accuracyPct, passAccuracyPct)}
            </span>
            {/* Mini Gauge with 80% Goal Marker */}
            <div className="relative w-12 sm:w-16 h-2 bg-stone-950/90 rounded-full overflow-hidden border border-stone-700/80 shrink-0">
              <div
                className={`h-full transition-all duration-200 ${
                  isPassingAccuracy
                    ? 'bg-gradient-to-r from-emerald-400 to-amber-300'
                    : 'bg-gradient-to-r from-rose-500 to-amber-400'
                }`}
                style={{width: `${Math.max(0, Math.min(100, hud.accuracyPct))}%`}}
              />
              <div
                className="absolute top-0 bottom-0 w-[2px] bg-white/90"
                style={{left: `${passAccuracyPct}%`}}
              />
            </div>
          </div>

          {/* Rhythm Score + Combo */}
          <div className="flex items-center gap-1 bg-stone-800/85 px-1.5 sm:px-2 py-0.5 rounded-lg border border-amber-500/30 text-amber-300 text-[10px] sm:text-xs font-bold whitespace-nowrap">
            <Trophy size={12} />
            <span>{hud.jamScore}</span>
            {hud.combo >= 3 && (
              <span className="text-cyan-300 font-black ml-0.5">
                ×{hud.combo}
              </span>
            )}
          </div>
        </div>

        {/* Desktop Control Hint (hidden on touch/compact widths) */}
        {!showTouchControls && (
          <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-amber-200/85 bg-stone-950/60 px-2.5 py-0.5 rounded-full border border-amber-700/30">
            <Sparkles size={11} className="text-amber-400 shrink-0" />
            <span>{t.jamControlDesktop}</span>
          </div>
        )}

        {/* Back to La Paz Button */}
        <button
          type="button"
          onClick={onExitToLaPaz}
          className="shrink-0 flex items-center gap-1 bg-stone-800 hover:bg-stone-700 text-amber-200 px-2.5 py-1 rounded-lg border border-amber-500/40 text-[10px] sm:text-xs font-bold transition active:scale-95 whitespace-nowrap">
          <ArrowLeft size={13} />
          <span className="max-[400px]:hidden">{t.jamBackLaPazBtn}</span>
        </button>
      </div>

      {/* Main Stage Canvas (Pointer Down anywhere on stage strums immediately!) */}
      <div className="flex-1 w-full min-h-0 relative flex items-center justify-center bg-stone-950">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={(e) => {
            if (!isPlayingActive || isPaused) return;
            e.preventDefault();
            handleStrum();
          }}
          style={{
            aspectRatio: `${CANVAS_W} / ${CANVAS_H}`,
            width: `min(100%, calc(100vh * ${CANVAS_W} / ${CANVAS_H}))`,
          }}
          className="h-auto max-w-full max-h-full cursor-pointer"
        />

        {/* Touch Mode Bottom-Right STRUM Tap Pad (Safe inset >= 32px, >= 48x48px, 0 overlap with timeline bar) */}
        {showTouchControls && isPlayingActive && !isPaused && (
          <div
            className="absolute right-8 z-20 pointer-events-none flex items-end justify-end"
            style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}>
            <TapButton
              touch={touchRef}
              name="strum"
              onTap={handleStrum}
              className={`w-20 h-20 min-w-[64px] min-h-[64px] rounded-full border-2 font-black text-xs shadow-2xl flex flex-col items-center justify-center transition-colors ${
                hud.phase === 'RESPONSE'
                  ? 'border-cyan-200 bg-cyan-600/85 text-white opacity-90'
                  : 'border-amber-200 bg-amber-600/70 text-amber-50'
              }`}>
              <span className="text-xl leading-none">🎸</span>
              <span className="mt-0.5 tracking-wide">{t.jamStrumBtnTouch}</span>
            </TapButton>
          </div>
        )}

        {/* VICTORY MODAL CARD (Short-Landscape Compact Safe) */}
        {hud.phase === 'WIN' && (
          <div className="absolute inset-0 z-40 bg-black/75 overflow-y-auto touch-auto">
            <div className="min-h-full flex flex-col items-center p-4">
              <div className="m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-stone-900 border-2 border-amber-400 rounded-2xl p-5 [@media(max-height:450px)]:p-3 shadow-2xl flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 text-center">
                <div className="text-3xl [@media(max-height:450px)]:hidden">🎸🥁🎉</div>
                <div>
                  <h2 className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-amber-300 font-serif leading-tight">
                    {t.jamWinTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-200 mt-1 line-clamp-2">
                    {t.jamWinSubtitle}
                  </p>
                </div>

                {/* Stats & Perfect/Good/Miss Breakdown */}
                <div className="w-full grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-stone-950/85 border border-amber-500/40 rounded-xl p-2 text-amber-300 font-bold">
                    {t.jamRoundsStat(hud.roundsCompleted, JAM_ROUNDS.length)}
                  </div>
                  <div className="bg-emerald-950/75 border border-emerald-400/60 rounded-xl p-2 text-emerald-200 font-black">
                    {t.jamAccuracyStat(hud.accuracyPct)}
                  </div>
                </div>

                <div className="w-full grid grid-cols-3 gap-1.5 text-[11px] [@media(max-height:450px)]:hidden">
                  <div className="bg-stone-950/80 border border-yellow-500/40 rounded-lg py-1.5 px-1 text-yellow-300 font-bold">
                    ★ {t.jamBreakdownPerfect}: {hud.perfectHits}
                  </div>
                  <div className="bg-stone-950/80 border border-emerald-500/40 rounded-lg py-1.5 px-1 text-emerald-300 font-bold">
                    ✓ {t.jamBreakdownGood}: {hud.goodHits}
                  </div>
                  <div className="bg-stone-950/80 border border-rose-500/40 rounded-lg py-1.5 px-1 text-rose-300 font-bold">
                    ✕ {t.jamBreakdownMisses}: {hud.misses}
                  </div>
                </div>

                <div className="w-full bg-emerald-950/80 border border-emerald-500/70 rounded-xl px-3 py-1.5 text-emerald-200 font-black text-xs sm:text-sm">
                  ✨ {t.trailPointsEarned(winBonusPoints)}
                </div>

                {/* Bilingual Cultural Insight (hidden on ultra-short landscape to protect CTA fit) */}
                <div className="w-full bg-stone-950/80 border border-amber-800/50 rounded-xl p-2.5 text-left text-xs space-y-1 [@media(max-height:450px)]:hidden">
                  <p className="text-amber-100 font-serif italic">
                    "{t.jamWinCulturalEs}"
                  </p>
                  <p className="text-stone-400">({t.jamWinCulturalEn})</p>
                </div>

                <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onExitToLaPaz}
                    autoFocus
                    className="w-full min-h-[48px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-black rounded-xl text-sm flex items-center justify-center gap-2 transition active:scale-95">
                    <ArrowLeft size={16} />
                    <span>{t.jamBackLaPazBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetJam}
                    className="w-full min-h-[48px] bg-stone-800 hover:bg-stone-700 border border-amber-500/50 text-amber-200 font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition active:scale-95">
                    <RotateCw size={16} />
                    <span>{t.jamPlayAgainBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* END-OF-SONG ENCORE / TRY AGAIN MODAL CARD (< 80% Accuracy, Short-Landscape Compact Safe) */}
        {hud.phase === 'FAIL' && (
          <div className="absolute inset-0 z-40 bg-black/75 overflow-y-auto touch-auto">
            <div className="min-h-full flex flex-col items-center p-4">
              <div className="m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-stone-900 border-2 border-amber-500 rounded-2xl p-5 [@media(max-height:450px)]:p-3 shadow-2xl flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 text-center">
                <div className="text-3xl [@media(max-height:450px)]:hidden">🎸🥁✨</div>
                <div>
                  <h2 className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-amber-300 font-serif leading-tight">
                    {t.jamFailTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-300 mt-1 line-clamp-2">
                    {t.jamFailDesc(passAccuracyPct)}
                  </p>
                </div>

                {/* Final Accuracy vs 80% Goal Bar */}
                <div className="w-full bg-stone-950/90 border border-amber-500/40 rounded-xl p-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-amber-300">
                      {t.jamAccuracyNeededStat(hud.accuracyPct, passAccuracyPct)}
                    </span>
                    <span className="text-stone-400">
                      {t.jamRoundsStat(hud.roundsCompleted, JAM_ROUNDS.length)}
                    </span>
                  </div>
                  <div className="relative w-full h-3 bg-stone-800 rounded-full overflow-hidden border border-stone-700">
                    <div
                      className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                      style={{width: `${Math.max(0, Math.min(100, hud.accuracyPct))}%`}}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-emerald-300 shadow-[0_0_6px_#34d399]"
                      style={{left: `${passAccuracyPct}%`}}
                    />
                  </div>
                </div>

                {/* Hits / Misses Breakdown */}
                <div className="w-full grid grid-cols-3 gap-1.5 text-[11px] [@media(max-height:450px)]:hidden">
                  <div className="bg-stone-950/80 border border-yellow-500/40 rounded-lg py-1.5 px-1 text-yellow-300 font-bold">
                    ★ {t.jamBreakdownPerfect}: {hud.perfectHits}
                  </div>
                  <div className="bg-stone-950/80 border border-emerald-500/40 rounded-lg py-1.5 px-1 text-emerald-300 font-bold">
                    ✓ {t.jamBreakdownGood}: {hud.goodHits}
                  </div>
                  <div className="bg-stone-950/80 border border-rose-500/40 rounded-lg py-1.5 px-1 text-rose-300 font-bold">
                    ✕ {t.jamBreakdownMisses}: {hud.misses}
                  </div>
                </div>

                <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={resetJam}
                    autoFocus
                    className="w-full min-h-[48px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-black rounded-xl text-sm flex items-center justify-center gap-2 transition active:scale-95">
                    <RotateCw size={16} />
                    <span>{t.jamTryAgainBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExitToLaPaz}
                    className="w-full min-h-[48px] bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-100 font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition active:scale-95">
                    <ArrowLeft size={16} />
                    <span>{t.jamBackLaPazBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
