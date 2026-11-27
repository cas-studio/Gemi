import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { type KiroAIState } from './KiroCore3D.js';
import { BlackOrbBot } from './BlackOrbBot.js';
import { voiceInput } from '../services/voiceInputManager.js';
import { Mic, MicOff, PhoneOff, Volume2, VolumeX, Sparkles, AlertCircle } from 'lucide-react';

interface MobileVoiceViewProps {
  onBack: () => void;
}

export const MobileVoiceView: React.FC<MobileVoiceViewProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [voiceState, setVoiceState] = useState<KiroAIState>('listening');
  const [transcript, setTranscript] = useState('');
  const [lastAiResponse, setLastAiResponse] = useState('Hello! Speak naturally, I am listening.');
  const [isMuted, setIsMuted] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const animIdRef = useRef<number | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize microphone volume detection
  useEffect(() => {
    let animId: number;

    const setupMicVolume = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const checkVol = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          setAudioVolume(Math.min(1, avg / 128));
          animId = requestAnimationFrame(checkVol);
          animIdRef.current = animId;
        };
        checkVol();
      } catch {
        // Fallback if audio context isn't granted immediately
      }
    };

    setupMicVolume();

    // Hook up voiceInput manager
    const unsubTranscript = voiceInput.onTranscript((text, isFinal) => {
      setTranscript(text);
      if (isFinal && text.trim().length > 0 && !isMuted) {
        processUserInput(text);
      }
    });

    const unsubError = voiceInput.onError((err) => {
      if (err.type === 'permission_denied') {
        setPermissionError('Microphone permission is required for voice input.');
      }
      setVoiceState('idle');
    });

    // Start initial listening session
    voiceInput.start({ continuous: true });

    return () => {
      unsubTranscript();
      unsubError();
      voiceInput.stop();
      if (animIdRef.current) cancelAnimationFrame(animIdRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [user]);

  const processUserInput = async (text: string) => {
    if (!text.trim() || isMuted) return;

    setVoiceState('thinking');
    voiceInput.stop();

    try {
      const res = await api.sendVoiceInteraction(text, user?.settings?.voice || 'Kore');
      setLastAiResponse(res.text);
      speakAudio(res.text, res.audioBase64);
    } catch {
      const fallback = "I'm listening, please say that again.";
      setLastAiResponse(fallback);
      speakAudio(fallback);
    }
  };

  const speakAudio = (text: string, base64Audio?: string) => {
    setVoiceState('speaking');

    if (base64Audio) {
      const audio = new Audio(`data:audio/mp3;base64,${base64Audio}`);
      activeAudioRef.current = audio;
      audio.onended = () => {
        setVoiceState('listening');
        if (!isMuted) {
          voiceInput.start({ continuous: true });
        }
      };
      audio.onerror = () => {
        fallbackBrowserTTS(text);
      };
      audio.play().catch(() => {
        fallbackBrowserTTS(text);
      });
    } else {
      fallbackBrowserTTS(text);
    }
  };

  const fallbackBrowserTTS = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onend = () => {
        setVoiceState('listening');
        if (!isMuted) {
          voiceInput.start({ continuous: true });
        }
      };
      utterance.onerror = () => {
        setVoiceState('listening');
        if (!isMuted) {
          voiceInput.start({ continuous: true });
        }
      };
      window.speechSynthesis.speak(utterance);
    } else {
      setVoiceState('listening');
      if (!isMuted) {
        voiceInput.start({ continuous: true });
      }
    }
  };

  const toggleMute = () => {
    if (!isMuted) {
      voiceInput.stop();
      setIsMuted(true);
      setVoiceState('idle');
    } else {
      setIsMuted(false);
      setVoiceState('listening');
      voiceInput.start({ continuous: true });
    }
  };

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-[#05070c] relative overflow-hidden select-none">
      {/* Ambient Radial Mesh Glow */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-sky-500/15 filter blur-[90px] animate-pulse-slow" />
        <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-purple-500/15 filter blur-[90px]" />
      </div>

      {/* Header */}
      <div className="relative z-10 p-5 flex items-center justify-between border-b border-white/5 bg-slate-950/40 backdrop-blur-md">
        <div>
          <span className="text-[10px] font-bold tracking-widest text-sky-400 uppercase block">
            KiroAI Voice Studio
          </span>
          <h2 className="text-base font-bold text-white tracking-tight">Real-Time Dialogue</h2>
        </div>

        <button
          onClick={onBack}
          className="p-2.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
          title="Exit Voice"
        >
          <PhoneOff className="w-5 h-5 text-rose-400" />
        </button>
      </div>

      {/* Permission Error Banner */}
      {permissionError && (
        <div className="relative z-20 m-4 p-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{permissionError}</span>
          </div>
          <button
            onClick={() => {
              setPermissionError(null);
              voiceInput.start({ continuous: true });
            }}
            className="py-1 px-3 bg-amber-500 text-black font-bold text-xs rounded-full active:scale-95 transition-all"
          >
            Retry
          </button>
        </div>
      )}

      {/* Central 3D Celestial Core Display from Video Reference */}
      <div className="flex-1 flex flex-col items-center justify-center relative z-10 px-6 space-y-6">
        <div className="relative">
          <BlackOrbBot
            state={voiceState}
            size={168}
            showShadow={true}
          />

          {/* Glowing State Badge */}
          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap">
            <span
              className={`px-4 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase border backdrop-blur-xl shadow-lg transition-all ${
                voiceState === 'listening'
                  ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                  : voiceState === 'thinking'
                  ? 'bg-purple-500/15 border-purple-500/30 text-purple-300'
                  : voiceState === 'speaking'
                  ? 'bg-pink-500/15 border-pink-500/30 text-pink-300'
                  : 'bg-slate-800/60 border-white/10 text-slate-400'
              }`}
            >
              {voiceState === 'listening' && 'Listening…'}
              {voiceState === 'thinking' && 'Thinking…'}
              {voiceState === 'speaking' && 'Speaking…'}
              {voiceState === 'idle' && 'Paused'}
            </span>
          </div>
        </div>

        {/* Live Conversation Subtitles */}
        <div className="w-full max-w-md text-center space-y-2 pt-4">
          {transcript && (
            <p className="text-sm text-slate-300 italic px-4 line-clamp-2 animate-in fade-in">
              "{transcript}"
            </p>
          )}

          <p className="text-base sm:text-lg font-medium text-white px-4 leading-relaxed">
            {lastAiResponse}
          </p>
        </div>
      </div>

      {/* Footer Controls */}
      <div className="relative z-10 p-6 flex items-center justify-center gap-6 border-t border-white/5 bg-slate-950/40 backdrop-blur-md">
        <button
          onClick={toggleMute}
          className={`w-14 h-14 rounded-full flex items-center justify-center transition-all shadow-lg active:scale-95 ${
            isMuted
              ? 'bg-rose-500 text-white'
              : 'bg-white/10 hover:bg-white/15 text-white'
          }`}
          title={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
        </button>

        <button
          onClick={onBack}
          className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-lg shadow-rose-600/30 active:scale-95 transition-all"
          title="End Voice Session"
        >
          <PhoneOff className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
