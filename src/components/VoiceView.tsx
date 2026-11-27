import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { Orb3D } from './Orb3D.js';
import {
  Mic,
  Volume2,
  BrainCircuit,
  PhoneOff,
  Sparkles,
  Settings2,
  RefreshCw,
} from 'lucide-react';

export const VoiceView: React.FC = () => {
  const { user, openLoginModal } = useAuth();
  const [voiceState, setVoiceState] = useState<'listening' | 'thinking' | 'speaking'>('listening');
  const [transcript, setTranscript] = useState('');
  const [lastAiResponse, setLastAiResponse] = useState('Hello! I am CAS Voice. Speak naturally, I am listening.');
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<'Kore' | 'Fenrir' | 'Puck' | 'Zephyr'>('Kore');
  const [dialogueHistory, setDialogueHistory] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);

  const recognitionRef = useRef<any>(null);

  // Initialize Web Speech Recognition
  const startListeningCycle = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.');
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {}
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setVoiceState('listening');
    };

    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          const finalTranscript = event.results[i][0].transcript;
          setTranscript(finalTranscript);
          processSpokenInput(finalTranscript);
        } else {
          interim += event.results[i][0].transcript;
          setTranscript(interim);
        }
      }
    };

    recognition.onerror = (e: any) => {
      console.warn('Speech recognition status:', e);
      if (isVoiceActive) {
        setTimeout(startListeningCycle, 1200);
      }
    };

    recognition.onend = () => {
      // If voice is active and we are still in listening state, restart
      if (isVoiceActive && voiceState === 'listening') {
        setTimeout(startListeningCycle, 800);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {}
  };

  const processSpokenInput = async (userInput: string) => {
    if (!userInput.trim()) return;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }

    setVoiceState('thinking');
    setDialogueHistory((prev) => [...prev, { role: 'user', text: userInput }]);

    try {
      const res = await api.sendVoiceInteraction(userInput, selectedVoice);
      setLastAiResponse(res.text);
      setDialogueHistory((prev) => [...prev, { role: 'assistant', text: res.text }]);
      speakResponse(res.text, res.audioBase64);
    } catch (err: unknown) {
      console.error('Voice interaction error:', err);
      const fallback = "I'm having trouble processing that right now. Let's try again.";
      setLastAiResponse(fallback);
      speakResponse(fallback);
    }
  };

  const speakResponse = (text: string, base64Audio?: string) => {
    setVoiceState('speaking');

    if (base64Audio) {
      try {
        const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
        audio.onended = () => {
          if (isVoiceActive) {
            setVoiceState('listening');
            startListeningCycle();
          }
        };
        audio.play().catch(() => speakWithWebSpeech(text));
        return;
      } catch {
        speakWithWebSpeech(text);
        return;
      }
    }

    speakWithWebSpeech(text);
  };

  const speakWithWebSpeech = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.onend = () => {
        if (isVoiceActive) {
          setVoiceState('listening');
          startListeningCycle();
        }
      };
      utterance.onerror = () => {
        if (isVoiceActive) {
          setVoiceState('listening');
          startListeningCycle();
        }
      };
      window.speechSynthesis.speak(utterance);
    } else {
      // Fallback
      setTimeout(() => {
        if (isVoiceActive) {
          setVoiceState('listening');
          startListeningCycle();
        }
      }, 3000);
    }
  };

  const toggleVoiceMode = () => {
    if (!user) {
      openLoginModal();
      return;
    }

    if (isVoiceActive) {
      setIsVoiceActive(false);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } else {
      setIsVoiceActive(true);
      setVoiceState('listening');
      startListeningCycle();
    }
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-between p-6 sm:p-12 relative overflow-hidden bg-[#07090e]">
      {/* Background radial atmosphere */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-tr from-cyan-500/10 via-purple-600/10 to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* Top Header Controls */}
      <div className="w-full max-w-4xl flex items-center justify-between glass-panel p-4 rounded-2xl border border-white/10 z-10">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-wide">CAS Voice</h1>
            <p className="text-xs text-slate-400">Cinematic real-time multimodal dialogue</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 hidden sm:inline">Persona:</span>
            <select
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value as any)}
              className="bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-cyan-400 font-semibold focus:outline-none focus:border-cyan-400 cursor-pointer"
            >
              <option value="Kore">Kore (Warm & Natural)</option>
              <option value="Fenrir">Fenrir (Authoritative)</option>
              <option value="Puck">Puck (Energetic)</option>
              <option value="Zephyr">Zephyr (Futuristic)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Center 3D Glowing Orb & Cinematic States */}
      <div className="flex flex-col items-center justify-center my-8 z-10 text-center">
        <div className="relative mb-6">
          <Orb3D state={voiceState} size={320} />
        </div>

        {/* State Label & Icon */}
        <div className="flex items-center justify-center gap-2 mb-3">
          {voiceState === 'listening' && (
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-semibold text-sm shadow-lg shadow-cyan-500/20 animate-pulse">
              <Mic className="w-4 h-4" />
              <span>Listening…</span>
            </div>
          )}

          {voiceState === 'thinking' && (
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-300 font-semibold text-sm shadow-lg shadow-purple-500/20 animate-pulse">
              <BrainCircuit className="w-4 h-4 animate-spin" />
              <span>Thinking…</span>
            </div>
          )}

          {voiceState === 'speaking' && (
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-semibold text-sm shadow-lg shadow-emerald-500/20 animate-pulse">
              <Volume2 className="w-4 h-4" />
              <span>Speaking…</span>
            </div>
          )}
        </div>

        {/* Dynamic Transcript & Speech Text */}
        <div className="max-w-xl mx-auto px-4 min-h-[64px] flex items-center justify-center">
          {voiceState === 'listening' && (
            <p className="text-sm text-slate-300 italic">
              {transcript ? `"${transcript}"` : 'Say something like: "Give me 3 fresh ideas for a modern AI application"'}
            </p>
          )}

          {voiceState === 'thinking' && (
            <p className="text-sm text-purple-300/90 font-medium">
              Formulating thoughtful conversational insights...
            </p>
          )}

          {voiceState === 'speaking' && (
            <p className="text-sm font-medium text-slate-100">
              "{lastAiResponse}"
            </p>
          )}
        </div>
      </div>

      {/* Bottom Session Controls */}
      <div className="w-full max-w-md flex flex-col items-center gap-4 z-10">
        <button
          onClick={toggleVoiceMode}
          className={`flex items-center gap-3 py-3.5 px-8 rounded-full font-bold text-sm shadow-xl transition-all active:scale-95 ${
            isVoiceActive
              ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30'
              : 'bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white shadow-cyan-500/30'
          }`}
        >
          {isVoiceActive ? (
            <>
              <PhoneOff className="w-5 h-5" />
              <span>End Voice Session</span>
            </>
          ) : (
            <>
              <Mic className="w-5 h-5" />
              <span>Start Voice Session</span>
            </>
          )}
        </button>

        <p className="text-[11px] text-slate-500 text-center">
          Flow: Listening → Thinking → Speaking → Listening • Powered by CAS Voice Engine
        </p>
      </div>
    </div>
  );
};
