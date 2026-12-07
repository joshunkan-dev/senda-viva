// tslint:disable
/* eslint-disable */
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from 'react';

/**  --- Overlay component ---
 * A full-screen UI overlay component used to display game states
 * such as Start Menus, Pause Screens, Game Over, and Victory screens.
 * It renders a semi-transparent background with a title, optional description,
 * and a primary action button.
 */

export type OverlayTone = 'neutral' | 'danger' | 'victory';

export interface OverlayProps {
  title: string;
  description?: string;
  actionLabel: string;
  onAction: () => void;
  icon?: React.ReactNode;
  tone?: OverlayTone;
  autoFocus?: boolean;
  children?: React.ReactNode;
}

const TONE_CLASS: Record<OverlayTone, string> = {
  neutral: 'bg-black/70',
  danger: 'bg-red-900/80',
  victory: 'bg-emerald-900/80',
};

const BUTTON_CLASS: Record<OverlayTone, string> = {
  neutral: 'hover:bg-yellow-400',
  danger: 'hover:bg-red-400',
  victory: 'hover:bg-emerald-400',
};

/**
 * @param title - The main, large heading text to display (e.g., "GAME OVER").
 * @param description - Optional subtitle text to display below the title (e.g., "Final Score: 42").
 * @param actionLabel - The text to display inside the primary action button (e.g., "PLAY AGAIN").
 * @param onAction - Callback function executed when the user clicks the primary action button.
 * @param icon - Optional React node (like a Lucide icon) rendered inside the action button next to the label.
 * @param tone - The visual theme of the overlay which dictates background and hover colors. Defaults to 'neutral'. ('neutral' | 'danger' | 'victory')
 */
/** Focuses the referenced element on mount to ensure Enter works. */
export function useAutoFocus<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    // Only focus if enabled is true
    if (enabled && ref.current) {
      ref.current.focus();
    }
  }, [enabled]);
  return ref;
}

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  const style = window.getComputedStyle(el);
  return (
    style.visibility !== 'hidden' &&
    style.display !== 'none' &&
    !el.closest('[inert]')
  );
}

function getActiveTvScope(): HTMLElement | null {
  const scopes = Array.from(
    document.querySelectorAll<HTMLElement>('[data-tv-scope]'),
  ).filter(isVisible);
  return scopes.length ? scopes[scopes.length - 1] : null;
}

/**
 * Auto-focuses the primary action button inside an overlay on mount and enables
 * D-pad arrow key focus navigation across focusable controls while cooperating
 * with `tv.tsx` (`useTvFocusRover`, `useTvModalStack`, and `TvScrollArea`).
 */
export function useOverlayFocusNavigation(
  containerRef: RefObject<HTMLElement>,
  autoFocus = true,
): void {
  useEffect(() => {
    const container = containerRef.current;
    if (autoFocus && container) {
      const activeScope = getActiveTvScope();
      const isBlockedByExternalScope =
        activeScope != null &&
        !container.contains(activeScope) &&
        !activeScope.contains(container);
      const active = document.activeElement;
      const alreadyFocusedInside =
        active instanceof HTMLElement &&
        active !== document.body &&
        container.contains(active);
      if (!isBlockedByExternalScope && !alreadyFocusedInside) {
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [data-tv-focusable]',
          ),
        );
        const target =
          container.querySelector<HTMLElement>(
            '[data-testid="start-button"]',
          ) ??
          focusables.find(isVisible) ??
          focusables[0];
        target?.focus();
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const currentContainer = containerRef.current;
      if (!currentContainer) return;
      const isNext =
        e.key === 'ArrowDown' ||
        e.key === 'ArrowRight' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowRight';
      const isPrev =
        e.key === 'ArrowUp' ||
        e.key === 'ArrowLeft' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowLeft';
      if (!isNext && !isPrev) return;

      const activeScope = getActiveTvScope();
      if (
        activeScope != null &&
        !currentContainer.contains(activeScope) &&
        !activeScope.contains(currentContainer)
      ) {
        return;
      }
      const active = document.activeElement;
      if (
        active &&
        active !== document.body &&
        !(active instanceof HTMLCanvasElement) &&
        !currentContainer.contains(active)
      ) {
        return;
      }

      const scopeRoot =
        activeScope != null && currentContainer.contains(activeScope)
          ? activeScope
          : currentContainer;
      const items = Array.from(
        scopeRoot.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [data-tv-focusable]',
        ),
      ).filter(isVisible);
      if (!items.length) return;

      const index = active instanceof HTMLElement ? items.indexOf(active) : -1;
      const step = isNext ? 1 : -1;
      const next =
        index < 0
          ? items[0]
          : items[(index + step + items.length) % items.length];
      e.preventDefault();
      next.focus();
      next.scrollIntoView({block: 'nearest'});
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [containerRef, autoFocus]);
}

/**
 * Opens the referenced `<dialog>` element as a top-layer modal (`showModal()`)
 * and keeps it open while mounted.
 *
 * Sets `closedby="none"` (Chrome 134+, including Android TV WebView) so the
 * browser's `CloseWatcher` does not consume `Escape` / Android TV Back keys or
 * close the dialog on `START` screens, while keeping `cancel` / `close`
 * fallback listeners for engines without `closedby`.
 */
export function useModalDialog(dialogRef: RefObject<HTMLDialogElement>): void {
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let mounted = true;
    dialog.setAttribute('closedby', 'none');
    const openModal = () => {
      if (!mounted || !dialog.isConnected) return;
      if (typeof dialog.showModal === 'function') {
        const isNativeModal =
          typeof dialog.matches === 'function' && dialog.matches(':modal');
        if (dialog.open && !isNativeModal) {
          dialog.removeAttribute('open');
        }
        if (!dialog.open) {
          try {
            dialog.showModal();
          } catch {
            dialog.setAttribute('open', '');
          }
        }
      } else if (!dialog.open) {
        dialog.setAttribute('open', '');
      }
    };
    const handleCancel = (e: Event) => {
      e.preventDefault();
    };
    const handleClose = () => {
      if (mounted && dialog.isConnected && !dialog.open) {
        openModal();
      }
    };
    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    openModal();
    return () => {
      mounted = false;
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      if (dialog.open) {
        if (typeof dialog.close === 'function') {
          dialog.close();
        } else {
          dialog.removeAttribute('open');
        }
      }
    };
  }, [dialogRef]);
}

/**
 * Full-screen terminal state modal (Start Menu, Pause Screen, Game Over, Victory).
 *
 * Renders a native `<dialog>` opened via `showModal()` in the browser top layer
 * so background canvas and HUD elements are automatically marked `inert`.
 * Because `showModal()` places `<dialog>` in the top layer above all CSS
 * `z-index` stacking contexts, pass any secondary buttons or panels (such as a
 * "Quit to Menu" or "How to Play" button) as `children` inside `<Overlay>`—or
 * use `MenuOverlay`—rather than rendering sibling `z-index` elements outside it.
 */
export function Overlay({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  tone = 'neutral',
  autoFocus = true,
  children,
}: OverlayProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useModalDialog(dialogRef);
  useOverlayFocusNavigation(dialogRef, autoFocus);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-overlay-container=""
      data-playground-modal="true"
      className={`fixed inset-0 z-50 m-0 p-0 max-w-none max-h-none w-full h-full border-0 text-inherit backdrop:bg-transparent ${TONE_CLASS[tone]} overflow-y-auto touch-auto`}>
      <div className="min-h-full flex flex-col items-center p-4">
        <div className="m-auto flex flex-col items-center w-full max-w-md">
          <h1
            id={titleId}
            className="text-3xl md:text-5xl font-black mb-4 text-yellow-400 text-center">
            {title}
          </h1>
          {description && (
            <p className="text-lg md:text-2xl mb-8 text-center">
              {description}
            </p>
          )}
          <button
            autoFocus={autoFocus}
            onClick={onAction}
            data-testid="start-button"
            className={`bg-white text-black px-6 md:px-8 py-2 md:py-3 rounded-full font-bold text-lg md:text-xl transition-colors flex items-center gap-2 ${BUTTON_CLASS[tone]}`}>
            {icon}
            {actionLabel}
          </button>
          {children}
        </div>
      </div>
    </dialog>
  );
}

export interface MenuOverlayProps {
  children: React.ReactNode;
  tone?: OverlayTone;
  zIndex?: number;
  autoFocus?: boolean;
}

/**
 * A highly resilient menu wrapper that statically decouples scrolling from flexbox alignment.
 * It strictly avoids the clipping bug on mobile by preventing flex justify-center from being assigned
 * to the overflow-y-auto boundary. Plugs seamlessly into the AI's generation workflows.
 * The inner children should provide their own box styling (e.g., w-full max-w-md bg-slate-900 rounded).
 *
 * Kept as a `zIndex`-positioned `<div role="dialog" aria-modal="true" data-playground-modal="true">`
 * (backed by the host modal containment runtime) rather than a top-layer `showModal()` `<dialog>`,
 * so custom settings panels, confirmation `div`s, or toasts with a higher `zIndex` can still stack
 * above `MenuOverlay` without being trapped underneath the browser top layer.
 */
export function MenuOverlay({
  children,
  tone = 'neutral',
  zIndex = 40,
  autoFocus = true,
}: MenuOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fallbackTitleId = useId();
  const [titleId, setTitleId] = useState<string | undefined>(undefined);
  useOverlayFocusNavigation(containerRef, autoFocus);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const heading = container.querySelector<HTMLElement>(
      'h1, h2, h3, [role="heading"]',
    );
    if (heading && heading.textContent?.trim()) {
      if (!heading.id) {
        heading.id = fallbackTitleId;
      }
      setTitleId(heading.id);
    } else {
      setTitleId(undefined);
    }
  }, [children, fallbackTitleId]);

  useLayoutEffect(() => {
    const previousActive =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    return () => {
      if (previousActive && previousActive.isConnected) {
        previousActive.focus();
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : 'Game menu'}
      data-overlay-container=""
      data-playground-modal="true"
      className={`absolute inset-0 ${TONE_CLASS[tone]} overflow-y-auto touch-auto`}
      style={{zIndex}}>
      <div className="min-h-full flex flex-col items-center p-4">
        <div className="m-auto w-full max-w-md flex flex-col items-center">
          {children}
        </div>
      </div>
    </div>
  );
}

/** Actions that can be triggered by the user. */
export type InputAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'confirm'
  | 'cancel'
  | 'tap';

/** Represents the state of the pointer (mouse or touch). */
export interface PointerState {
  /** The X coordinate of the pointer. */
  x: number;
  /** The Y coordinate of the pointer. */
  y: number;
  /** Whether the pointer is currently pressed down. */
  down: boolean;
}

/** A snapshot of the input state at a specific frame. */
export interface InputSnapshot {
  /** Map of actions to their active state. */
  actions: Record<InputAction, boolean>;
  /** The current state of the pointer. */
  pointer: PointerState;
}

interface LogicalSize {
  width: number;
  height: number;
}

interface AndroidTvWindow extends Window {
  /** Injected by Android TV WebView when the host handles the Back key. */
  canHandleBackKey?: boolean;
}

const ACTION_KEYS: Record<string, InputAction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'left',
  d: 'right',
  w: 'up',
  s: 'down',
  Enter: 'confirm',
  ' ': 'confirm',
  Space: 'confirm',
  Escape: 'cancel',
};

/**
 * Initializes all input actions to a default 'false' state.
 */
const createEmptyActions = (): Record<InputAction, boolean> => ({
  left: false,
  right: false,
  up: false,
  down: false,
  confirm: false,
  cancel: false,
  tap: false,
});

/**
 * Calculates the pointer's logical X/Y coordinates on the canvas.
 */
const getPointerPosition = (
  event: PointerEvent,
  canvas: HTMLCanvasElement,
  logicalSize?: LogicalSize,
): {x: number; y: number} => {
  const rect = canvas.getBoundingClientRect();
  const width = logicalSize?.width ?? rect.width;
  const height = logicalSize?.height ?? rect.height;
  const x = (event.clientX - rect.left) * (width / rect.width);
  const y = (event.clientY - rect.top) * (height / rect.height);
  return {x, y};
};

/**
 * Hook to capture and manage user input (keyboard and pointer).
 * @param canvasRef Reference to the game canvas element.
 * @param enabled Whether input capture is enabled.
 * @param logicalSize Optional logical size of the canvas for coordinate scaling.
 * @returns A mutable ref containing the current input snapshot.
 */
export const useInput = (
  canvasRef: RefObject<HTMLCanvasElement>,
  enabled = true,
  logicalSize?: LogicalSize,
): MutableRefObject<InputSnapshot> => {
  const inputRef = useRef<InputSnapshot>({
    actions: createEmptyActions(),
    pointer: {x: 0, y: 0, down: false},
  });

  useEffect(() => {
    if (!enabled) {
      inputRef.current.actions = createEmptyActions();
      inputRef.current.pointer = {x: 0, y: 0, down: false};
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const action = ACTION_KEYS[event.key] ?? ACTION_KEYS[event.code];
      if (!action) return;
      const isArrowOrSpace =
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(
          event.key,
        ) ||
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          event.code,
        );
      const isEscapeWithHandshake =
        (event.key === 'Escape' || event.code === 'Escape') &&
        Boolean((window as AndroidTvWindow).canHandleBackKey);
      if (isEscapeWithHandshake) {
        event.preventDefault();
      } else if (isArrowOrSpace) {
        const active = document.activeElement;
        const isUiControlFocused =
          active instanceof HTMLElement &&
          active.matches(
            'button:not([disabled]), [data-tv-focusable], input, select, textarea',
          );
        const hasVisibleOverlayOrModal = Array.from(
          document.querySelectorAll<HTMLElement>(
            '[data-overlay-container], [data-tv-scope]',
          ),
        ).some(isVisible);
        if (!isUiControlFocused && !hasVisibleOverlayOrModal) {
          event.preventDefault();
        }
      }
      inputRef.current.actions[action] = true;
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const action = ACTION_KEYS[event.key] ?? ACTION_KEYS[event.code];
      if (!action) return;
      inputRef.current.actions[action] = false;
    };

    const canvas = canvasRef.current;
    const handlePointerDown = (event: PointerEvent) => {
      if (!canvas) return;
      if (typeof canvas.setPointerCapture === 'function') {
        canvas.setPointerCapture(event.pointerId);
      }
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: true,
      };
      inputRef.current.actions.tap = true;
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!canvas) return;
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: inputRef.current.pointer.down,
      };
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!canvas) return;
      if (
        typeof canvas.releasePointerCapture === 'function' &&
        canvas.hasPointerCapture(event.pointerId)
      ) {
        canvas.releasePointerCapture(event.pointerId);
      }
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: false,
      };
      inputRef.current.actions.tap = false;
    };

    const handleBlur = () => {
      inputRef.current.actions = createEmptyActions();
      if (inputRef.current.pointer) {
        inputRef.current.pointer.down = false;
      }
      inputRef.current.actions.tap = false;
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBlur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (canvas) {
      canvas.addEventListener('pointerdown', handlePointerDown);
      canvas.addEventListener('pointermove', handlePointerMove);
      canvas.addEventListener('pointerup', handlePointerUp);
      canvas.addEventListener('pointercancel', handlePointerUp);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);

      if (canvas) {
        canvas.removeEventListener('pointerdown', handlePointerDown);
        canvas.removeEventListener('pointermove', handlePointerMove);
        canvas.removeEventListener('pointerup', handlePointerUp);
        canvas.removeEventListener('pointercancel', handlePointerUp);
      }
    };
  }, [canvasRef, enabled]);

  return inputRef;
};

/**
 * audio.ts — procedural sound effects via the Web Audio API.
 *
 * No asset files, no network: every sound is synthesized on the fly. Import the
 * shared `gameAudio` singleton, insert required SFX methods, and call them:
 *
 *   import { gameAudio } from './utils/helper';
 *
 *   // After inserting playArcadeLaser:
 *   gameAudio.playArcadeLaser();         // on shoot
 *
 * Autoplay: browsers block audio until the first user gesture. This module
 * unlocks itself on the first pointer/key/touch event, and every play call also
 * resumes the context — so it is safe to call any method at any time; calls made
 * before the first interaction simply no-op instead of throwing.
 *
 * Volume & mute are global (master): gameAudio.setVolume(0.4),
 * gameAudio.toggleMute().
 */

interface Beat {
  ctx: AudioContext;
  out: GainNode;
  now: number;
}

class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxMaster: GainNode | null = null;
  private muted = false; // SFX muted
  private volume = 0.6; // master volume, 0..1

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('playground-mute', (e: Event) => {
        const customEvent = e as CustomEvent<{muted: boolean}>;
        this.setMuted(customEvent.detail.muted);
      });
    }
  }

  // --- Context lifecycle -----------------------------------------------------

  /**
   * Lazily create the AudioContext + master gain on first use. Returns null when
   * Web Audio is unavailable (e.g. during SSR), in which case all play calls
   * become no-ops.
   */
  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const Ctor =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (!Ctor) {
      console.warn('[audio] Web Audio API not supported');
      return null;
    }

    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.sfxMaster = this.ctx.createGain();
    this.master.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    this.sfxMaster.gain.setValueAtTime(
      this.muted ? 0 : 1,
      this.ctx.currentTime,
    );
    // Gentle dynamics compressor / limiter so boosted cajón & metronome sound punchy & warm with zero clipping
    if (typeof this.ctx.createDynamicsCompressor === 'function') {
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-10, this.ctx.currentTime);
      comp.knee.setValueAtTime(12, this.ctx.currentTime);
      comp.ratio.setValueAtTime(4, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
      comp.release.setValueAtTime(0.14, this.ctx.currentTime);
      this.sfxMaster.connect(comp);
      comp.connect(this.master);
    } else {
      this.sfxMaster.connect(this.master);
    }
    this.master.connect(this.ctx.destination);
    this.attachUnlock();
    return this.ctx;
  }

  /** Resume the context on the first user gesture (one-shot). */
  private attachUnlock() {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      void this.ctx?.resume().catch(() => {});
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', unlock);
  }

  /** Manually resume the context — call from a click handler if needed. */
  resume() {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => {});
  }

  /** Prepare to play a one-shot. Returns null when muted or unavailable. */
  private begin(): Beat | null {
    const ctx = this.ensure();
    const out = this.sfxMaster;
    if (!ctx || !out || this.muted) return null;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return {ctx, out, now: ctx.currentTime};
  }

  // --- Master controls -------------------------------------------------------

  /** Set master volume (0..1). Affects SFX. */
  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  /** Toggle global SFX mute. Returns the new muted state. */
  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.sfxMaster && this.ctx) {
      this.sfxMaster.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
    }
  }

  getMuteState(): boolean {
    return this.muted;
  }

  // --- Synthesis helpers -----------------------------------------------------

  /** Schedule one enveloped oscillator. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private blip(
    b: Beat,
    at: number,
    o: {
      freq: number;
      freqTo?: number;
      dur: number;
      type?: OscillatorType;
      gain?: number;
      glide?: 'exp' | 'lin';
    },
  ) {
    const {ctx, out} = b;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = o.type ?? 'square';
    osc.frequency.setValueAtTime(o.freq, at);
    if (o.freqTo !== undefined) {
      if ((o.glide ?? 'exp') === 'lin') {
        osc.frequency.linearRampToValueAtTime(o.freqTo, at + o.dur);
      } else {
        // Exponential ramps cannot target 0.
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(1, o.freqTo),
          at + o.dur,
        );
      }
    }

    const peak = o.gain ?? 0.15;
    g.gain.setValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);

    osc.connect(g);
    g.connect(out);
    osc.start(at);
    osc.stop(at + o.dur + 0.02);
  }

  /** Schedule a filtered white-noise burst (impacts, explosions). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private noiseBurst(
    b: Beat,
    at: number,
    o: {dur: number; gain?: number; from?: number; to?: number},
  ) {
    const {ctx, out} = b;
    const len = Math.max(1, Math.floor(ctx.sampleRate * o.dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(o.from ?? 1000, at);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(1, o.to ?? 80),
      at + o.dur,
    );

    const g = ctx.createGain();
    g.gain.setValueAtTime(o.gain ?? 0.18, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(at);
    src.stop(at + o.dur);
  }

  /** Small random multiplier so rapid-fire sounds don't feel robotic. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private vary(amount = 0.05): number {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  // --- Sound effects ---------------------------------------------------------

  /** Generic one-shot tone — escape hatch for custom blips. */
  playTone(o: {
    type?: OscillatorType;
    freq: number;
    freqTo?: number;
    dur?: number;
    gain?: number;
  }) {
    const b = this.begin();
    if (!b) return;
    this.blip(b, b.now, {
      type: o.type,
      freq: o.freq,
      freqTo: o.freqTo,
      dur: o.dur ?? 0.15,
      gain: o.gain,
    });
  }

  // Character-specific dialogue chirps
  playOkomoChirp() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.02);
    // Deeper, steady, deliberate warm timbre (low frequencies)
    this.blip(b, b.now, { type: 'triangle', freq: 175 * v, dur: 0.09, gain: 0.09 });
    this.blip(b, b.now + 0.07, { type: 'triangle', freq: 196 * v, dur: 0.11, gain: 0.08 });
  }

  playXimenaChirp() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.02);
    // Melodic, warm, gentle timbre (melodic marimba/flute-like chirps)
    this.blip(b, b.now, { type: 'sine', freq: 620 * v, dur: 0.07, gain: 0.07 });
    this.blip(b, b.now + 0.05, { type: 'sine', freq: 830 * v, dur: 0.09, gain: 0.07 });
  }

  playMateoChirp() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.02);
    // Resonant musical luthier / charango acoustic plucked chime
    this.blip(b, b.now, { type: 'sawtooth', freq: 330 * v, freqTo: 220 * v, dur: 0.09, gain: 0.08 });
    this.blip(b, b.now + 0.06, { type: 'triangle', freq: 494 * v, dur: 0.12, gain: 0.07 });
  }

  playCharacterDialogueChirp(charId: 'okomo' | 'ximena' | 'mateo' | string) {
    if (charId === 'okomo' || charId === 'malabo') {
      this.playOkomoChirp();
    } else if (charId === 'ximena' || charId === 'antigua') {
      this.playXimenaChirp();
    } else {
      this.playMateoChirp();
    }
  }

  // INSERT_SFX_HERE
  playChiptuneExplosion() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.noiseBurst(b, b.now, { dur: 0.4, gain: 0.2, from: 1000, to: 100 });
    this.blip(b, b.now, { type: 'triangle', freq: 160 * v, freqTo: 30 * v, dur: 0.35, gain: 0.25 });
  }

  playRetroJump() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'square', freq: 150 * v, freqTo: 600 * v, dur: 0.15, gain: 0.1 });
  }

  playJumpLandingThud() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 140 * v, freqTo: 35 * v, dur: 0.16, gain: 0.15 });
    this.noiseBurst(b, b.now, { dur: 0.12, gain: 0.08, from: 300, to: 60 });
  }

  playFootstepStone() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.noiseBurst(b, b.now, { dur: 0.05, gain: 0.08, from: 1000 * v, to: 600 * v });
    this.blip(b, b.now, { type: 'triangle', freq: 300 * v, dur: 0.03, gain: 0.04 });
  }

  playFootstepWood() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'triangle', freq: 180 * v, freqTo: 60 * v, dur: 0.09, gain: 0.1 });
    this.noiseBurst(b, b.now, { dur: 0.04, gain: 0.05, from: 800, to: 300 });
  }

  playMeleePunch() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'triangle', freq: 140 * v, freqTo: 30 * v, dur: 0.15, gain: 0.18 });
    this.noiseBurst(b, b.now, { dur: 0.08, gain: 0.1, from: 600, to: 80 });
  }

  playPotionGulp() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 320 * v, freqTo: 140 * v, dur: 0.15, gain: 0.1 });
    this.blip(b, b.now + 0.12, { type: 'sine', freq: 280 * v, freqTo: 120 * v, dur: 0.18, gain: 0.08 });
  }

  /** Schedule a band-pass filtered noise burst for tactile hooves, water spray, or snorts. */
  private bandNoise(
    b: Beat,
    at: number,
    o: {
      dur: number;
      gain?: number;
      freqFrom: number;
      freqTo?: number;
      q?: number;
      filterType?: BiquadFilterType;
    },
  ) {
    const {ctx, out} = b;
    const len = Math.max(1, Math.floor(ctx.sampleRate * o.dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = o.filterType ?? 'bandpass';
    filter.Q.setValueAtTime(o.q ?? 2.2, at);
    filter.frequency.setValueAtTime(Math.max(40, o.freqFrom), at);
    if (o.freqTo !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, o.freqTo),
        at + o.dur,
      );
    }

    const g = ctx.createGain();
    const peak = o.gain ?? 0.14;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + Math.min(0.006, o.dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, at + o.dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(at);
    src.stop(at + o.dur + 0.015);
  }

  /**
   * Single tactile hoof strike in a 4-beat gallop cycle (clip-clop-clip-clop).
   * Plays ONLY while grounded; adds a subtle muddy/wet squelch tint when slowed.
   */
  playGallopHoof(beatIndex: number, slowed = false, intensity = 1) {
    const b = this.begin();
    if (!b) return;
    const idx = ((beatIndex % 4) + 4) % 4;
    const v = this.vary(0.045);
    // Natural per-hoof tonal variation across the 4-beat gallop stride
    const clipBandHz = [1420, 1140, 1560, 980][idx] * v;
    const bodyPitchHz = [225, 185, 245, 165][idx] * v;
    const accent = idx === 0 ? 1.12 : idx === 2 ? 1.04 : 0.92;
    const volScale = Math.min(1.22, 0.88 + intensity * 0.14) * accent;

    if (slowed) {
      // Damp earth hoof strike + subtle muddy wet squelch
      this.bandNoise(b, b.now, {
        dur: 0.055,
        gain: 0.095 * volScale,
        freqFrom: clipBandHz * 0.52,
        freqTo: 240,
        q: 1.9,
      });
      this.blip(b, b.now, {
        type: 'triangle',
        freq: bodyPitchHz * 0.72,
        freqTo: 62 * v,
        dur: 0.058,
        gain: 0.095 * volScale,
      });
      // Wet suction/squelch chirp right after hoof lifts from damp mud
      this.bandNoise(b, b.now + 0.022, {
        dur: 0.068,
        gain: 0.065 * volScale,
        freqFrom: 760 * v,
        freqTo: 290 * v,
        q: 3.4,
      });
      this.blip(b, b.now + 0.028, {
        type: 'sine',
        freq: 250 * v,
        freqTo: 420 * v,
        dur: 0.045,
        gain: 0.042 * volScale,
      });
    } else {
      // Crisp highland dirt/cobble transient snap (band-pass filtered noise)
      this.bandNoise(b, b.now, {
        dur: 0.036,
        gain: 0.115 * volScale,
        freqFrom: clipBandHz,
        freqTo: clipBandHz * 0.48,
        q: 2.5,
      });
      // Muted wooden/earth low-mid hoof body thump
      this.blip(b, b.now, {
        type: 'triangle',
        freq: bodyPitchHz,
        freqTo: 74 * v,
        dur: 0.046,
        gain: 0.105 * volScale,
      });
      // Subtle gravel crunch tail on accent strides
      if (idx === 0 || idx === 2) {
        this.bandNoise(b, b.now + 0.012, {
          dur: 0.042,
          gain: 0.045 * volScale,
          freqFrom: 2600 * v,
          freqTo: 900 * v,
          q: 1.4,
        });
      }
    }
  }

  /**
   * Punchy double-hoof landing thud the instant hooves touch back down on the trail.
   */
  playHorseLandingThud(slowed = false) {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.04);

    // Lead forehoof earth impact
    this.blip(b, b.now, {
      type: 'sine',
      freq: 155 * v,
      freqTo: 42 * v,
      dur: 0.14,
      gain: 0.22,
    });
    this.bandNoise(b, b.now, {
      dur: 0.075,
      gain: 0.14,
      freqFrom: slowed ? 640 * v : 1180 * v,
      freqTo: 180,
      q: 1.8,
    });

    // Split-second trailing forehoof plant + dirt kick
    this.blip(b, b.now + 0.048, {
      type: 'triangle',
      freq: 135 * v,
      freqTo: 46 * v,
      dur: 0.12,
      gain: 0.17,
    });
    this.bandNoise(b, b.now + 0.048, {
      dur: 0.085,
      gain: 0.11,
      freqFrom: slowed ? 520 * v : 1450 * v,
      freqTo: 220,
      q: 1.5,
    });

    if (slowed) {
      // Wet damp-trail squelch on landing
      this.bandNoise(b, b.now + 0.025, {
        dur: 0.11,
        gain: 0.09,
        freqFrom: 920 * v,
        freqTo: 320,
        q: 2.8,
      });
    }
  }

  /**
   * Vivid multi-layered puddle plunge, water spray & startled wet horse snort/whicker.
   */
  playHorsePuddleSplashAndSnort() {
    const b = this.begin();
    if (!b) return;
    const {ctx, out, now} = b;
    const v = this.vary(0.04);

    // 1. Heavy water plunge impact thump
    this.blip(b, now, {
      type: 'sine',
      freq: 175 * v,
      freqTo: 44 * v,
      dur: 0.18,
      gain: 0.22,
    });

    // 2. Band-passed water spray surge + high frothy splash sheen
    this.bandNoise(b, now, {
      dur: 0.34,
      gain: 0.22,
      freqFrom: 1850 * v,
      freqTo: 340,
      q: 1.1,
    });
    this.bandNoise(b, now + 0.02, {
      dur: 0.28,
      gain: 0.15,
      freqFrom: 3400 * v,
      freqTo: 1400 * v,
      q: 0.9,
      filterType: 'highpass',
    });

    // 3. Sparkling high water droplet pops
    const droplets = [
      {dt: 0.045, f0: 880, f1: 1460, dur: 0.065, g: 0.075},
      {dt: 0.105, f0: 1180, f1: 720, dur: 0.075, g: 0.07},
      {dt: 0.165, f0: 760, f1: 1320, dur: 0.06, g: 0.065},
      {dt: 0.225, f0: 1020, f1: 640, dur: 0.07, g: 0.055},
    ];
    for (const d of droplets) {
      this.blip(b, now + d.dt, {
        type: 'sine',
        freq: d.f0 * v,
        freqTo: d.f1 * v,
        dur: d.dur,
        gain: d.g,
      });
    }

    // 4. Startled horse wet whicker / vocal formant sweep with flutter vibrato
    const whinnyStart = now + 0.075;
    const whinnyDur = 0.28;
    const vocalOsc = ctx.createOscillator();
    vocalOsc.type = 'sawtooth';
    vocalOsc.frequency.setValueAtTime(510 * v, whinnyStart);
    vocalOsc.frequency.exponentialRampToValueAtTime(610 * v, whinnyStart + 0.06);
    vocalOsc.frequency.exponentialRampToValueAtTime(245 * v, whinnyStart + whinnyDur);

    // Rapid vocal vibrato / horse whicker flutter (~24 Hz)
    const vibOsc = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vibOsc.type = 'sine';
    vibOsc.frequency.setValueAtTime(24 * v, whinnyStart);
    vibGain.gain.setValueAtTime(34, whinnyStart);
    vibOsc.connect(vibGain);
    vibGain.connect(vocalOsc.frequency);

    // Dual nasal/equine formant bandpass filter
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.setValueAtTime(3.6, whinnyStart);
    formant.frequency.setValueAtTime(1120 * v, whinnyStart);
    formant.frequency.exponentialRampToValueAtTime(520 * v, whinnyStart + whinnyDur);

    const vocalGain = ctx.createGain();
    vocalGain.gain.setValueAtTime(0.0001, whinnyStart);
    vocalGain.gain.linearRampToValueAtTime(0.16, whinnyStart + 0.03);
    vocalGain.gain.setValueAtTime(0.13, whinnyStart + 0.14);
    vocalGain.gain.exponentialRampToValueAtTime(0.0001, whinnyStart + whinnyDur);

    vocalOsc.connect(formant);
    formant.connect(vocalGain);
    vocalGain.connect(out);
    vocalOsc.start(whinnyStart);
    vibOsc.start(whinnyStart);
    vocalOsc.stop(whinnyStart + whinnyDur + 0.02);
    vibOsc.stop(whinnyStart + whinnyDur + 0.02);

    // 5. Breathy horse nostril flutter snort (amplitude-modulated filtered noise burst)
    const snortStart = now + 0.23;
    const snortDur = 0.24;
    const snortLen = Math.max(1, Math.floor(ctx.sampleRate * snortDur));
    const snortBuf = ctx.createBuffer(1, snortLen, ctx.sampleRate);
    const snortData = snortBuf.getChannelData(0);
    const flutterHz = 18 * v;
    for (let i = 0; i < snortLen; i++) {
      const tSec = i / ctx.sampleRate;
      const flutter = 0.55 + 0.45 * Math.sin(tSec * Math.PI * 2 * flutterHz);
      snortData[i] = (Math.random() * 2 - 1) * flutter;
    }
    const snortSrc = ctx.createBufferSource();
    snortSrc.buffer = snortBuf;

    const snortFilter = ctx.createBiquadFilter();
    snortFilter.type = 'bandpass';
    snortFilter.Q.setValueAtTime(2.6, snortStart);
    snortFilter.frequency.setValueAtTime(980 * v, snortStart);
    snortFilter.frequency.exponentialRampToValueAtTime(420 * v, snortStart + snortDur);

    const snortGain = ctx.createGain();
    snortGain.gain.setValueAtTime(0.0001, snortStart);
    snortGain.gain.linearRampToValueAtTime(0.18, snortStart + 0.025);
    snortGain.gain.exponentialRampToValueAtTime(0.0001, snortStart + snortDur);

    snortSrc.connect(snortFilter);
    snortFilter.connect(snortGain);
    snortGain.connect(out);
    snortSrc.start(snortStart);
    snortSrc.stop(snortStart + snortDur + 0.02);
  }

  playHoofbeat(slowed = false) {
    this.playGallopHoof(0, slowed, 1);
  }

  playHorseJump(extended = false) {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.04);
    this.noiseBurst(b, b.now, { dur: extended ? 0.18 : 0.12, gain: 0.07, from: 450 * v, to: 1600 * v });
    this.blip(b, b.now, {
      type: 'triangle',
      freq: 210 * v,
      freqTo: (extended ? 560 : 440) * v,
      dur: extended ? 0.17 : 0.11,
      gain: 0.09,
    });
  }

  playWaterSplash() {
    this.playHorsePuddleSplashAndSnort();
  }

  playDogBark() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.05);
    // Double alert bark
    this.blip(b, b.now, { type: 'sawtooth', freq: 340 * v, freqTo: 145 * v, dur: 0.11, gain: 0.11 });
    this.noiseBurst(b, b.now, { dur: 0.08, gain: 0.09, from: 1100 * v, to: 350 });
    this.blip(b, b.now + 0.14, { type: 'sawtooth', freq: 380 * v, freqTo: 155 * v, dur: 0.12, gain: 0.11 });
    this.noiseBurst(b, b.now + 0.14, { dur: 0.09, gain: 0.09, from: 1200 * v, to: 320 });
  }

  playTrailFail() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.03);
    this.blip(b, b.now, { type: 'triangle', freq: 150 * v, freqTo: 38 * v, dur: 0.24, gain: 0.18 });
    this.noiseBurst(b, b.now, { dur: 0.18, gain: 0.14, from: 700, to: 90 });
  }

  /** Dry Andean sandstone clay crackle & rumble when a crumbling ridge shakes/breaks. */
  playClayCrumble(collapsed = false) {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.05);
    if (collapsed) {
      this.noiseBurst(b, b.now, { dur: 0.34, gain: 0.18, from: 680 * v, to: 95 });
      this.blip(b, b.now, { type: 'triangle', freq: 130 * v, freqTo: 42 * v, dur: 0.24, gain: 0.15 });
      this.bandNoise(b, b.now + 0.08, { dur: 0.22, gain: 0.1, freqFrom: 1400 * v, freqTo: 420, q: 1.6 });
    } else {
      this.bandNoise(b, b.now, { dur: 0.14, gain: 0.09, freqFrom: 1200 * v, freqTo: 380, q: 2.2 });
      this.blip(b, b.now, { type: 'triangle', freq: 165 * v, freqTo: 95 * v, dur: 0.11, gain: 0.07 });
    }
  }

  /** Sweeping howling Andean mountain wind gust across the canyon spires. */
  playAndeanWindGust() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.04);
    this.bandNoise(b, b.now, {
      dur: 0.95,
      gain: 0.14,
      freqFrom: 360 * v,
      freqTo: 940 * v,
      q: 2.8,
    });
    this.bandNoise(b, b.now + 0.32, {
      dur: 0.95,
      gain: 0.12,
      freqFrom: 880 * v,
      freqTo: 290 * v,
      q: 2.4,
    });
    this.blip(b, b.now + 0.1, {
      type: 'sine',
      freq: 420 * v,
      freqTo: 690 * v,
      dur: 0.52,
      gain: 0.035,
    });
  }

  /** Tumbling canyon pebble stone bounce / impact clatter. */
  playPebbleClatter() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.08);
    this.bandNoise(b, b.now, { dur: 0.07, gain: 0.11, freqFrom: 1650 * v, freqTo: 520, q: 2.4 });
    this.blip(b, b.now, { type: 'triangle', freq: 260 * v, freqTo: 85 * v, dur: 0.09, gain: 0.11 });
    this.blip(b, b.now + 0.055, { type: 'triangle', freq: 210 * v, freqTo: 95 * v, dur: 0.06, gain: 0.07 });
  }

  /** Calming blue-gold ascending inhale chime while catching breath at an Apacheta cairn. */
  playBreathInhaleChime() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.02);
    this.blip(b, b.now, { type: 'sine', freq: 392 * v, freqTo: 523.25 * v, dur: 0.24, gain: 0.055 });
    this.blip(b, b.now + 0.1, { type: 'sine', freq: 587.33 * v, freqTo: 783.99 * v, dur: 0.28, gain: 0.045 });
  }

  /** Soft breathless exhale puff when altitude breath drops to 0%. */
  playWindedPuff() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.04);
    this.bandNoise(b, b.now, { dur: 0.26, gain: 0.13, freqFrom: 760 * v, freqTo: 240, q: 1.8 });
    this.blip(b, b.now + 0.04, { type: 'sine', freq: 290 * v, freqTo: 165 * v, dur: 0.22, gain: 0.07 });
  }

  /** Warm aromatic sip + bright herbal chime when picking up Té de Muña. */
  playMunaTeaSip() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.03);
    this.blip(b, b.now, { type: 'sine', freq: 340 * v, freqTo: 190 * v, dur: 0.11, gain: 0.08 });
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.blip(b, b.now + 0.07 + idx * 0.055, {
        type: 'triangle',
        freq: f * v,
        dur: 0.2,
        gain: 0.075,
      });
    });
  }

  /** Crisp, audible wooden rim-click count-in for the La Paz Plaza Jam. */
  playRimCountIn(isAccent = false) {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.018);
    const freq = (isAccent ? 1140 : 830) * v;
    // Resonant hardwood clave / rim body
    this.blip(b, b.now, {
      type: 'triangle',
      freq,
      freqTo: freq * 0.62,
      dur: 0.055,
      gain: isAccent ? 0.3 : 0.22,
    });
    // Crisp high-register stick click transient
    this.blip(b, b.now, {
      type: 'sine',
      freq: (isAccent ? 2150 : 1620) * v,
      freqTo: (isAccent ? 1280 : 980) * v,
      dur: 0.026,
      gain: isAccent ? 0.16 : 0.11,
    });
    this.bandNoise(b, b.now, {
      dur: 0.036,
      gain: isAccent ? 0.24 : 0.17,
      freqFrom: (isAccent ? 2550 : 1920) * v,
      freqTo: 950,
      q: 3.1,
    });
  }

  /**
   * Steady quarter-note wooden rim-click metronome pulse audible throughout both
   * Listen (CALL) and Play (RESPONSE) measures. Accented cleanly on beat 1.
   */
  playMetronomeTick(isDownbeat = false, phase: 'call' | 'response' = 'call') {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.015);
    const phaseBoost = phase === 'response' ? 1.1 : 1.0;
    const baseFreq = (isDownbeat ? 1040 : 760) * v;

    // Woody rim-click fundamental
    this.blip(b, b.now, {
      type: 'triangle',
      freq: baseFreq,
      freqTo: baseFreq * 0.64,
      dur: isDownbeat ? 0.05 : 0.04,
      gain: (isDownbeat ? 0.24 : 0.16) * phaseBoost,
    });
    // Clean upper wood snap so pulse cuts cleanly under cajón and guitar
    this.blip(b, b.now, {
      type: 'sine',
      freq: (isDownbeat ? 1980 : 1480) * v,
      freqTo: (isDownbeat ? 1180 : 880) * v,
      dur: 0.022,
      gain: (isDownbeat ? 0.13 : 0.085) * phaseBoost,
    });
    this.bandNoise(b, b.now, {
      dur: 0.028,
      gain: (isDownbeat ? 0.18 : 0.12) * phaseBoost,
      freqFrom: (isDownbeat ? 2400 : 1820) * v,
      freqTo: 920,
      q: 3.3,
    });
  }

  /**
   * Expressive, punchy Peruvian/Bolivian wooden cajón box drum synthesis.
   * - 'bass': deep, loud warm mahogany cabinet thump + low-mid body & palm knock
   * - 'slap': crisp, loud birch faceplate crack with resonant snare-wire sizzle
   */
  playCajonHit(kind: 'bass' | 'slap' = 'bass') {
    const b = this.begin();
    if (!b) return;
    const {ctx, out, now} = b;
    const v = this.vary(0.022);

    if (kind === 'bass') {
      // Deep resonant mahogany box fundamental (~148Hz -> 60Hz)
      const bodyOsc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      bodyOsc.type = 'sine';
      bodyOsc.frequency.setValueAtTime(148 * v, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(60 * v, now + 0.19);

      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(0.86, now + 0.005);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      bodyOsc.connect(bodyGain);
      bodyGain.connect(out);
      bodyOsc.start(now);
      bodyOsc.stop(now + 0.3);

      // Rich low-mid mahogany cavity resonance (carries punch on small speakers too)
      this.blip(b, now, {
        type: 'triangle',
        freq: 235 * v,
        freqTo: 106 * v,
        dur: 0.14,
        gain: 0.38,
      });

      // Tactile palm-to-wood body attack
      this.bandNoise(b, now, {
        dur: 0.062,
        gain: 0.34,
        freqFrom: 680 * v,
        freqTo: 185,
        q: 1.5,
      });

      // Crisp wood-plate knock transient for unmistakable beat onset
      this.bandNoise(b, now, {
        dur: 0.028,
        gain: 0.18,
        freqFrom: 1480 * v,
        freqTo: 620,
        q: 2.0,
      });
    } else {
      // Grounded box thump underneath the birch slap
      this.blip(b, now, {
        type: 'sine',
        freq: 170 * v,
        freqTo: 86 * v,
        dur: 0.075,
        gain: 0.26,
      });
      // Punchy birch faceplate wood crack
      this.blip(b, now, {
        type: 'triangle',
        freq: 410 * v,
        freqTo: 175 * v,
        dur: 0.088,
        gain: 0.42,
      });
      this.blip(b, now, {
        type: 'sine',
        freq: 760 * v,
        freqTo: 330 * v,
        dur: 0.048,
        gain: 0.26,
      });
      // Loud crisp snare-wire slap transient
      this.bandNoise(b, now, {
        dur: 0.105,
        gain: 0.52,
        freqFrom: 2700 * v,
        freqTo: 960,
        q: 1.25,
      });
      // Bright upper birch/snare air snap
      this.bandNoise(b, now + 0.005, {
        dur: 0.075,
        gain: 0.28,
        freqFrom: 4100 * v,
        freqTo: 1750,
        q: 1.0,
        filterType: 'highpass',
      });
    }
  }

  /**
   * Warm plucked acoustic guitar folk chord for La Paz Plaza Jam.
   * Staggers strings naturally (12ms strum roll) across traditional Andean folk harmonies
   * (Am, C, G, F, E7, Em, C-Finale) so every on-beat hit builds a real Bolivian melody.
   */
  playGuitarFolkChord(chordIndex: number, quality: 'perfect' | 'good' = 'perfect') {
    const b = this.begin();
    if (!b) return;
    const {ctx, out, now} = b;
    const v = this.vary(0.012);

    // Traditional Bolivian Huayño / folk guitar voicings (Hz)
    const CHORDS: number[][] = [
      [110.0, 164.81, 220.0, 261.63, 329.63], // 0: Am
      [130.81, 164.81, 196.0, 261.63, 329.63], // 1: C
      [98.0, 146.83, 196.0, 246.94, 293.66], // 2: G
      [87.31, 130.81, 174.61, 220.0, 261.63], // 3: F
      [82.41, 164.81, 207.65, 246.94, 329.63], // 4: E7
      [110.0, 164.81, 220.0, 261.63, 440.0], // 5: Am High Melody
      [130.81, 196.0, 261.63, 329.63, 392.0], // 6: C Bright
      [146.83, 220.0, 293.66, 349.23, 440.0], // 7: Dm
    ];
    const notes = CHORDS[((chordIndex % CHORDS.length) + CHORDS.length) % CHORDS.length];
    const isPerfect = quality === 'perfect';
    const baseDur = isPerfect ? 0.62 : 0.48;
    const gainScale = isPerfect ? 1.0 : 0.84;

    // Gentle acoustic pick brush across strings
    this.bandNoise(b, now, {
      dur: 0.065,
      gain: 0.055 * gainScale,
      freqFrom: 2800 * v,
      freqTo: 1100,
      q: 1.4,
    });

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.012;
      const f = freq * v;

      // Plucked string oscillator filtered with warm acoustic lowpass decay
      const osc = ctx.createOscillator();
      osc.type = idx < 2 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(1.1, t);
      filter.frequency.setValueAtTime(Math.min(4800, f * (isPerfect ? 7.5 : 5.5)), t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, f * 1.9), t + baseDur * 0.8);

      const g = ctx.createGain();
      const peak = (idx === 0 ? 0.13 : 0.095) * gainScale;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + baseDur);

      osc.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + baseDur + 0.03);
    });

    // Subtle top charango octave sparkle on Perfect hits
    if (isPerfect) {
      const topFreq = notes[notes.length - 1] * 2 * v;
      this.blip(b, now + 0.055, {
        type: 'triangle',
        freq: topFreq,
        dur: 0.28,
        gain: 0.055,
      });
    }
  }

  /** Damped palm-mute dead-string guitar flub ("chk-thud") when missing a beat. */
  playGuitarMissedMute() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.04);

    // Dead-string percussive palm scratch
    this.bandNoise(b, b.now, {
      dur: 0.095,
      gain: 0.2,
      freqFrom: 1500 * v,
      freqTo: 360,
      q: 1.8,
    });
    // Slightly detuned damped low strings
    this.blip(b, b.now, {
      type: 'sawtooth',
      freq: 118 * v,
      freqTo: 78 * v,
      dur: 0.11,
      gain: 0.11,
    });
    this.blip(b, b.now + 0.012, {
      type: 'triangle',
      freq: 127 * v,
      freqTo: 84 * v,
      dur: 0.1,
      gain: 0.1,
    });
  }

  /** Warm plaza crowd reaction: clapping & cheer on phrase clear, or soft "ohh" on miss. */
  playCrowdClapCheer(mode: 'phrase' | 'ohh') {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.04);

    if (mode === 'phrase') {
      // Lively bursts of warm plaza handclaps
      const claps = [0.0, 0.075, 0.135, 0.21, 0.285, 0.36];
      claps.forEach((dt, idx) => {
        this.bandNoise(b, b.now + dt, {
          dur: 0.055,
          gain: (idx % 2 === 0 ? 0.11 : 0.085),
          freqFrom: (1450 + idx * 110) * v,
          freqTo: 850,
          q: 2.1,
        });
      });
      // Upbeat Andean harmony accent
      this.blip(b, b.now + 0.04, {type: 'triangle', freq: 523.25 * v, dur: 0.18, gain: 0.065});
      this.blip(b, b.now + 0.14, {type: 'triangle', freq: 659.25 * v, dur: 0.24, gain: 0.07});
    } else {
      // Sympathetic gentle descending "ohh..." murmur
      this.blip(b, b.now + 0.03, {
        type: 'sine',
        freq: 315 * v,
        freqTo: 225 * v,
        dur: 0.26,
        gain: 0.065,
      });
      this.blip(b, b.now + 0.04, {
        type: 'triangle',
        freq: 265 * v,
        freqTo: 192 * v,
        dur: 0.28,
        gain: 0.045,
      });
    }
  }

  /**
   * Lush Final Victory Chord: sweeping 6-string Bolivian acoustic guitar + bright charango
   * shimmer + celebratory plaza crowd cheering & applause swell!
   */
  playPlazaVictoryChordAndCheer() {
    const b = this.begin();
    if (!b) return;
    const {ctx, out, now} = b;
    const v = this.vary(0.01);

    // 1. Grand sweeping 6-string acoustic C-major victory chord
    const guitarChord = [130.81, 196.0, 261.63, 329.63, 392.0, 523.25];
    guitarChord.forEach((freq, idx) => {
      const t = now + idx * 0.024;
      const f = freq * v;
      const osc = ctx.createOscillator();
      osc.type = idx < 2 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(5200, f * 8), t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(320, f * 2.2), t + 1.55);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.15 : 0.1, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.65);

      osc.connect(filter);
      filter.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 1.7);
    });

    // 2. Sparkling charango high flourish right after the chord bloom
    const charango = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    charango.forEach((f, i) => {
      this.blip(b, now + 0.18 + i * 0.036, {
        type: 'triangle',
        freq: f * v,
        dur: 0.72,
        gain: 0.075,
      });
    });

    // 3. Enthusiastic plaza crowd applause & cheering swell
    for (let i = 0; i < 18; i++) {
      const dt = 0.14 + i * 0.085 + (Math.random() * 0.035);
      this.bandNoise(b, now + dt, {
        dur: 0.065,
        gain: 0.095 * (1 - i / 24),
        freqFrom: (1300 + (i % 4) * 320) * this.vary(0.08),
        freqTo: 720,
        q: 1.9,
      });
    }
    // Warm cheering voice swell
    this.bandNoise(b, now + 0.2, {
      dur: 1.35,
      gain: 0.085,
      freqFrom: 950,
      freqTo: 620,
      q: 1.2,
    });
  }

  /** Bright 10-string Andean charango celebratory strum. */
  playCharangoVictoryStrum() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.02);
    // Traditional bright Andean charango re-entrant voicing (G-C-E-A-E)
    const strum1 = [392.0, 523.25, 659.25, 880.0, 659.25];
    strum1.forEach((f, i) => {
      this.blip(b, b.now + i * 0.032, { type: 'triangle', freq: f * v, dur: 0.34, gain: 0.075 });
      this.blip(b, b.now + i * 0.032, { type: 'sawtooth', freq: f * v, dur: 0.12, gain: 0.03 });
    });
    const strum2 = [440.0, 587.33, 783.99, 1046.5, 1318.51];
    strum2.forEach((f, i) => {
      this.blip(b, b.now + 0.28 + i * 0.036, { type: 'triangle', freq: f * v, dur: 0.55, gain: 0.08 });
    });
  }

  playCrispClick() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 1200 * v, dur: 0.015, gain: 0.1 });
  }

  playConfirmSelect() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 523.25 * v, dur: 0.1, gain: 0.08 });
    this.blip(b, b.now + 0.08, { type: 'sine', freq: 783.99 * v, dur: 0.15, gain: 0.1 });
  }

  playErrorBuzz() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sawtooth', freq: 150 * v, dur: 0.2, gain: 0.08 });
    this.blip(b, b.now, { type: 'sawtooth', freq: 159 * v, dur: 0.2, gain: 0.08 });
  }

  playCoinPickup() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'square', freq: 987.77 * v, dur: 0.1, gain: 0.08 });
    this.blip(b, b.now + 0.08, { type: 'square', freq: 1318.51 * v, dur: 0.2, gain: 0.08 });
  }

  playPowerupChime() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.06, { type: 'sine', freq: freq * v, dur: 0.15, gain: 0.06 });
    });
  }

  playVictoryFanfare() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [261.63, 329.63, 392.00, 523.25];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.1, { type: 'sawtooth', freq: freq * v, dur: 0.4, gain: 0.06 });
      this.blip(b, b.now + i * 0.1, { type: 'sine', freq: freq * v, dur: 0.4, gain: 0.04 });
    });
    const chordTime = notes.length * 0.1;
    notes.forEach((freq) => {
      this.blip(b, b.now + chordTime, { type: 'triangle', freq: freq * v, dur: 0.8, gain: 0.06 });
    });
  }

  playDefeatMotif() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [311.13, 261.63, 246.94, 196.00];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.15, { type: 'sawtooth', freq: freq * v, dur: 0.3, gain: 0.08 });
      this.blip(b, b.now + i * 0.15, { type: 'sine', freq: freq * 0.5 * v, dur: 0.35, gain: 0.06 });
    });
  }

  playLevelUpStinger() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.07, { type: 'sine', freq: freq * v, dur: 0.25, gain: 0.06 });
    });
    const tailTime = notes.length * 0.07;
    this.noiseBurst(b, b.now + tailTime, { dur: 0.8, gain: 0.05, from: 3000, to: 6000 });
    for (let i = 0; i < 5; i++) {
      this.blip(b, b.now + tailTime + i * 0.1, {
        type: 'sine',
        freq: (2000 + i * 500) * this.vary(0.1),
        dur: 0.2,
        gain: 0.03
      });
    }
  }
}

/** Shared singleton — import and use anywhere. */
export const gameAudio = new GameAudio();

// ============================================================================
// GENERAL UTILITIES & MATH HELPERS
// ============================================================================

export const clamp = (value: number, min: number, max: number): number => {
  return Math.max(min, Math.min(max, value));
};

export const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export const formatTime = (seconds: number): string => {
  const clamped = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(clamped / 60);
  const remaining = clamped % 60;
  return `${minutes}:${remaining.toString().padStart(2, '0')}`;
};

export const prepareCanvas = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void => {
  const scale = window.devicePixelRatio || 1;
  const displayWidth = Math.floor(width * scale);
  const displayHeight = Math.floor(height * scale);

  if (
    ctx.canvas.width !== displayWidth ||
    ctx.canvas.height !== displayHeight
  ) {
    ctx.canvas.width = displayWidth;
    ctx.canvas.height = displayHeight;
  }

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
};

export const createFixedStepper = (stepMs: number, maxSubSteps = 5) => {
  let lastTime = 0;
  let accumulator = 0;

  return (time: number, onStep: (deltaSeconds: number) => void): void => {
    if (lastTime === 0) {
      lastTime = time;
      return;
    }

    const frameMs = Math.min(time - lastTime, stepMs * maxSubSteps);
    lastTime = time;
    accumulator += frameMs;

    let steps = 0;
    while (accumulator >= stepMs && steps < maxSubSteps) {
      onStep(stepMs / 1000);
      accumulator -= stepMs;
      steps += 1;
    }
  };
};

/**
 * A 2D coordinate representing a position in the game world.
 */
export interface Position {
  x: number;
  y: number;
}

/**
 * An entity within the game.
 */
export interface Entity extends Position {
  id: string;
  type: string;
  width: number;
  height: number;
  vx: number;
  vy: number;
  [key: string]: any; // Allow flexible properties
}

/**
 * The current phase of the game.
 */
export type GamePhase =
  | 'START'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER'
  | 'VICTORY'
  | 'LEVEL_COMPLETE';

/**
 * The overall state of the game.
 */
export interface GameState {
  status: GamePhase;
  score: number;
  level: number;
  timer?: number;
  moves?: number;
  lives?: number;
  [key: string]: any; // Allow flexible properties
}

/**
 * The music track to be used in the game.
 */
export interface MusicTrack {
  name: string;
  url: string;
  description: string;
}

declare global {
  interface Window {
    PlaygroundSDK: any;
  }
}

/**
 * Configuration for a sprite sheet.
 */
export interface SpriteConfig {
  url: string;
  frameWidth?: number;
  frameHeight?: number;
  frameCount?: number;
}

/**
 * Preloads all assets defined in the manifest.
 * Returns a dictionary of loaded images (keyed by manifest ID) and a loading state.
 *
 * WARNING: Generated sprites already have transparent backgrounds removed server-side.
 * Do not run client-side `ctx.getImageData()` loops to strip backgrounds. If you ever
 * call `ctx.getImageData()`, wrap it in `try / catch` and fall back to raw `ctx.drawImage()`
 * in case an external asset fell back to `no-cors` loading.
 */
export function useAssets(manifest: Record<string, string>) {
  const [assets, setAssets] = useState<Record<string, HTMLImageElement | null>>(
    {},
  );
  const [isReady, setIsReady] = useState(false);
  const assetLoadTimeoutMs = 15000;

  // Stringify the manifest to prevent infinite re-renders if an inline object is passed
  const manifestStr = JSON.stringify(manifest);

  useEffect(() => {
    const currentManifest = JSON.parse(manifestStr) as Record<string, string>;
    const urls = Object.entries(currentManifest);
    setIsReady(false);
    if (urls.length === 0) {
      setAssets({});
      setIsReady(true);
      return;
    }

    let cancelled = false;
    const pending = new Set(urls.map(([id]) => id));
    const images: HTMLImageElement[] = [];
    const loadedAssets: Record<string, HTMLImageElement | null> = {};

    const finish = () => {
      if (cancelled) return;
      setAssets(loadedAssets);
      setIsReady(true);
    };

    const settle = (id: string, image: HTMLImageElement | null) => {
      if (!pending.delete(id)) return;
      loadedAssets[id] = image;
      if (pending.size === 0) {
        window.clearTimeout(timeoutId);
        finish();
      }
    };

    const timeoutId = window.setTimeout(() => {
      pending.forEach((id) => {
        console.warn(
          `[AssetPreloader] Timed out loading asset: ${id} at ${currentManifest[id]}`,
        );
        loadedAssets[id] = null;
      });
      pending.clear();
      finish();
    }, assetLoadTimeoutMs);

    urls.forEach(([id, url]) => {
      const img = new Image();
      images.push(img);
      let retriedWithoutCors = false;
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        settle(id, img);
      };
      img.onerror = () => {
        if (!retriedWithoutCors) {
          retriedWithoutCors = true;
          img.removeAttribute('crossorigin');
          img.src = url;
          return;
        }
        console.warn(`[AssetPreloader] Failed to load asset: ${id} at ${url}`);
        settle(id, null);
      };
      img.src = url;
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      images.forEach((img) => {
        img.onload = null;
        img.onerror = null;
      });
    };
  }, [manifestStr]);

  return {assets, isReady};
}

/**
 * Safely draws an entire image asset on the canvas. If the asset failed to load,
 * falls back to rendering a primitive geometric shape to prevent crashing.
 *
 * Note: Draws from top-left (consistent with standard Canvas drawImage).
 *
 * WARNING: This draws the WHOLE source image (5-arg drawImage) and does not support
 * frame extraction. For animated spritesheets, use the `html-sprite-renderer` skill
 * (`SpriteRenderer` class) instead.
 */
export function drawAsset(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  fallbackDraw: (ctx: CanvasRenderingContext2D) => void,
) {
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, x, y, w, h);
  } else {
    fallbackDraw(ctx);
  }
}

/**
 * Robust background drawing function.
 * If a background image is provided, it draws it covering the full canvas width and height.
 * If camera coordinates are provided, it can optionally do parallax scrolling.
 * If the image fails to load, it falls back to a solid color.
 */
export function drawBackground(
  ctx: CanvasRenderingContext2D,
  bgImg: HTMLImageElement | null | undefined,
  canvasWidth: number,
  canvasHeight: number,
  fallbackColor = '#222222',
  camX = 0,
  camY = 0,
) {
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    // Parallax logic: scroll the background slightly slower than the camera
    const parallaxFactor = 0.5;
    const bgX = (camX * parallaxFactor) % canvasWidth;
    const bgY = (camY * parallaxFactor) % canvasHeight;

    // Draw a 2x2 grid of the background image to ensure the whole screen is covered during scrolling
    ctx.drawImage(bgImg, -bgX, -bgY, canvasWidth, canvasHeight);
    ctx.drawImage(bgImg, -bgX + canvasWidth, -bgY, canvasWidth, canvasHeight);
    ctx.drawImage(bgImg, -bgX, -bgY + canvasHeight, canvasWidth, canvasHeight);
    ctx.drawImage(
      bgImg,
      -bgX + canvasWidth,
      -bgY + canvasHeight,
      canvasWidth,
      canvasHeight,
    );
  } else {
    // Fallback to solid color
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }
}

const MOBILE_MAX_WIDTH_PX = 768;

function computeIsMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const ua =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );
  const isIpadOs =
    /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const small = window.innerWidth < MOBILE_MAX_WIDTH_PX;
  return ua || isIpadOs || coarsePointer || small;
}

/**
 * Detect mobile/touch devices.
 * Checks user agent (including iPadOS desktop-class UA), coarse pointer
 * capability, and viewport width, and reacts to both viewport resize and
 * DevTools touch-emulation media query changes.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(computeIsMobile);

  useEffect(() => {
    const update = () => {
      setIsMobile(computeIsMobile());
    };
    window.addEventListener('resize', update);
    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    mql?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      mql?.removeEventListener?.('change', update);
    };
  }, []);

  return isMobile;
}
