/**
 * Lightweight haptic feedback utility using the standard Navigator Vibration API.
 * Gracefully no-ops on unsupported browsers/devices or when prefers-reduced-motion is enabled.
 */

function canVibrate(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  if (typeof navigator.vibrate !== 'function') {
    return false;
  }
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
  } catch {
    // Ignore media query check failures
  }
  return true;
}

function trigger(pattern: number | number[]): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Some browsers throw if called without prior user activation; fail silently
  }
}

/** Crisp light tap for standard buttons, toggles, and navigation */
export function hapticTap(): void {
  trigger(10);
}

/** Slightly stronger tactile pulse for primary actions (send, voice, preview) */
export function hapticMedium(): void {
  trigger(18);
}

/** Gentle double-pulse when an AI message or build completes */
export function hapticMessageArrival(): void {
  trigger([8, 28, 14]);
}

/** Celebratory subtle feedback for build ready / copy / save */
export function hapticSuccess(): void {
  trigger([12, 32, 18]);
}

/** Distinct double-buzz for errors or destructive confirmation */
export function hapticError(): void {
  trigger([24, 40, 24]);
}
