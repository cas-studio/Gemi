// Bulletproof Microphone State Machine for CAS AI STUDIO
// Optimized for Android Chrome, mobile WebViews, and desktop browsers

export type MicState = 'IDLE' | 'LISTENING' | 'PROCESSING' | 'ERROR';

export interface MicError {
  type: 'permission_denied' | 'no_speech' | 'network' | 'unsupported' | 'unknown';
  message: string;
}

type StateListener = (state: MicState) => void;
type TranscriptListener = (transcript: string, isFinal: boolean) => void;
type ErrorListener = (error: MicError) => void;

class VoiceInputManager {
  private static instance: VoiceInputManager;
  private state: MicState = 'IDLE';
  private recognition: any = null;
  private activeStream: MediaStream | null = null;
  private stateListeners: Set<StateListener> = new Set();
  private transcriptListeners: Set<TranscriptListener> = new Set();
  private errorListeners: Set<ErrorListener> = new Set();
  private isStopping = false;
  private autoRestart = false;

  private constructor() {
    // Android lifecycle: release microphone cleanly when app goes to background or screen locks
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.state === 'LISTENING') {
          this.stop();
        }
      });
    }
  }

  public static getInstance(): VoiceInputManager {
    if (!VoiceInputManager.instance) {
      VoiceInputManager.instance = new VoiceInputManager();
    }
    return VoiceInputManager.instance;
  }

  public getState(): MicState {
    return this.state;
  }

  public onStateChange(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => this.stateListeners.delete(listener);
  }

  public onTranscript(listener: TranscriptListener): () => void {
    this.transcriptListeners.add(listener);
    return () => this.transcriptListeners.delete(listener);
  }

  public onError(listener: ErrorListener): () => void {
    this.errorListeners.add(listener);
    return () => this.errorListeners.delete(listener);
  }

  private setState(newState: MicState) {
    if (this.state !== newState) {
      this.state = newState;
      this.stateListeners.forEach((l) => {
        try {
          l(newState);
        } catch (e) {
          console.warn('Error in state listener:', e);
        }
      });
    }
  }

  private emitTranscript(text: string, isFinal: boolean) {
    this.transcriptListeners.forEach((l) => {
      try {
        l(text, isFinal);
      } catch (e) {
        console.warn('Error in transcript listener:', e);
      }
    });
  }

  private emitError(error: MicError) {
    this.setState('ERROR');
    this.errorListeners.forEach((l) => {
      try {
        l(error);
      } catch (e) {
        console.warn('Error in error listener:', e);
      }
    });
  }

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return Boolean(
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition
    );
  }

  public async start(options?: { continuous?: boolean; lang?: string }): Promise<boolean> {
    if (!this.isSupported()) {
      this.emitError({
        type: 'unsupported',
        message: 'Voice input is not supported in this browser.',
      });
      return false;
    }

    // Stop any active session cleanly before starting a new one
    this.stopAllInternal();
    this.isStopping = false;

    // Step 1: Ensure OS/browser microphone permission is verified via getUserMedia
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Immediately stop media stream tracks so hardware lock is released for SpeechRecognition
        stream.getTracks().forEach((track) => track.stop());
      }
    } catch (err: any) {
      const isDenied =
        err?.name === 'NotAllowedError' ||
        err?.name === 'PermissionDeniedError' ||
        err?.message?.includes('denied');

      if (isDenied) {
        this.emitError({
          type: 'permission_denied',
          message: 'Microphone permission is required for voice input.',
        });
        return false;
      }
    }

    // Step 2: Initialize SpeechRecognition with clean event bindings
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = options?.continuous ?? false;
      recognition.interimResults = true;
      recognition.lang = options?.lang || 'en-US';
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        this.setState('LISTENING');
      };

      recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const res = event.results[i];
          if (res.isFinal) {
            finalTranscript += res[0].transcript;
          } else {
            interimTranscript += res[0].transcript;
          }
        }

        const deliveredText = (finalTranscript || interimTranscript).trim();
        if (deliveredText) {
          this.emitTranscript(deliveredText, Boolean(finalTranscript));
        }
      };

      recognition.onerror = (event: any) => {
        if (this.isStopping) return;

        const errType = event?.error;
        if (errType === 'not-allowed') {
          this.emitError({
            type: 'permission_denied',
            message: 'Microphone permission is required for voice input.',
          });
        } else if (errType === 'no-speech') {
          // Normal timeout when user stopped speaking
          this.setState('IDLE');
        } else if (errType === 'aborted') {
          this.setState('IDLE');
        } else if (errType === 'network') {
          this.emitError({
            type: 'network',
            message: 'Network issue during voice recognition. Please retry.',
          });
        } else {
          this.setState('IDLE');
        }
      };

      recognition.onend = () => {
        if (this.isStopping) {
          this.setState('IDLE');
          return;
        }

        if (this.autoRestart && this.state === 'LISTENING') {
          try {
            recognition.start();
            return;
          } catch {}
        }

        if (this.state !== 'ERROR') {
          this.setState('IDLE');
        }
      };

      this.recognition = recognition;
      recognition.start();
      return true;
    } catch (e: any) {
      console.warn('Failed to start recognition instance:', e);
      this.setState('IDLE');
      return false;
    }
  }

  public stop(): void {
    this.isStopping = true;
    this.autoRestart = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {}
    }
    this.stopAllInternal();
    this.setState('IDLE');
  }

  public abort(): void {
    this.isStopping = true;
    this.autoRestart = false;
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {}
    }
    this.stopAllInternal();
    this.setState('IDLE');
  }

  private stopAllInternal(): void {
    if (this.recognition) {
      try {
        this.recognition.onstart = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch {}
      this.recognition = null;
    }

    if (this.activeStream) {
      try {
        this.activeStream.getTracks().forEach((t) => t.stop());
      } catch {}
      this.activeStream = null;
    }
  }
}

export const voiceInput = VoiceInputManager.getInstance();
