// tslint:disable
/* eslint-disable */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCw, ArrowLeft, Trophy, Sparkles, Clock} from 'lucide-react';
import {getConfig} from './constants';
import {
  createFixedStepper,
  gameAudio,
  MenuOverlay,
  prepareCanvas,
} from './utils/helper';
import {
  SpriteActionConfig,
  SpriteAnimationState,
  SpriteRenderer,
} from './SpriteRenderer';
import {HoldButton, TouchState, approach} from './TouchControls';
import {TRANSLATIONS, UiLanguage} from './translations';

interface HorsebackTrailRunProps {
  assets: Record<string, HTMLImageElement | null>;
  uiLang: UiLanguage;
  showTouchControls: boolean;
  touchRef: React.MutableRefObject<TouchState>;
  assistOn: boolean;
  isPaused: boolean;
  onWin: (bonusPoints: number) => void;
  onExitToAntigua: () => void;
}

type ObstacleKind = 'short_puddle' | 'wide_puddle' | 'stray_dog';

interface TrailObstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  width: number;
  height: number;
  extraSpeed: number; // 0 for puddles, >0 for charging stray dogs
  splashed?: boolean;
  animState?: SpriteAnimationState;
}

interface TrailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface TrailHistorySample {
  worldX: number;
  jumpY: number;
  airborne: boolean;
}

type PacePhase = 'trot' | 'canter' | 'gallop';

interface HudSnapshot {
  timeRemaining: number;
  splashes: number;
  slowTimer: number;
  launchBeat: number; // >0 during 1.8s launch countdown, 0 once active
  goFlash: boolean;
  speedMultiplier: number;
  pacePhase: PacePhase;
  outcome: 'PLAYING' | 'WIN' | 'FAIL_DOG' | 'FAIL_SOAKED';
  timeSurvived: number;
}

const LOGICAL_W = 1376;
const LOGICAL_H = 768;
const GROUND_Y = 636;
const PLAYER_X = 460;
const XIMENA_X = 225;
const HORIZONTAL_SEPARATION = PLAYER_X - XIMENA_X;
const XIMENA_SHOUT_DURATION = 1.15;
const HORSE_DRAW_SIZE = 184; // 1:1 natural aspect ratio of 512x512 frame
const DOG_DRAW_SIZE = 114; // 1:1 natural aspect ratio of 512x512 frame

const CHESTNUT_CONFIG: Record<string, SpriteActionConfig> = {
  run: {
    imageUrl: 'horse_chestnut_quad_running',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 16,
    loop: true,
  },
  jump: {
    imageUrl: 'horse_chestnut_quad_jump',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 16,
    loop: false,
  },
};

const DAPPLE_CONFIG: Record<string, SpriteActionConfig> = {
  run: {
    imageUrl: 'horse_dapple_quad_running',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 16,
    loop: true,
  },
  jump: {
    imageUrl: 'horse_dapple_quad_jump',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 16,
    loop: false,
  },
};

const DOG_CONFIG: Record<string, SpriteActionConfig> = {
  run: {
    imageUrl: 'stray_dog_gray_quad_running',
    totalFrames: 16,
    frameWidth: 512,
    frameHeight: 512,
    fps: 16,
    loop: true,
  },
};

export const HorsebackTrailRun: React.FC<HorsebackTrailRunProps> = ({
  assets,
  uiLang,
  showTouchControls,
  touchRef,
  assistOn,
  isPaused,
  onWin,
  onExitToAntigua,
}) => {
  const t = TRANSLATIONS[uiLang];
  const trailDuration = (getConfig('trailDurationSeconds') as number) || 60;
  const baseSpeed = (getConfig('trailBaseSpeed') as number) || 420;
  const maxSpeed = (getConfig('trailMaxSpeed') as number) || 820;
  const slowMult = (getConfig('trailSlowMultiplier') as number) || 0.62;
  const slowDuration = (getConfig('trailSlowDuration') as number) || 5.0;
  const maxSplashes = (getConfig('trailMaxSplashes') as number) || 3;
  const winBonusPoints = (getConfig('trailWinBonusPoints') as number) || 150;
  const travelerSeatedAspect =
    (getConfig('assetRiderTravelerSeatedAspectRatio') as number) || 394 / 722;
  const ximenaSeatedAspect =
    (getConfig('assetRiderXimenaSeatedAspectRatio') as number) || 680 / 779;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  if (!stepperRef.current) {
    stepperRef.current = createFixedStepper(1000 / 60, 5);
  }

  const assetsRef = useRef(assets);
  assetsRef.current = assets;
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const onWinRef = useRef(onWin);
  onWinRef.current = onWin;

  // Sprite Renderers (instantiated once per entity in useRef)
  const chestnutRendererRef = useRef<SpriteRenderer | null>(null);
  const dappleRendererRef = useRef<SpriteRenderer | null>(null);
  const dogRendererRef = useRef<SpriteRenderer | null>(null);
  if (!chestnutRendererRef.current) {
    chestnutRendererRef.current = new SpriteRenderer(CHESTNUT_CONFIG);
  }
  if (!dappleRendererRef.current) {
    dappleRendererRef.current = new SpriteRenderer(DAPPLE_CONFIG);
  }
  if (!dogRendererRef.current) {
    dogRendererRef.current = new SpriteRenderer(DOG_CONFIG);
  }

  // Input refs (keyboard + canvas pointer + touch HoldButton)
  const keyJumpHeldRef = useRef(false);
  const pointerJumpHeldRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const prevJumpHeldRef = useRef(false);
  const jumpBufferRef = useRef(0);
  const lastXimenaVoiceMsRef = useRef(0);

  // Prime Web Speech voices & cancel any lingering speech on unmount/pause
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {}
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
    };
  }, []);

  useEffect(() => {
    if (isPaused && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }, [isPaused]);

  // Ximena's energetic "¡Salta!" Spanish voice callout (matches her Antigua cutscene voice profile)
  const speakXimenaSalta = useCallback(() => {
    if (isPausedRef.current || gameAudio.getMuteState()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const nowMs = performance.now();
    if (nowMs - lastXimenaVoiceMsRef.current < 650) return;
    lastXimenaVoiceMsRef.current = nowMs;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance('¡Salta!');
      utterance.lang = 'es-ES';
      utterance.pitch = 1.22; // Warm melodic Ximena voice profile (cutscene pitch 1.20)
      utterance.rate = 1.12; // Slightly energetic rate for a lively trail warning
      utterance.volume = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const esVoices = voices.filter(
        (v) => v.lang.startsWith('es') || v.lang.includes('es'),
      );
      if (esVoices.length > 0) {
        utterance.voice = esVoices[0];
        if (esVoices[0].lang) {
          utterance.lang = esVoices[0].lang;
        }
      }

      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore synthesis errors on restricted browsers
    }
  }, []);

  // React HUD snapshot (throttled ~15Hz or on state change to avoid 60fps re-renders)
  const [hud, setHud] = useState<HudSnapshot>({
    timeRemaining: trailDuration,
    splashes: 0,
    slowTimer: 0,
    launchBeat: 1.8,
    goFlash: false,
    speedMultiplier: 1.0,
    pacePhase: 'trot',
    outcome: 'PLAYING',
    timeSurvived: 0,
  });

  // High-frequency simulation state ref
  const simRef = useRef({
    outcome: 'PLAYING' as 'PLAYING' | 'WIN' | 'FAIL_DOG' | 'FAIL_SOAKED',
    launchBeat: 1.8,
    goFlashTimer: 0,
    timeRemaining: trailDuration,
    elapsed: 0,
    scrollDist: 0,
    bgScroll: 0,
    midScroll: 0,
    currentSpeed: baseSpeed,
    speedMultiplier: 1.0,
    pacePhase: 'trot' as PacePhase,
    splashes: 0,
    slowTimer: 0,
    shakeTimer: 0,
    shakeMag: 0,
    hoofTimer: 0,
    hoofBeatIndex: 0,
    dripTimer: 0,
    animTime: 0,
    hudSyncTimer: 0,
    winAwarded: false,

    // Lead horse (Player)
    playerJumpY: 0, // height above ground (>= 0)
    playerVy: 0, // upward velocity (positive = going up)
    playerAirborne: false,
    playerHoldTimer: 0,
    playerIsHoldingJump: false,
    coyoteTimer: 0,
    chestnutAnim: {
      currentAction: 'run',
      currentFrame: 0,
      timer: 0,
    } as SpriteAnimationState,

    // Companion horse (Ximena)
    ximenaJumpY: 0,
    ximenaVy: 0,
    ximenaAirborne: false,
    ximenaAutoJumpY: 0,
    ximenaAutoVy: 0,
    ximenaAutoAirborne: false,
    dappleAnim: {
      currentAction: 'run',
      currentFrame: 4,
      timer: 0,
    } as SpriteAnimationState,
    trailHistory: [] as TrailHistorySample[],

    // Obstacles & Spawner
    obstacles: [] as TrailObstacle[],
    nextObstacleId: 1,
    spawnCooldown: 1.15,
    ximenaShoutTimer: 0,
    pendingDogTimer: 0,
    lastObstacleKind: '' as '' | ObstacleKind,

    // Particles
    particles: [] as TrailParticle[],
  });

  const spawnParticles = useCallback(
    (
      x: number,
      y: number,
      count: number,
      colors: string[],
      speedMin: number,
      speedMax: number,
      upBias = 180,
      gravity = 720,
      sizeMin = 3,
      sizeMax = 7,
    ) => {
      const list = simRef.current.particles;
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI + Math.random() * Math.PI;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        list.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 10,
          vx: Math.cos(angle) * speed - 60,
          vy: Math.sin(angle) * speed - upBias * Math.random(),
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          gravity,
        });
      }
    },
    [],
  );

  const resetRun = useCallback(() => {
    const s = simRef.current;
    s.outcome = 'PLAYING';
    s.launchBeat = 1.8;
    s.goFlashTimer = 0;
    s.timeRemaining = trailDuration;
    s.elapsed = 0;
    s.scrollDist = 0;
    s.bgScroll = 0;
    s.midScroll = 0;
    s.currentSpeed = baseSpeed;
    s.speedMultiplier = 1.0;
    s.pacePhase = 'trot';
    s.splashes = 0;
    s.slowTimer = 0;
    s.shakeTimer = 0;
    s.shakeMag = 0;
    s.hoofTimer = 0;
    s.hoofBeatIndex = 0;
    s.dripTimer = 0;
    s.hudSyncTimer = 0;
    s.winAwarded = false;

    s.playerJumpY = 0;
    s.playerVy = 0;
    s.playerAirborne = false;
    s.playerHoldTimer = 0;
    s.playerIsHoldingJump = false;
    s.coyoteTimer = 0;
    s.chestnutAnim = {currentAction: 'run', currentFrame: 0, timer: 0};

    s.ximenaJumpY = 0;
    s.ximenaVy = 0;
    s.ximenaAirborne = false;
    s.ximenaAutoJumpY = 0;
    s.ximenaAutoVy = 0;
    s.ximenaAutoAirborne = false;
    s.dappleAnim = {currentAction: 'run', currentFrame: 4, timer: 0};
    s.trailHistory = [];

    s.obstacles = [];
    s.spawnCooldown = 1.05;
    s.ximenaShoutTimer = 0;
    s.pendingDogTimer = 0;
    s.lastObstacleKind = '';
    s.particles = [];

    keyJumpHeldRef.current = false;
    pointerJumpHeldRef.current = false;
    prevJumpHeldRef.current = false;
    jumpBufferRef.current = 0;
    lastXimenaVoiceMsRef.current = 0;
    touchRef.current.held.trailJump = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }

    setHud({
      timeRemaining: trailDuration,
      splashes: 0,
      slowTimer: 0,
      launchBeat: 1.8,
      goFlash: false,
      speedMultiplier: 1.0,
      pacePhase: 'trot',
      outcome: 'PLAYING',
      timeSurvived: 0,
    });
    gameAudio.playConfirmSelect();
  }, [baseSpeed, touchRef, trailDuration]);

  // Keyboard jump handlers (Space, ArrowUp, W)
  useEffect(() => {
    const isJumpKey = (e: KeyboardEvent) =>
      e.code === 'Space' ||
      e.key === ' ' ||
      e.code === 'ArrowUp' ||
      e.key === 'ArrowUp' ||
      e.code === 'KeyW' ||
      e.key === 'w' ||
      e.key === 'W';

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isJumpKey(e)) return;
      if (isPausedRef.current) return;
      if (simRef.current.outcome !== 'PLAYING') return;
      e.preventDefault();
      if (!e.repeat) {
        keyJumpHeldRef.current = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!isJumpKey(e)) return;
      keyJumpHeldRef.current = false;
    };

    const onBlur = () => {
      keyJumpHeldRef.current = false;
      pointerJumpHeldRef.current = false;
      activePointerIdRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Direct canvas tap/hold pointer handlers
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPausedRef.current || simRef.current.outcome !== 'PLAYING') return;
    activePointerIdRef.current = e.pointerId;
    if (e.currentTarget.isConnected) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    }
    pointerJumpHeldRef.current = true;
  };

  const handleCanvasPointerRelease = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ) => {
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    activePointerIdRef.current = null;
    pointerJumpHeldRef.current = false;
  };

  const syncHudNow = useCallback(() => {
    const s = simRef.current;
    setHud({
      timeRemaining: s.timeRemaining,
      splashes: s.splashes,
      slowTimer: s.slowTimer,
      launchBeat: s.launchBeat,
      goFlash: s.goFlashTimer > 0,
      speedMultiplier: s.speedMultiplier,
      pacePhase: s.pacePhase,
      outcome: s.outcome,
      timeSurvived: Math.min(trailDuration, s.elapsed),
    });
  }, [trailDuration]);

  // -------------------------------------------------------------
  // UPDATE STEP
  // -------------------------------------------------------------
  const update = (dt: number) => {
    if (isPausedRef.current) return;

    const s = simRef.current;
    s.animTime += dt;

    // Update particles always (so confetti & splash droplets finish gracefully on win/fail)
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const pt = s.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        s.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
    }

    if (s.shakeTimer > 0) {
      s.shakeTimer = Math.max(0, s.shakeTimer - dt);
    }

    if (s.outcome !== 'PLAYING') {
      // Gentle celebratory confetti during win
      if (s.outcome === 'WIN' && Math.random() < 0.16) {
        spawnParticles(
          PLAYER_X + (Math.random() - 0.5) * 500,
          180 + Math.random() * 140,
          3,
          ['#fbbf24', '#10b981', '#ec4899', '#38bdf8', '#ffffff'],
          40,
          140,
          60,
          240,
          4,
          8,
        );
      }
      return;
    }

    const usingTouch = touchRef.current.usingTouch;
    const jumpHeldNow =
      keyJumpHeldRef.current ||
      pointerJumpHeldRef.current ||
      Boolean(touchRef.current.held.trailJump);
    const jumpJustPressed = jumpHeldNow && !prevJumpHeldRef.current;
    prevJumpHeldRef.current = jumpHeldNow;

    // 1.8s Launch Countdown Beat (freezes timer, hazards & damage until GO; allows early start after 0.55s on jump)
    if (s.launchBeat > 0) {
      s.launchBeat = Math.max(0, s.launchBeat - dt);
      if (jumpJustPressed && s.launchBeat < 1.25) {
        s.launchBeat = 0;
      }
      // Warm-up trot animation
      s.bgScroll += baseSpeed * 0.22 * dt;
      s.midScroll += baseSpeed * 0.45 * dt;
      s.scrollDist += baseSpeed * 0.55 * dt;
      if (chestnutRendererRef.current) {
        s.chestnutAnim = chestnutRendererRef.current.getNextState(
          s.chestnutAnim,
          dt * 0.75,
        );
      }
      if (dappleRendererRef.current) {
        s.dappleAnim = dappleRendererRef.current.getNextState(
          s.dappleAnim,
          dt * 0.75,
        );
      }
      if (s.launchBeat === 0) {
        s.goFlashTimer = 0.65;
        gameAudio.playPowerupChime();
      }
      s.hudSyncTimer += dt;
      if (s.hudSyncTimer >= 0.08 || s.launchBeat === 0) {
        s.hudSyncTimer = 0;
        syncHudNow();
      }
      return;
    }

    if (s.goFlashTimer > 0) {
      s.goFlashTimer = Math.max(0, s.goFlashTimer - dt);
    }

    // 3-Phase Speed Escalation across 60 seconds (1.0x Trot -> 1.25x-1.60x Canter -> 1.60x-1.95x Full Gallop!)
    s.elapsed += dt;
    s.timeRemaining = Math.max(0, trailDuration - s.elapsed);
    const maxMultiplier = Math.max(1.85, maxSpeed / Math.max(1, baseSpeed));
    let speedMultiplier = 1.0;
    let pacePhase: PacePhase = 'trot';
    if (s.elapsed < 18) {
      // Phase 1: Trot / Warm-up (0-18s: 1.00x -> 1.25x)
      const u = s.elapsed / 18;
      speedMultiplier = 1.0 + 0.25 * u;
      pacePhase = 'trot';
    } else if (s.elapsed < 40) {
      // Phase 2: Canter / Brisk Pace (18-40s: 1.25x -> 1.60x)
      const u = (s.elapsed - 18) / 22;
      speedMultiplier = 1.25 + 0.35 * u;
      pacePhase = 'canter';
    } else {
      // Phase 3: Full Gallop / Final Sprint (40-60s: 1.60x -> ~1.95x)
      const u = Math.min(1, (s.elapsed - 40) / Math.max(1, trailDuration - 40));
      speedMultiplier = 1.6 + (maxMultiplier - 1.6) * Math.pow(u, 0.92);
      pacePhase = 'gallop';
    }
    s.speedMultiplier = speedMultiplier;
    s.pacePhase = pacePhase;

    if (s.slowTimer > 0) {
      s.slowTimer = Math.max(0, s.slowTimer - dt);
    }
    const isSoaked = s.slowTimer > 0;
    const assistSpeedFactor = assistOnRef.current ? 0.92 : 1.0;
    const targetSpeed =
      baseSpeed *
      speedMultiplier *
      (isSoaked ? slowMult : 1.0) *
      assistSpeedFactor;
    s.currentSpeed = approach(s.currentSpeed, targetSpeed, 7.5, dt);

    // Scroll terrain & parallax synchronized to current ramped speed
    s.scrollDist += s.currentSpeed * dt;
    s.bgScroll += s.currentSpeed * 0.26 * dt;
    s.midScroll += s.currentSpeed * 0.54 * dt;

    // Horse gallop animation tempo scales briskly with current speed
    const gallopTempo = isSoaked
      ? Math.max(0.65, slowMult * (0.95 + (speedMultiplier - 1) * 0.5))
      : 0.96 + (speedMultiplier - 1) * 0.92;

    // Rhythmic 4-beat galloping hoofbeat SFX strictly while GROUNDED (immediately pauses mid-jump!)
    const FOUR_BEAT_WEIGHTS = [0.19, 0.21, 0.24, 0.36];
    if (!s.playerAirborne && s.playerJumpY <= 0.5) {
      const strideCycleSec = isSoaked
        ? 0.76
        : Math.max(0.31, 0.62 / Math.pow(speedMultiplier, 0.78));
      const beatInterval = strideCycleSec * FOUR_BEAT_WEIGHTS[s.hoofBeatIndex];
      s.hoofTimer += dt;
      if (s.hoofTimer >= beatInterval) {
        s.hoofTimer = Math.min(s.hoofTimer - beatInterval, beatInterval * 0.5);
        gameAudio.playGallopHoof(s.hoofBeatIndex, isSoaked, speedMultiplier);
        // Kick trail dust on primary hoof strikes
        if (s.hoofBeatIndex === 0 || s.hoofBeatIndex === 2) {
          spawnParticles(
            PLAYER_X - 28,
            GROUND_Y - 2,
            s.pacePhase === 'gallop' ? 3 : 2,
            isSoaked
              ? ['#38bdf8', '#7dd3fc', '#92400e']
              : ['#b45309', '#d97706', '#fde68a'],
            35,
            85 + (speedMultiplier - 1) * 65,
            45,
            360,
            3,
            5,
          );
        }
        s.hoofBeatIndex = (s.hoofBeatIndex + 1) % 4;
      }
    } else {
      // Immediately silence/pause hoofbeats while horse is airborne
      s.hoofTimer = 0;
    }

    // Dripping water droplets while slowed/soaked
    if (isSoaked) {
      s.dripTimer += dt;
      if (s.dripTimer >= 0.11) {
        s.dripTimer = 0;
        spawnParticles(
          PLAYER_X + (Math.random() - 0.5) * 65,
          GROUND_Y - s.playerJumpY - 58,
          2,
          ['#38bdf8', '#60a5fa', '#bae6fd'],
          15,
          45,
          10,
          520,
          3,
          5,
        );
      }
    }

    // -------------------------------------------------------------
    // TAP vs. HOLD VARIABLE JUMP PHYSICS
    // -------------------------------------------------------------
    const coyoteWindow = usingTouch ? 0.115 : 0.08;
    const bufferWindow = usingTouch ? 0.145 : 0.105;

    if (!s.playerAirborne) {
      s.coyoteTimer = coyoteWindow;
    } else {
      s.coyoteTimer = Math.max(0, s.coyoteTimer - dt);
    }

    if (jumpJustPressed) {
      jumpBufferRef.current = bufferWindow;
    } else {
      jumpBufferRef.current = Math.max(0, jumpBufferRef.current - dt);
    }

    // Initiate Jump
    if (jumpBufferRef.current > 0 && s.coyoteTimer > 0) {
      jumpBufferRef.current = 0;
      s.coyoteTimer = 0;
      s.playerAirborne = true;
      s.hoofTimer = 0;
      s.playerVy = isSoaked ? 612 : 640; // positive = upward (kept generous even when soaked)
      s.playerHoldTimer = 0;
      s.playerIsHoldingJump = jumpHeldNow;
      s.chestnutAnim = {currentAction: 'jump', currentFrame: 0, timer: 0};
      gameAudio.playHorseJump(false);

      // Takeoff dirt puff
      spawnParticles(
        PLAYER_X - 10,
        GROUND_Y - 4,
        8,
        ['#92400e', '#d97706', '#fef3c7'],
        65,
        150,
        90,
        460,
        4,
        7,
      );
    }

    // Update Airborne Physics
    if (s.playerAirborne) {
      const MAX_HOLD_TIME = 0.34;
      const BASE_GRAVITY = 2080;
      const HOLD_GRAVITY = 670;
      const RELEASE_GRAVITY = 3150;

      if (!jumpHeldNow) {
        s.playerIsHoldingJump = false;
      }

      let grav = BASE_GRAVITY;
      if (s.playerIsHoldingJump && s.playerHoldTimer < MAX_HOLD_TIME && s.playerVy > -40) {
        // Holding extends hang-time / sustained upward arc for wide puddles!
        grav = HOLD_GRAVITY;
        s.playerHoldTimer += dt;
        // Play subtle extra whoosh on entering sustained hold
        if (s.playerHoldTimer >= 0.13 && s.playerHoldTimer - dt < 0.13) {
          gameAudio.playHorseJump(true);
        }
      } else if (!s.playerIsHoldingJump && s.playerVy > 180) {
        // Quick tap release cuts apex cleanly for brisk short hops!
        grav = RELEASE_GRAVITY;
      }

      s.playerVy -= grav * dt;
      s.playerJumpY += s.playerVy * dt;

      if (s.playerJumpY <= 0) {
        s.playerJumpY = 0;
        s.playerVy = 0;
        s.playerAirborne = false;
        s.playerIsHoldingJump = false;
        s.hoofBeatIndex = 0;
        s.hoofTimer = 0;
        s.chestnutAnim = {currentAction: 'run', currentFrame: 0, timer: 0};
        gameAudio.playHorseLandingThud(isSoaked);

        // Snappy landing dust puffs
        spawnParticles(
          PLAYER_X,
          GROUND_Y - 2,
          10,
          ['#78350f', '#b45309', '#fde68a'],
          70,
          170,
          80,
          520,
          4,
          7,
        );
      }
    }

    // Advance lead horse sprite animation synchronized to current speed
    if (chestnutRendererRef.current) {
      const animRate = s.playerAirborne
        ? 1.1 + (speedMultiplier - 1) * 0.28
        : gallopTempo;
      s.chestnutAnim = chestnutRendererRef.current.getNextState(
        s.chestnutAnim,
        dt * animRate,
      );
    }

    // -------------------------------------------------------------
    // COMPANION MIRRORING QUEUE (Dynamic delay = HORIZONTAL_SEPARATION / currentSpeed)
    // -------------------------------------------------------------
    const playerWorldX = s.scrollDist + PLAYER_X;
    s.trailHistory.push({
      worldX: playerWorldX,
      jumpY: s.playerJumpY,
      airborne: s.playerAirborne,
    });
    // Dynamically match horizontalSeparation / currentSpeed (with tiny 28ms smoothing-lag compensation)
    const mirrorDelaySec = HORIZONTAL_SEPARATION / Math.max(180, s.currentSpeed);
    const dynamicOffsetPx = Math.max(
      0,
      (mirrorDelaySec - 0.028) * s.currentSpeed,
    );
    const ximenaLookupWorldX = playerWorldX - dynamicOffsetPx;

    // Trim old history far behind Ximena
    while (
      s.trailHistory.length > 2 &&
      s.trailHistory[1].worldX < ximenaLookupWorldX - 80
    ) {
      s.trailHistory.shift();
    }

    // Interpolate Ximena's mirrored trajectory at exact speed-adjusted worldX
    let mirroredY = 0;
    let mirroredAirborne = false;
    for (let i = 0; i < s.trailHistory.length - 1; i++) {
      const a = s.trailHistory[i];
      const b = s.trailHistory[i + 1];
      if (ximenaLookupWorldX >= a.worldX && ximenaLookupWorldX <= b.worldX) {
        const span = Math.max(0.001, b.worldX - a.worldX);
        const f = (ximenaLookupWorldX - a.worldX) / span;
        mirroredY = a.jumpY + (b.jumpY - a.jumpY) * f;
        mirroredAirborne = a.airborne || b.airborne;
        break;
      }
    }

    // Reflexive dog-vault for Ximena scaled to charging dog approach velocity
    if (!s.ximenaAutoAirborne && mirroredY < 20) {
      for (const obs of s.obstacles) {
        if (obs.kind === 'stray_dog') {
          const dogApproachSpeed = s.currentSpeed + obs.extraSpeed;
          const vaultLookahead = Math.max(115, dogApproachSpeed * 0.22);
          if (obs.x > XIMENA_X + 20 && obs.x < XIMENA_X + vaultLookahead) {
            s.ximenaAutoAirborne = true;
            s.ximenaAutoVy = 605;
            break;
          }
        }
      }
    }
    if (s.ximenaAutoAirborne) {
      s.ximenaAutoVy -= 2100 * dt;
      s.ximenaAutoJumpY += s.ximenaAutoVy * dt;
      if (s.ximenaAutoJumpY <= 0) {
        s.ximenaAutoJumpY = 0;
        s.ximenaAutoVy = 0;
        s.ximenaAutoAirborne = false;
      }
    }

    const wasXimenaAirborne = s.ximenaAirborne;
    const prevXimenaY = s.ximenaJumpY;
    const targetXimenaY = Math.max(mirroredY, s.ximenaAutoJumpY);
    const ximenaTrackRate = 34 + (speedMultiplier - 1) * 16;
    s.ximenaJumpY = approach(s.ximenaJumpY, targetXimenaY, ximenaTrackRate, dt);
    s.ximenaVy = (s.ximenaJumpY - prevXimenaY) / Math.max(0.001, dt);
    s.ximenaAirborne = mirroredAirborne || s.ximenaAutoAirborne || s.ximenaJumpY > 6;

    if (s.ximenaAirborne && !wasXimenaAirborne) {
      s.dappleAnim = {currentAction: 'jump', currentFrame: 0, timer: 0};
      spawnParticles(
        XIMENA_X - 8,
        GROUND_Y - 2,
        6,
        ['#92400e', '#d97706', '#fef3c7'],
        50,
        120,
        75,
        450,
        3,
        6,
      );
    } else if (!s.ximenaAirborne && wasXimenaAirborne) {
      s.dappleAnim = {currentAction: 'run', currentFrame: 0, timer: 0};
      spawnParticles(
        XIMENA_X,
        GROUND_Y - 2,
        7,
        ['#78350f', '#d97706', '#fde68a'],
        55,
        130,
        70,
        500,
        3,
        6,
      );
    }

    if (dappleRendererRef.current) {
      const xAnimRate = s.ximenaAirborne
        ? 1.1 + (speedMultiplier - 1) * 0.28
        : gallopTempo;
      s.dappleAnim = dappleRendererRef.current.getNextState(
        s.dappleAnim,
        dt * xAnimRate,
      );
    }

    // -------------------------------------------------------------
    // ESCALATING YET 100% FAIR OBSTACLE SPAWNER (Scales across Trot/Canter/Gallop; stops final 3.2s)
    // -------------------------------------------------------------
    if (s.ximenaShoutTimer > 0) {
      s.ximenaShoutTimer = Math.max(0, s.ximenaShoutTimer - dt);
    }

    const computeDogChargeExtra = () =>
      (195 + (speedMultiplier - 1) * 155) * (assistOnRef.current ? 0.86 : 1.0);

    if (s.pendingDogTimer > 0) {
      s.pendingDogTimer -= dt;
      if (s.pendingDogTimer <= 0) {
        s.obstacles.push({
          id: s.nextObstacleId++,
          kind: 'stray_dog',
          x: LOGICAL_W + 70,
          width: DOG_DRAW_SIZE,
          height: DOG_DRAW_SIZE,
          extraSpeed: computeDogChargeExtra(),
          animState: {currentAction: 'run', currentFrame: 0, timer: 0},
        });
        // Dog bark SFX as the charging dog enters the trail (right after Ximena's "¡Salta!")
        gameAudio.playDogBark();
      }
    }

    if (s.timeRemaining > 3.2) {
      s.spawnCooldown -= dt;
      if (s.spawnCooldown <= 0 && s.pendingDogTimer <= 0) {
        // Choose next hazard tuned to each escalation phase
        let kind: ObstacleKind;
        const r = Math.random();
        if (s.elapsed < 6.0) {
          // Warm-up opening: short puddle -> wide puddle -> short puddle
          kind = s.nextObstacleId === 2 ? 'wide_puddle' : 'short_puddle';
        } else if (s.elapsed < 18) {
          // Phase 1 (Trot): clean mix introducing all 3 hazards
          kind = r < 0.44 ? 'short_puddle' : r < 0.74 ? 'wide_puddle' : 'stray_dog';
        } else if (s.elapsed < 40) {
          // Phase 2 (Canter): more wide puddles & charging dogs for brisk rhythm
          kind = r < 0.28 ? 'short_puddle' : r < 0.64 ? 'wide_puddle' : 'stray_dog';
        } else {
          // Phase 3 (Full Gallop!): intense rhythm of wide puddles & swift charging dogs
          kind = r < 0.22 ? 'short_puddle' : r < 0.58 ? 'wide_puddle' : 'stray_dog';
        }

        // Prevent two consecutive stray dogs unless separated cleanly
        if (kind === 'stray_dog' && s.lastObstacleKind === 'stray_dog') {
          kind = Math.random() < 0.45 ? 'short_puddle' : 'wide_puddle';
        }

        const effectiveSpeed = Math.max(240, s.currentSpeed);

        // Fairness guard: ensure a faster charging dog never overtakes an active puddle right as the horse lands!
        let deferSpawn = false;
        if (kind === 'stray_dog' && s.obstacles.length > 0) {
          const rightmost = s.obstacles[s.obstacles.length - 1];
          if (rightmost.kind !== 'stray_dog') {
            const prevTailEta =
              Math.max(0, rightmost.x + rightmost.width - PLAYER_X) /
              effectiveSpeed;
            const dogTotalSpeed = effectiveSpeed + computeDogChargeExtra();
            const newDogEta =
              0.24 + (LOGICAL_W + 70 - PLAYER_X) / Math.max(260, dogTotalSpeed);
            const neededLandingClearance =
              rightmost.kind === 'wide_puddle' ? 0.85 : 0.62;
            if (newDogEta < prevTailEta + neededLandingClearance) {
              // Defer slightly so the dog arrives cleanly after the player lands!
              s.spawnCooldown = Math.min(
                0.55,
                prevTailEta + neededLandingClearance - newDogEta + 0.08,
              );
              deferSpawn = true;
            }
          }
        }

        const soakedPad = isSoaked ? 1.2 : 1.0;
        if (!deferSpawn) {
          s.lastObstacleKind = kind;
        }

        if (deferSpawn) {
          // Wait until deferred cooldown expires; continue updating obstacles normally below
        } else if (kind === 'stray_dog') {
          // Ximena immediately calls out "¡Salta!" (speech bubble + Spanish voice) right as the dog approaches
          s.ximenaShoutTimer = XIMENA_SHOUT_DURATION;
          s.pendingDogTimer = s.pacePhase === 'gallop' ? 0.22 : 0.27;
          speakXimenaSalta();

          // Fair recovery time after a dog vault (tightens from Trot -> Gallop while keeping generous land-and-jump time)
          const phaseRecovery =
            s.pacePhase === 'trot'
              ? 1.56
              : s.pacePhase === 'canter'
                ? 1.32
                : 1.12;
          s.spawnCooldown =
            (phaseRecovery + Math.random() * 0.2) * soakedPad;
        } else if (kind === 'wide_puddle') {
          // Wide puddles stay clearable even while soaked, growing slightly in fast phases
          const w = isSoaked
            ? 202 + Math.floor(Math.random() * 20)
            : s.pacePhase === 'gallop'
              ? 226 + Math.floor(Math.random() * 34)
              : 212 + Math.floor(Math.random() * 28);
          s.obstacles.push({
            id: s.nextObstacleId++,
            kind: 'wide_puddle',
            x: LOGICAL_W + 80,
            width: w,
            height: 28,
            extraSpeed: 0,
            splashed: false,
          });
          // Scale minimum recovery gap proportionally with current speed so horse always lands & can re-jump cleanly
          const holdJumpTime = 0.96;
          const puddlePassTime = w / effectiveSpeed;
          const landingRunwaySec =
            s.pacePhase === 'trot'
              ? 0.66
              : s.pacePhase === 'canter'
                ? 0.52
                : 0.42;
          const baseCooldown =
            Math.max(holdJumpTime, puddlePassTime + 0.35) + landingRunwaySec;
          s.spawnCooldown = Math.min(
            2.45,
            Math.max(
              1.32,
              (baseCooldown + Math.random() * 0.18) * soakedPad,
            ),
          );
        } else {
          const w = 108 + Math.floor(Math.random() * 24); // 108..132px
          s.obstacles.push({
            id: s.nextObstacleId++,
            kind: 'short_puddle',
            x: LOGICAL_W + 80,
            width: w,
            height: 24,
            extraSpeed: 0,
            splashed: false,
          });
          // Scale hop recovery gap proportionally with current speed (brisker in Gallop, always 100% land-and-jumpable)
          const hopAirTime = 0.52;
          const puddlePassTime = w / effectiveSpeed;
          const landingRunwaySec =
            s.pacePhase === 'trot'
              ? 0.72
              : s.pacePhase === 'canter'
                ? 0.52
                : 0.38;
          const baseCooldown =
            Math.max(hopAirTime, puddlePassTime + 0.25) + landingRunwaySec;
          s.spawnCooldown = Math.min(
            2.15,
            Math.max(
              0.94,
              (baseCooldown + Math.random() * 0.2) * soakedPad,
            ),
          );
        }
      }
    }

    // -------------------------------------------------------------
    // UPDATE OBSTACLES & FAIR FORGIVING COLLISIONS
    // -------------------------------------------------------------
    // Lead horse fair inner hitbox (hooves & chest, slightly shrunk inside sprite)
    const horseHitLeft = PLAYER_X - 30;
    const horseHitRight = PLAYER_X + 34;
    const horseFeetY = GROUND_Y - s.playerJumpY;
    const horseTopY = horseFeetY - 76;

    for (let i = s.obstacles.length - 1; i >= 0; i--) {
      const obs = s.obstacles[i];
      obs.x -= (s.currentSpeed + obs.extraSpeed) * dt;

      if (obs.kind === 'stray_dog' && obs.animState && dogRendererRef.current) {
        obs.animState = dogRendererRef.current.getNextState(
          obs.animState,
          dt * (1.12 * speedMultiplier),
        );
      }

      if (obs.x + obs.width < -180) {
        s.obstacles.splice(i, 1);
        continue;
      }

      if (obs.kind === 'stray_dog') {
        // Fair shrunk inner dog hitbox so narrow vaults over the dog feel heroic
        const marginX = assistOnRef.current ? 30 : 24;
        const dogLeft = obs.x + marginX;
        const dogRight = obs.x + obs.width - marginX;
        const dogTop = GROUND_Y - (assistOnRef.current ? 46 : 52);

        if (
          horseHitRight > dogLeft &&
          horseHitLeft < dogRight &&
          horseFeetY > dogTop &&
          horseTopY < GROUND_Y
        ) {
          // Stray dog collision -> immediate end of run!
          s.outcome = 'FAIL_DOG';
          s.shakeTimer = 0.45;
          s.shakeMag = 14;
          gameAudio.playDogBark();
          gameAudio.playMeleePunch();
          gameAudio.playDefeatMotif();
          spawnParticles(
            PLAYER_X + 20,
            GROUND_Y - 35,
            24,
            ['#ef4444', '#fbbf24', '#ffffff', '#78716c'],
            90,
            260,
            150,
            600,
            4,
            8,
          );
          syncHudNow();
          return;
        }
      } else if (!obs.splashed) {
        // Puddle collision: only registers when hooves are near ground level (jumpY < 16)
        const edgePad = Math.max(18, obs.width * 0.14);
        const pudLeft = obs.x + edgePad;
        const pudRight = obs.x + obs.width - edgePad;

        if (
          s.playerJumpY < 16 &&
          horseHitRight > pudLeft &&
          horseHitLeft < pudRight
        ) {
          obs.splashed = true;
          s.splashes += 1;
          s.shakeTimer = 0.24;
          s.shakeMag = 8;
          gameAudio.playHorsePuddleSplashAndSnort();

          // Big blue water splash burst!
          spawnParticles(
            PLAYER_X + 10,
            GROUND_Y - 6,
            26,
            ['#38bdf8', '#0284c7', '#bae6fd', '#ffffff', '#1d4ed8'],
            80,
            240,
            210,
            720,
            4,
            8,
          );

          if (s.splashes >= maxSplashes) {
            // 3rd splash immediately ends the run!
            s.outcome = 'FAIL_SOAKED';
            gameAudio.playTrailFail();
            gameAudio.playDefeatMotif();
            syncHudNow();
            return;
          } else {
            // Splashes 1 and 2 trigger 5-second slow-down penalty!
            s.slowTimer = slowDuration;
            syncHudNow();
          }
        }
      }
    }

    // -------------------------------------------------------------
    // 60-SECOND ARRIVAL AT CERRO DE LA CRUZ (WIN!)
    // -------------------------------------------------------------
    if (s.timeRemaining <= 0) {
      s.outcome = 'WIN';
      s.timeRemaining = 0;
      s.playerJumpY = 0;
      s.playerAirborne = false;
      s.ximenaJumpY = 0;
      s.ximenaAirborne = false;
      gameAudio.playVictoryFanfare();
      gameAudio.playLevelUpStinger();
      spawnParticles(
        PLAYER_X,
        GROUND_Y - 120,
        45,
        ['#fbbf24', '#10b981', '#ec4899', '#38bdf8', '#ffffff'],
        90,
        290,
        210,
        420,
        5,
        9,
      );
      if (!s.winAwarded) {
        s.winAwarded = true;
        onWinRef.current(winBonusPoints);
      }
      syncHudNow();
      return;
    }

    // Periodic HUD sync (~15Hz)
    s.hudSyncTimer += dt;
    if (s.hudSyncTimer >= 0.065) {
      s.hudSyncTimer = 0;
      syncHudNow();
    }
  };

  // -------------------------------------------------------------
  // PIXEL-ART RENDERING HELPERS
  // -------------------------------------------------------------
  const drawPuddle = (
    ctx: CanvasRenderingContext2D,
    obs: TrailObstacle,
    animTime: number,
  ) => {
    const x = Math.round(obs.x);
    const y = GROUND_Y - 10;
    const w = Math.round(obs.width);
    const h = obs.kind === 'wide_puddle' ? 28 : 22;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Dark muddy rim
    ctx.fillStyle = '#5c3a21';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + 6, w / 2 + 6, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wet mud edge
    ctx.fillStyle = '#3f2614';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + 5, w / 2 + 2, h * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep cobalt water base
    ctx.fillStyle = obs.kind === 'wide_puddle' ? '#1e40af' : '#1d4ed8';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + 4, w / 2 - 2, h * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bright sky-blue highland rain puddle surface
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + 2, w / 2 - 8, h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated 16-bit pixel shimmer highlights
    const shimmer = Math.floor(animTime * 6) % 2 === 0 ? 0 : 6;
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(x + 22 + shimmer, y - 1, Math.min(28, w * 0.2), 3);
    ctx.fillRect(x + w * 0.52 - shimmer, y + 4, Math.min(34, w * 0.24), 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 26 + shimmer, y - 1, 10, 2);

    // Extra ripples & length cues on wide puddles so players spot them early!
    if (obs.kind === 'wide_puddle') {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(x + w * 0.34 + shimmer, y - 3, 18, 2);
      ctx.fillRect(x + w * 0.74 - shimmer, y + 1, 20, 2);
      // Animated raindrop ring
      const ringPhase = (animTime * 2.2 + obs.id * 0.7) % 1;
      ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - ringPhase) * 0.85})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(
        x + w * 0.5,
        y + 2,
        Math.max(2, ringPhase * 22),
        Math.max(1, ringPhase * 6),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    ctx.restore();
  };

  const computeHorseSaddleMotion = (
    horseAnim: SpriteAnimationState,
    airborne: boolean,
    vy: number,
    speedMult: number,
  ) => {
    const gallopPhase = (horseAnim.currentFrame / 16) * Math.PI * 2;
    let bounceY = 0;
    let shiftX = 0;
    let pitchRad = 0;

    if (!airborne) {
      // Sync subtle 1-3px vertical saddle bounce & natural stride rock directly to the 16-frame gallop cycle
      bounceY = Math.sin(gallopPhase - 0.65) * 2.4;
      shiftX = Math.cos(gallopPhase) * 1.1;
      const sprintLean = Math.min(0.055, Math.max(0, (speedMult - 1.1) * 0.06));
      pitchRad = sprintLean + Math.sin(gallopPhase) * 0.018;
    } else {
      // Equestrian jump pitch around saddle pivot: lean forward on takeoff/ascent, level at apex, settle on landing
      const jumpProgress = Math.min(1, horseAnim.currentFrame / 15);
      bounceY = -Math.sin(jumpProgress * Math.PI) * 3.0;
      shiftX = 1.5 - jumpProgress * 2.0;
      const clampedVy = Math.max(-700, Math.min(700, vy));
      if (clampedVy > 40) {
        pitchRad = 0.05 + (clampedVy / 700) * 0.095; // forward two-point lean on takeoff/ascent
      } else if (clampedVy > -120) {
        pitchRad = 0.035; // smooth level crest over apex
      } else {
        pitchRad = Math.max(-0.04, 0.02 + (clampedVy / 700) * 0.05); // absorb landing upright
      }
    }
    return {bounceY, shiftX, pitchRad, gallopPhase};
  };

  const drawSeatedRider = (
    ctx: CanvasRenderingContext2D,
    riderKey: 'rider_traveler_seated' | 'rider_ximena_seated',
    horseCenterX: number,
    horseGroundY: number,
    jumpY: number,
    airborne: boolean,
    vy: number,
    horseAnim: SpriteAnimationState,
    speedMult: number,
    isXimena: boolean,
  ) => {
    const img = assetsRef.current[riderKey];
    const {bounceY, shiftX, pitchRad, gallopPhase} = computeHorseSaddleMotion(
      horseAnim,
      airborne,
      vy,
      speedMult,
    );

    // Anchor deeply and squarely into the horse's leather saddle dip pocket
    const saddleX = Math.round(horseCenterX - (isXimena ? 11 : 13) + shiftX);
    const saddleY = Math.round(
      horseGroundY - jumpY - (isXimena ? 94 : 93) + bounceY,
    );

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Rider dimensions & local outstretched hand anchor (relative to saddle pivot)
    let handLocalX = 23;
    let handLocalY = -18;
    const hasLoadedSprite = Boolean(
      img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0,
    );

    ctx.save();
    ctx.translate(saddleX, saddleY);
    ctx.rotate(pitchRad);

    if (hasLoadedSprite && img) {
      const naturalAspect =
        img.naturalWidth / img.naturalHeight ||
        (isXimena ? ximenaSeatedAspect : travelerSeatedAspect);

      if (!isXimena) {
        // rider_traveler_seated (394x722): isolated seated traveler with zero cropping, strict natural aspect ratio
        const drawH = 95;
        const drawW = Math.round(drawH * naturalAspect);
        // Seat pocket sits at (46% width, 68% height) so hips rest in chestnut's maroon saddle & boots hug the flank
        const localX = -Math.round(drawW * 0.46);
        const localY = -Math.round(drawH * 0.68);
        ctx.drawImage(
          img,
          0,
          0,
          img.naturalWidth,
          img.naturalHeight,
          localX,
          localY,
          drawW,
          drawH,
        );
        // Outstretched front hand sits at (90% width, 49% height)
        handLocalX = localX + drawW * 0.9;
        handLocalY = localY + drawH * 0.49;
      } else {
        // rider_ximena_seated (680x779): full tightly-cropped sprite with built-in reins & stirrup, strict natural aspect ratio
        const drawH = 94;
        const drawW = Math.round(drawH * naturalAspect);
        // Seat pocket sits at (38% width, 63% height) so corte skirt & riding boot hug the dapple horse's barrel
        const localX = -Math.round(drawW * 0.38);
        const localY = -Math.round(drawH * 0.63);
        ctx.drawImage(
          img,
          0,
          0,
          img.naturalWidth,
          img.naturalHeight,
          localX,
          localY,
          drawW,
          drawH,
        );
      }
    } else {
      // Crisp 16-bit fallback seated rider silhouette (only when image asset has not loaded)
      ctx.fillStyle = isXimena ? '#059669' : '#d6b68a';
      ctx.fillRect(-10, -34, 20, 30);
      ctx.fillStyle = isXimena ? '#c68642' : '#8d5524';
      ctx.fillRect(-7, -48, 14, 14);
      ctx.fillStyle = '#5c2d0c';
      ctx.fillRect(-4, -2, 10, 26);
    }

    ctx.restore();

    // Single razor-clean 1.5px dark-leather rein line for the traveler only
    // (Ximena's sprite already includes pixel-art reins in her hands, so we draw zero extra rein layers on her)
    if (!isXimena) {
      const cosP = Math.cos(pitchRad);
      const sinP = Math.sin(pitchRad);
      const handWorldX = saddleX + handLocalX * cosP - handLocalY * sinP;
      const handWorldY = saddleY + handLocalX * sinP + handLocalY * cosP;

      let bridleX: number;
      let bridleY: number;
      if (!airborne) {
        bridleX = horseCenterX + 55 + Math.sin(gallopPhase) * 2.0;
        bridleY = horseGroundY - jumpY - 108 + Math.cos(gallopPhase) * 2.0;
      } else {
        const jumpNorm = Math.min(1, horseAnim.currentFrame / 15);
        bridleX = horseCenterX + 46 + jumpNorm * 10;
        bridleY = horseGroundY - jumpY - 122 + jumpNorm * 16;
      }

      const midX = (handWorldX + bridleX) * 0.5 + 1;
      const midY = Math.max(handWorldY, bridleY) + (airborne ? 3 : 5);

      ctx.strokeStyle = '#3b1c0a';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.round(handWorldX), Math.round(handWorldY));
      ctx.quadraticCurveTo(
        Math.round(midX),
        Math.round(midY),
        Math.round(bridleX),
        Math.round(bridleY),
      );
      ctx.stroke();
    }

    ctx.restore();
  };

  const drawCerroDeLaCruzMonument = (
    ctx: CanvasRenderingContext2D,
    monumentX: number,
  ) => {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const baseY = GROUND_Y - 76;

    // Scenic cobblestone overlook plaza apron
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(monumentX - 90, baseY + 58, 340, 28);
    ctx.fillStyle = '#78716c';
    for (let cx = monumentX - 84; cx < monumentX + 240; cx += 24) {
      ctx.fillRect(cx, baseY + 62, 18, 6);
      ctx.fillRect(cx + 10, baseY + 72, 18, 6);
    }

    // Colonial stone retaining balustrade
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(monumentX - 70, baseY + 24, 280, 34);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(monumentX - 74, baseY + 20, 288, 7);

    // Iconic Stone Cross of Cerro de la Cruz!
    const crossX = monumentX + 70;
    // Pedestal
    ctx.fillStyle = '#57534e';
    ctx.fillRect(crossX - 38, baseY - 26, 76, 50);
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(crossX - 32, baseY - 22, 64, 42);
    // Vertical stone shaft
    ctx.fillStyle = '#78716c';
    ctx.fillRect(crossX - 15, baseY - 196, 30, 174);
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(crossX - 11, baseY - 192, 14, 168);
    // Crossbar
    ctx.fillStyle = '#78716c';
    ctx.fillRect(crossX - 58, baseY - 152, 116, 26);
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(crossX - 54, baseY - 148, 108, 12);

    // Painted Wooden Plaque Sign
    ctx.fillStyle = '#78350f';
    ctx.fillRect(monumentX - 46, baseY - 40, 118, 34);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(monumentX - 46, baseY - 40, 118, 34);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CERRO DE LA', monumentX + 13, baseY - 26);
    ctx.fillText('CRUZ • 1543m', monumentX + 13, baseY - 13);

    ctx.restore();
  };

  const drawXimenaSaltaBubble = (
    ctx: CanvasRenderingContext2D,
    horseCenterX: number,
    horseGroundY: number,
    jumpY: number,
    airborne: boolean,
    animTime: number,
    shoutTimer: number,
    showEnglishGloss: boolean,
  ) => {
    if (shoutTimer <= 0) return;

    const elapsed = XIMENA_SHOUT_DURATION - shoutTimer;
    // Lively elastic pop-in (0.35 -> 1.15 -> 1.0) and smooth fade-out
    let scale = 1;
    if (elapsed < 0.1) {
      const u = elapsed / 0.1;
      scale = 0.35 + 0.8 * (1 - Math.pow(1 - u, 3));
    } else if (elapsed < 0.18) {
      const u = (elapsed - 0.1) / 0.08;
      scale = 1.15 - 0.15 * u;
    }

    const alpha = shoutTimer < 0.18 ? Math.max(0, shoutTimer / 0.18) : 1;
    const riderBounce = airborne ? -3 : Math.sin(animTime * 15 + 1.5) * 2.2;
    const floatBob = Math.sin(elapsed * 14) * 2;
    const anchorX = Math.round(horseCenterX - 8);
    const anchorY = Math.round(
      horseGroundY - jumpY - 168 + riderBounce + floatBob,
    );

    const boxW = showEnglishGloss ? 116 : 108;
    const boxH = showEnglishGloss ? 48 : 34;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(anchorX, anchorY);
    ctx.scale(scale, scale);

    // Subtle retro drop shadow
    ctx.fillStyle = 'rgba(28, 25, 23, 0.45)';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2 + 3, -boxH + 3, boxW, boxH, 9);
    ctx.fill();

    // Warm parchment speech bubble body
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH, boxW, boxH, 9);
    ctx.fill();

    // Crisp retro ink outer border + golden inner trim
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2 + 3, -boxH + 3, boxW - 6, boxH - 6, 6);
    ctx.stroke();

    // Pointer tail pointing cleanly down to Ximena
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.moveTo(-9, -2);
    ctx.lineTo(0, 11);
    ctx.lineTo(9, -2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-9, -1);
    ctx.lineTo(0, 11);
    ctx.lineTo(9, -1);
    ctx.stroke();

    // Cover top seam of tail cleanly
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(-8, -4, 16, 4);

    // Bold Spanish shout: "¡Salta!"
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 18px "Cinzel", Georgia, serif';
    ctx.fillText('¡Salta!', 0, showEnglishGloss ? -boxH + 17 : -boxH / 2 + 1);

    // Subtle English gloss underneath for English-speaking learners
    if (showEnglishGloss) {
      ctx.fillStyle = '#78716c';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('Jump!', 0, -boxH + 35);
    }

    ctx.restore();
  };

  // -------------------------------------------------------------
  // DRAW FRAME
  // -------------------------------------------------------------
  const draw = (ctx: CanvasRenderingContext2D) => {
    prepareCanvas(ctx, LOGICAL_W, LOGICAL_H);
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.imageSmoothingEnabled = false;

    const s = simRef.current;

    ctx.save();
    if (s.shakeTimer > 0) {
      const mag = s.shakeMag * (s.shakeTimer / 0.45);
      ctx.translate(
        Math.round((Math.random() - 0.5) * mag * 2),
        Math.round((Math.random() - 0.5) * mag * 2),
      );
    }

    // 1. Seamless Horizontal Parallax Backdrop (`bg_guatemala_trail`, natural 1376x768 aspect ratio)
    const bgImg = assetsRef.current.bg_guatemala_trail;
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const offset = ((s.bgScroll % LOGICAL_W) + LOGICAL_W) % LOGICAL_W;
      ctx.drawImage(bgImg, -Math.round(offset), -16, LOGICAL_W, LOGICAL_H);
      ctx.drawImage(
        bgImg,
        Math.round(LOGICAL_W - offset),
        -16,
        LOGICAL_W,
        LOGICAL_H,
      );
    } else {
      // Crisp Guatemalan highland fallback sky + Volcán de Agua
      const sky = ctx.createLinearGradient(0, 0, 0, 560);
      sky.addColorStop(0, '#0284c7');
      sky.addColorStop(1, '#bae6fd');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, LOGICAL_W, 560);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(420, 560);
      ctx.lineTo(688, 175);
      ctx.lineTo(960, 560);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Parallax Mid-ground Drifting Highland Clouds & High-Speed Gallop Wind Streaks
    const cloudOffset = ((s.midScroll * 0.35) % (LOGICAL_W + 300));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 420 - cloudOffset) % (LOGICAL_W + 300) + (LOGICAL_W + 300)) % (LOGICAL_W + 300) - 150;
      const cy = 74 + (i % 2) * 38;
      ctx.fillRect(Math.round(cx), cy, 92, 16);
      ctx.fillRect(Math.round(cx + 16), cy - 10, 56, 12);
    }

    // Subtle crisp wind-streak speed lines across the sky during brisk Canter & intense Full Gallop!
    if (s.speedMultiplier > 1.38 && s.slowTimer <= 0 && s.launchBeat <= 0) {
      const intensity = Math.min(1, (s.speedMultiplier - 1.38) / 0.55);
      const streakCount = Math.round(4 + intensity * 8);
      ctx.save();
      for (let i = 0; i < streakCount; i++) {
        const streakSpeed = s.currentSpeed * (1.55 + (i % 3) * 0.25);
        const span = LOGICAL_W + 260;
        const sx =
          span -
          ((((s.animTime * streakSpeed + i * 247) % span) + span) % span) -
          130;
        const sy = 96 + ((i * 61) % 340);
        const len = Math.round(48 + intensity * 88 + (i % 3) * 24);
        ctx.fillStyle = `rgba(255, 251, 235, ${(0.14 + intensity * 0.26).toFixed(2)})`;
        ctx.fillRect(Math.round(sx), sy, len, i % 2 === 0 ? 2 : 3);
      }
      ctx.restore();
    }

    // Mid-ground stone wall & milestone posts along the roadside verge
    const wallOffset = ((s.midScroll) % 280 + 280) % 280;
    for (let wx = -wallOffset; wx < LOGICAL_W + 280; wx += 280) {
      const rx = Math.round(wx);
      // Low colonial volcanic stone wall segment
      ctx.fillStyle = '#57534e';
      ctx.fillRect(rx, 524, 150, 28);
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(rx + 4, 527, 44, 10);
      ctx.fillRect(rx + 54, 527, 40, 10);
      ctx.fillRect(rx + 98, 527, 46, 10);
      ctx.fillRect(rx + 22, 539, 52, 10);
      ctx.fillRect(rx + 80, 539, 50, 10);
      // Coffee bush / highland cypress clump
      ctx.fillStyle = '#14532d';
      ctx.fillRect(rx + 178, 514, 54, 38);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(rx + 184, 518, 42, 24);
      ctx.fillStyle = '#dc2626'; // red coffee cherries!
      ctx.fillRect(rx + 192, 526, 4, 4);
      ctx.fillRect(rx + 210, 522, 4, 4);
      ctx.fillRect(rx + 202, 534, 4, 4);
    }

    // 3. Layered 16-Bit Guatemalan Dirt & Cobblestone Trail Ground
    // Lush grassy shoulder
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 548, LOGICAL_W, 24);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, 550, LOGICAL_W, 7);

    // Main highland volcanic dirt trail
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 568, LOGICAL_W, 114);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, 578, LOGICAL_W, 88);
    // Warm sunlit center riding lane
    ctx.fillStyle = '#c2691e';
    ctx.fillRect(0, 594, LOGICAL_W, 54);

    // Scrolling cobblestone & pebble texture stripes (1:1 trail speed)
    const groundTile = ((s.scrollDist % 96) + 96) % 96;
    for (let gx = -groundTile; gx < LOGICAL_W + 96; gx += 96) {
      const rx = Math.round(gx);
      // Cobble edging stones along top edge of road
      ctx.fillStyle = '#78716c';
      ctx.fillRect(rx + 4, 568, 36, 10);
      ctx.fillRect(rx + 48, 568, 40, 10);
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(rx + 6, 569, 30, 4);
      ctx.fillRect(rx + 50, 569, 34, 4);

      // Trail dust ruts & pebbles
      ctx.fillStyle = '#78350f';
      ctx.fillRect(rx + 12, 608, 22, 4);
      ctx.fillRect(rx + 56, 636, 28, 4);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(rx + 36, 622, 16, 3);
      ctx.fillRect(rx + 74, 596, 14, 3);
    }

    // Foreground grassy verge & wildflowers at bottom
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 676, LOGICAL_W, 92);
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 676, LOGICAL_W, 20);
    const fgOffset = ((s.scrollDist * 1.15) % 160 + 160) % 160;
    for (let fx = -fgOffset; fx < LOGICAL_W + 160; fx += 160) {
      const rx = Math.round(fx);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(rx + 18, 672, 10, 14);
      ctx.fillRect(rx + 26, 676, 8, 10);
      ctx.fillStyle = '#fbbf24'; // highland marigolds
      ctx.fillRect(rx + 22, 670, 5, 5);
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(rx + 96, 674, 5, 5);
    }

    // 4. Cerro de la Cruz Destination Monument rolls into view during final 5.5s!
    if (s.timeRemaining < 5.5) {
      const arrivalProgress = 1 - s.timeRemaining / 5.5; // 0..1
      const monumentX = LOGICAL_W + 140 - arrivalProgress * (LOGICAL_W - 640);
      drawCerroDeLaCruzMonument(ctx, Math.round(monumentX));
    }

    // 5. Render Water Puddles (on the road surface, under horses!)
    for (const obs of s.obstacles) {
      if (obs.kind !== 'stray_dog') {
        drawPuddle(ctx, obs, s.animTime);
      }
    }

    // 6. Render Companion Horse + Ximena (Riding Behind)
    const ximenaShadowScale = Math.max(0.32, 1 - s.ximenaJumpY / 260);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(
      XIMENA_X,
      GROUND_Y + 2,
      Math.max(0, 56 * ximenaShadowScale),
      Math.max(0, 12 * ximenaShadowScale),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Dapple horse sprite
    if (dappleRendererRef.current) {
      dappleRendererRef.current.draw(
        ctx,
        s.dappleAnim,
        Math.round(XIMENA_X - HORSE_DRAW_SIZE / 2),
        Math.round(GROUND_Y - HORSE_DRAW_SIZE + 12 - s.ximenaJumpY),
        HORSE_DRAW_SIZE,
        HORSE_DRAW_SIZE,
        assetsRef.current,
      );
    }
    // Ximena seated deeply in the dapple horse's saddle with frame-synced bounce, pitch & reins
    drawSeatedRider(
      ctx,
      'rider_ximena_seated',
      XIMENA_X,
      GROUND_Y,
      s.ximenaJumpY,
      s.ximenaAirborne,
      s.ximenaVy,
      s.dappleAnim,
      s.speedMultiplier,
      true,
    );

    // 7. Render Lead Horse + Player (Riding in Front)
    const playerShadowScale = Math.max(0.3, 1 - s.playerJumpY / 260);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(
      PLAYER_X,
      GROUND_Y + 2,
      Math.max(0, 60 * playerShadowScale),
      Math.max(0, 13 * playerShadowScale),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Subtle soaked water aura around lead horse while slowTimer > 0
    if (s.slowTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(
        PLAYER_X,
        GROUND_Y - s.playerJumpY - 66,
        74,
        52,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }

    // Chestnut horse sprite
    if (chestnutRendererRef.current) {
      chestnutRendererRef.current.draw(
        ctx,
        s.chestnutAnim,
        Math.round(PLAYER_X - HORSE_DRAW_SIZE / 2),
        Math.round(GROUND_Y - HORSE_DRAW_SIZE + 12 - s.playerJumpY),
        HORSE_DRAW_SIZE,
        HORSE_DRAW_SIZE,
        assetsRef.current,
      );
    }
    // Player seated deeply in the chestnut horse's saddle with frame-synced bounce, pitch & reins
    drawSeatedRider(
      ctx,
      'rider_traveler_seated',
      PLAYER_X,
      GROUND_Y,
      s.playerJumpY,
      s.playerAirborne,
      s.playerVy,
      s.chestnutAnim,
      s.speedMultiplier,
      false,
    );

    // 8. Render Charging Stray Dogs (Horizontally Flipped so they charge RIGHT -> LEFT!)
    for (const obs of s.obstacles) {
      if (obs.kind === 'stray_dog' && obs.animState && dogRendererRef.current) {
        // Dog ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(
          obs.x + obs.width / 2,
          GROUND_Y + 3,
          36,
          9,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        // Flip horizontally (base asset faces RIGHT, dog charges LEFT!)
        ctx.save();
        ctx.translate(
          Math.round(obs.x + obs.width / 2),
          Math.round(GROUND_Y - obs.height + 12),
        );
        ctx.scale(-1, 1);
        dogRendererRef.current.draw(
          ctx,
          obs.animState,
          Math.round(-obs.width / 2),
          0,
          obs.width,
          obs.height,
          assetsRef.current,
        );
        ctx.restore();
      }
    }

    // 9. Render Dust, Water Splash & Confetti Particles
    for (const pt of s.particles) {
      const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(
        Math.round(pt.x - pt.size / 2),
        Math.round(pt.y - pt.size / 2),
        Math.max(1, Math.round(pt.size)),
        Math.max(1, Math.round(pt.size)),
      );
      ctx.restore();
    }

    // 10. Ximena's Retro Speech Bubble ("¡Salta!") above her horse when a stray dog approaches
    if (s.ximenaShoutTimer > 0 && s.outcome === 'PLAYING') {
      drawXimenaSaltaBubble(
        ctx,
        XIMENA_X,
        GROUND_Y,
        s.ximenaJumpY,
        s.ximenaAirborne,
        s.animTime,
        s.ximenaShoutTimer,
        uiLang === 'en',
      );
    }

    ctx.restore();
  };

  // Ref-cached Game Loop (Empty dependency array!)
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;
    const loop = (time: number) => {
      stepperRef.current?.(time, (dt) => updateRef.current(dt));
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const progressPct = Math.min(
    100,
    Math.max(0, ((trailDuration - hud.timeRemaining) / trailDuration) * 100),
  );
  const launchNumber =
    hud.launchBeat > 1.2 ? '3' : hud.launchBeat > 0.6 ? '2' : '1';
  const paceLabel =
    hud.pacePhase === 'gallop'
      ? t.trailPaceGallop
      : hud.pacePhase === 'canter'
        ? t.trailPaceCanter
        : t.trailPaceTrot;
  const paceBadgeClass =
    hud.pacePhase === 'gallop'
      ? 'bg-rose-950/95 border-yellow-400 text-yellow-300 animate-pulse'
      : hud.pacePhase === 'canter'
        ? 'bg-orange-950/90 border-orange-400/80 text-orange-200'
        : 'bg-stone-950 border-amber-500/45 text-amber-200';

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-stone-950 select-none touch-none overflow-hidden">
      {/* TOP RETRO MINIGAME HUD STRIP (Zero overlap with bottom touch corners) */}
      <div className="absolute top-1.5 left-2 right-2 z-30 pointer-events-none flex flex-col gap-1 max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 bg-stone-900/90 border border-amber-500/60 rounded-xl px-2 py-1 shadow-lg backdrop-blur-sm min-w-0">
          {/* Countdown Timer & Live Pace Badge */}
          <div className="flex flex-wrap items-center gap-1 min-w-0 shrink-0">
            <div className="flex items-center gap-1 bg-stone-950 px-1.5 sm:px-2 py-0.5 rounded-lg border border-amber-500/40 whitespace-nowrap">
              <Clock size={13} className="text-amber-400 shrink-0" />
              <span className="font-mono font-black text-amber-300 text-[11px] sm:text-sm">
                {hud.timeRemaining.toFixed(1)}s
              </span>
            </div>

            <div
              className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-lg border text-[10px] sm:text-xs font-black whitespace-nowrap ${paceBadgeClass}`}>
              <span>🐎</span>
              <span className="font-mono">{hud.speedMultiplier.toFixed(1)}x</span>
              <span className="max-[400px]:hidden">{paceLabel}</span>
            </div>
          </div>

          {/* Progress Bar to Cerro de la Cruz */}
          <div className="flex-1 min-w-[96px] max-w-md flex flex-col gap-0.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-amber-200/90 px-0.5">
              <span className="truncate">Antigua</span>
              <span className="text-amber-400 truncate">
                ✝ {t.trailDestination}
              </span>
            </div>
            <div className="relative w-full h-2.5 bg-stone-950 rounded-full border border-stone-700 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-100"
                style={{width: `${progressPct}%`}}
              />
            </div>
          </div>

          {/* Puddle Splash Counter (0/3 droplets) */}
          <div
            className={`flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-lg border shrink-0 whitespace-nowrap ${
              hud.splashes >= 2
                ? 'bg-red-950/90 border-red-400 text-red-200'
                : 'bg-stone-950 border-sky-500/40 text-sky-300'
            }`}>
            <span className="text-[10px] sm:text-xs font-bold mr-0.5">
              {hud.splashes}/{maxSplashes}
            </span>
            {Array.from({length: maxSplashes}).map((_, idx) => (
              <span
                key={idx}
                className={`text-xs sm:text-sm leading-none ${
                  idx < hud.splashes ? 'opacity-100 scale-110' : 'opacity-25'
                }`}>
                💧
              </span>
            ))}
          </div>
        </div>

        {/* Second slim status row: Slow-down Alert OR concise Control Hint */}
        <div className="flex items-center justify-between gap-2 px-1">
          {hud.slowTimer > 0 ? (
            <div className="bg-sky-600/95 border border-sky-200 text-white font-black text-[11px] sm:text-xs px-2.5 py-0.5 rounded-full shadow-md animate-pulse">
              💧 {t.trailSoakedAlert(hud.slowTimer.toFixed(1))}
            </div>
          ) : (
            <div className="bg-stone-900/75 border border-stone-700/80 text-amber-100/90 text-[10px] sm:text-xs font-semibold px-2.5 py-0.5 rounded-full">
              {showTouchControls
                ? t.trailControlHintTouch
                : t.trailControlHintDesktop}
            </div>
          )}

          <button
            type="button"
            onClick={onExitToAntigua}
            className="pointer-events-auto bg-stone-900/85 hover:bg-stone-800 border border-stone-600 text-stone-200 text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 transition">
            <ArrowLeft size={12} />
            <span className="max-[400px]:hidden">{t.trailBackAntiguaBtn}</span>
          </button>
        </div>
      </div>

      {/* TRAIL CANVAS */}
      <div className="flex-1 w-full min-h-0 relative flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={LOGICAL_W}
          height={LOGICAL_H}
          onPointerDown={handleCanvasPointerDown}
          onPointerUp={handleCanvasPointerRelease}
          onPointerCancel={handleCanvasPointerRelease}
          onLostPointerCapture={handleCanvasPointerRelease}
          style={{
            aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}`,
            width: `min(100%, calc(100vh * ${LOGICAL_W} / ${LOGICAL_H}))`,
            imageRendering: 'pixelated',
          }}
          className="h-auto max-w-full max-h-full touch-none cursor-pointer"
        />

        {/* 1.8s LAUNCH COUNTDOWN BADGE (pointer-events-none centered) */}
        {(hud.launchBeat > 0 || hud.goFlash) && hud.outcome === 'PLAYING' && (
          <div className="absolute inset-0 z-[25] pointer-events-none flex flex-col items-center justify-center">
            <div className="bg-stone-950/85 border-2 border-amber-400 px-6 py-3 rounded-2xl shadow-2xl text-center">
              <div className="text-[11px] sm:text-xs font-bold uppercase tracking-widest text-amber-300">
                {t.trailTitle}
              </div>
              <div className="text-4xl sm:text-5xl font-black text-white font-serif mt-0.5">
                {hud.launchBeat > 0 ? launchNumber : t.trailReadyGo}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* TOUCH JUMP HOLD BUTTON (Right Thumb, Safe Insets, Only When Touch Mode Active) */}
      {showTouchControls && hud.outcome === 'PLAYING' && !isPaused && (
        <div
          className="absolute right-8 z-30 flex items-end justify-end pointer-events-none"
          style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}>
          <HoldButton
            touch={touchRef}
            name="trailJump"
            className="w-20 h-20 min-w-[48px] min-h-[48px] rounded-full border-2 border-amber-200 bg-amber-600/80 text-white font-black text-xs shadow-xl flex flex-col items-center justify-center gap-0.5">
            <span className="text-lg leading-none">🐎</span>
            <span>{t.trailJumpBtnTouch}</span>
          </HoldButton>
        </div>
      )}

      {/* END-OF-RUN OVERLAY (WIN OR FAIL — Short-Landscape Compact Safe!) */}
      {hud.outcome !== 'PLAYING' && (
        <MenuOverlay
          tone={hud.outcome === 'WIN' ? 'victory' : 'danger'}
          zIndex={38}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-stone-900/95 border-2 border-amber-500 rounded-2xl p-5 [@media(max-height:450px)]:p-3 shadow-2xl flex flex-col items-center text-center gap-3 [@media(max-height:450px)]:gap-1.5 text-stone-100">
            <div className="text-3xl [@media(max-height:450px)]:hidden">
              {hud.outcome === 'WIN'
                ? '🏆'
                : hud.outcome === 'FAIL_DOG'
                  ? '🐕'
                  : '💧'}
            </div>

            <h2 className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-black text-amber-300 font-serif leading-tight">
              {hud.outcome === 'WIN'
                ? t.trailWinTitle
                : hud.outcome === 'FAIL_DOG'
                  ? t.trailFailDogTitle
                  : t.trailFailSoakedTitle}
            </h2>

            <p className="text-xs sm:text-sm text-stone-200 leading-snug">
              {hud.outcome === 'WIN'
                ? t.trailWinSubtitle
                : hud.outcome === 'FAIL_DOG'
                  ? t.trailFailDogDesc
                  : t.trailFailSoakedDesc}
            </p>

            {/* Run Summary Stats */}
            <div className="w-full bg-stone-950/85 border border-stone-700 rounded-xl p-2.5 flex flex-wrap items-center justify-around gap-2 text-xs">
              <span className="text-amber-300 font-bold">
                {t.trailTimeSurvived(hud.timeSurvived.toFixed(1))}
              </span>
              <span className="text-sky-300 font-bold">
                {t.trailSplashesLabel(hud.splashes, maxSplashes)}
              </span>
            </div>

            {/* Bilingual Cultural Note & Bonus on Win */}
            {hud.outcome === 'WIN' && (
              <>
                <div className="inline-flex items-center gap-1.5 bg-amber-500/20 border border-amber-400 text-amber-300 font-black px-3 py-1 rounded-full text-xs sm:text-sm">
                  <Trophy size={15} />
                  <span>{t.trailPointsEarned(winBonusPoints)}</span>
                </div>

                <div className="w-full bg-stone-950/90 border border-amber-700/50 rounded-xl p-2.5 text-left space-y-1 [@media(max-height:450px)]:hidden">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-400">
                    <Sparkles size={13} />
                    <span>Cerro de la Cruz • Volcán de Agua</span>
                  </div>
                  <p className="text-xs text-amber-100 font-serif">
                    "{t.trailWinCulturalEs}"
                  </p>
                  <p className="text-[11px] text-stone-300 italic">
                    ({t.trailWinCulturalEn})
                  </p>
                </div>
              </>
            )}

            {/* Action Buttons (Side-by-side on short landscape!) */}
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={resetRun}
                autoFocus
                className="w-full min-h-[48px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-black py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition active:scale-95 shadow-lg">
                <RotateCw size={17} />
                <span>
                  {hud.outcome === 'WIN'
                    ? t.trailRideAgainBtn
                    : t.trailTryAgainBtn}
                </span>
              </button>
              <button
                type="button"
                onClick={onExitToAntigua}
                className="w-full min-h-[48px] bg-stone-800 hover:bg-stone-700 border border-stone-600 text-white font-bold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition active:scale-95">
                <ArrowLeft size={17} />
                <span>{t.trailBackAntiguaBtn}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
};
