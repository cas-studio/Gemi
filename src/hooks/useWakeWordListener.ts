import { useEffect, useRef, useState } from 'react';
import { matchWakeWord } from '../utils/wakeWord.js';
import { hapticSuccess } from '../utils/haptics.js';

export type WakeListenerStatus =
  | 'off'
  | 'listening'
  | 'paused'
  | 'permission_denied'
  | 'unsupported';

interface UseWakeWordListenerOptions {
  enabled: boolean;
  wakeWord: string;
  paused: boolean;
  onDetected: (commandAfterWakeWord: string) => void;
}

function playWakeChime(): void {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc2.frequency.setValueAtTime(880, now + 0.08); // A5

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.12);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.26);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Ignore Web Audio restriction errors
  }
}

export function useWakeWordListener({
  enabled,
  wakeWord,
  paused,
  onDetected,
}: UseWakeWordListenerOptions): { status: WakeListenerStatus; isSupported: boolean } {
  const isSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const [status, setStatus] = useState<WakeListenerStatus>(() => {
    if (!isSupported) return 'unsupported';
    if (!enabled) return 'off';
    return paused ? 'paused' : 'listening';
  });

  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  const wakeWordRef = useRef(wakeWord);
  wakeWordRef.current = wakeWord;

  const lastTriggerAtRef = useRef<number>(0);

  useEffect(() => {
    if (!isSupported) {
      setStatus('unsupported');
      return;
    }
    if (!enabled) {
      setStatus('off');
      return;
    }
    if (paused) {
      setStatus('paused');
      return;
    }

    let cancelled = false;
    let restartTimer: ReturnType<typeof setTimeout> | null = null;
    let recognition: any = null;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    const startRecognition = () => {
      if (cancelled || document.hidden) return;
      try {
        recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';
        recognition.maxAlternatives = 2;

        recognition.onstart = () => {
          if (!cancelled) setStatus('listening');
        };

        recognition.onresult = (event: any) => {
          if (cancelled) return;
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            for (let alt = 0; alt < res.length; alt++) {
              const spoken = res[alt]?.transcript || '';
              const check = matchWakeWord(spoken, wakeWordRef.current);
              if (check.matched) {
                const now = Date.now();
                if (now - lastTriggerAtRef.current < 2200) return;
                // If user said extra words after wake word, wait briefly for final phrase if interim is tiny
                if (!res.isFinal && check.commandAfterWakeWord.length > 0 && check.commandAfterWakeWord.length < 4) {
                  continue;
                }
                lastTriggerAtRef.current = now;
                try {
                  recognition?.abort();
                } catch {
                  // Ignore
                }
                hapticSuccess();
                playWakeChime();
                onDetectedRef.current(check.commandAfterWakeWord);
                return;
              }
            }
          }
        };

        recognition.onerror = (event: any) => {
          if (cancelled) return;
          const err = event?.error;
          if (err === 'not-allowed' || err === 'service-not-allowed') {
            setStatus('permission_denied');
            cancelled = true;
          }
        };

        recognition.onend = () => {
          if (cancelled || document.hidden) return;
          restartTimer = setTimeout(() => {
            if (!cancelled && !document.hidden) {
              startRecognition();
            }
          }, 450);
        };

        recognition.start();
      } catch {
        if (!cancelled) {
          restartTimer = setTimeout(() => {
            if (!cancelled && !document.hidden) startRecognition();
          }, 1200);
        }
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        try {
          recognition?.abort();
        } catch {
          // Ignore
        }
        if (!cancelled) setStatus('paused');
      } else if (!cancelled) {
        startRecognition();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    startRecognition();

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (restartTimer) clearTimeout(restartTimer);
      if (recognition) {
        try {
          recognition.onstart = null;
          recognition.onresult = null;
          recognition.onerror = null;
          recognition.onend = null;
          recognition.abort();
        } catch {
          // Ignore
        }
      }
    };
  }, [enabled, paused, isSupported]);

  return { status, isSupported };
}
