import React, { useState, useEffect, useRef } from 'react';
import { X, Mic, MicOff, Radio, SlidersHorizontal } from 'lucide-react';
import { voiceInput } from '../services/voiceInputManager.js';
import { api } from '../services/api.js';
import { BlackOrbBot } from './BlackOrbBot.js';
import { DEFAULT_WAKE_WORD } from '../utils/wakeWord.js';

interface VoiceDialogueModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendUserVoiceText?: (text: string) => void;
  wakeWord?: string;
  wakeWordEnabled?: boolean;
  initialPrompt?: string;
  onOpenWakeWordSettings?: () => void;
}

export const VoiceDialogueModal: React.FC<VoiceDialogueModalProps> = ({
  isOpen,
  onClose,
  onSendUserVoiceText,
  wakeWord = DEFAULT_WAKE_WORD,
  wakeWordEnabled = false,
  initialPrompt,
  onOpenWakeWordSettings,
}) => {
  const [isListening, setIsListening] = useState(true);
  const [transcript, setVoiceTranscript] = useState('');
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [aiResponseText, setAiResponseText] = useState('Listening... Speak freely with Gemi AI');
  const activeRef = useRef(false);
  const handledInitialPromptRef = useRef(false);

  const handleVoiceQuery = async (query: string) => {
    if (!activeRef.current) return;
    setIsListening(false);
    voiceInput.stop();
    setAiSpeaking(true);
    setAiResponseText(`Thinking about: "${query}"...`);

    try {
      // Skip blocking server TTS since this modal speaks via native SpeechSynthesis -> ~200ms replies
      const res = await api.sendVoiceInteraction(query, undefined, { skipTts: true });
      if (!activeRef.current) return;

      const cleanText = res.text.replace(/```[\s\S]*?```/g, '').replace(/[#*_`]/g, '');
      setAiResponseText(cleanText);
      onSendUserVoiceText?.(query);

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(cleanText);
        u.rate = 1.05;
        u.pitch = 1.0;
        u.onend = () => {
          if (!activeRef.current) return;
          setAiSpeaking(false);
          setIsListening(true);
          setVoiceTranscript('');
          setAiResponseText('Listening... Speak again or ask a follow-up');
          voiceInput.start({ continuous: true });
        };
        u.onerror = () => {
          if (!activeRef.current) return;
          setAiSpeaking(false);
          setIsListening(true);
        };
        window.speechSynthesis.speak(u);
      } else {
        setAiSpeaking(false);
        setIsListening(true);
      }
    } catch {
      if (!activeRef.current) return;
      setAiSpeaking(false);
      setIsListening(true);
      setAiResponseText("I'm ready. Please speak again.");
      voiceInput.start({ continuous: true });
    }
  };

  useEffect(() => {
    if (!isOpen) {
      activeRef.current = false;
      handledInitialPromptRef.current = false;
      return;
    }

    activeRef.current = true;
    const unsubscribeTranscript = voiceInput.onTranscript((text, isFinal) => {
      if (!activeRef.current) return;
      setVoiceTranscript(text);
      if (isFinal && text.trim().length > 2) {
        handleVoiceQuery(text.trim());
      }
    });

    const startSession = async () => {
      const trimmedInitial = (initialPrompt || '').trim();
      if (trimmedInitial && !handledInitialPromptRef.current) {
        handledInitialPromptRef.current = true;
        setVoiceTranscript(trimmedInitial);
        await handleVoiceQuery(trimmedInitial);
        return;
      }

      setVoiceTranscript('');
      setAiResponseText('Listening... Speak freely with Gemi AI');
      setIsListening(true);
      await voiceInput.start({ continuous: true });
    };

    startSession();

    return () => {
      activeRef.current = false;
      unsubscribeTranscript();
      voiceInput.stop();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isOpen, initialPrompt]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[125] flex items-center justify-center p-4 bg-black/90 backdrop-blur-2xl animate-in fade-in">
      <div
        className="relative w-full max-w-lg bg-gradient-to-b from-[#1b1c1e] to-[#131314] border border-[#2e2f30] rounded-3xl p-8 flex flex-col items-center justify-between text-center min-h-[460px] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Radio className="w-4 h-4 text-[#E95C5A] animate-pulse shrink-0" />
            <span className="text-xs font-bold bg-gradient-to-r from-[#4A88F7] via-[#B865D6] to-[#E95C5A] bg-clip-text text-transparent tracking-wider uppercase truncate">
              Gemi Live Voice
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenWakeWordSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWakeWordSettings();
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-slate-300 transition-colors"
                title="Customize wake word"
              >
                <SlidersHorizontal className="w-3 h-3 text-[#4A88F7]" />
                <span className="max-w-[110px] truncate">{wakeWord}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close voice dialogue"
              className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 3D Floating Black Orb Bot */}
        <div className="relative my-6 flex items-center justify-center">
          <BlackOrbBot
            size={128}
            state={aiSpeaking ? 'speaking' : isListening ? 'listening' : 'idle'}
            showShadow={true}
          />
        </div>

        {/* Live Subtitle / Spoken transcript */}
        <div className="w-full space-y-2 max-w-sm">
          <p className="text-sm font-medium text-white leading-relaxed min-h-[44px]">
            {transcript || aiResponseText}
          </p>
          <span className="text-[11px] text-gray-400 block">
            {aiSpeaking
              ? 'Gemi AI is speaking'
              : isListening
              ? 'Listening for your voice...'
              : 'Processing audio'}
          </span>
          {wakeWordEnabled && (
            <span className="text-[10px] text-slate-500 block">
              Hands-free wake word: &ldquo;{wakeWord}&rdquo;
            </span>
          )}
        </div>

        {/* Control Buttons */}
        <div className="flex items-center gap-4 mt-6">
          <button
            type="button"
            onClick={() => {
              if (isListening) {
                voiceInput.stop();
                setIsListening(false);
              } else {
                voiceInput.start({ continuous: true });
                setIsListening(true);
              }
            }}
            className={`p-3.5 rounded-full border transition-all ${
              isListening
                ? 'bg-[#d97757] text-white border-[#d97757] shadow-lg shadow-[#d97757]/30'
                : 'bg-white/10 text-slate-300 border-white/10'
            }`}
            title={isListening ? 'Mute' : 'Unmute'}
          >
            {isListening ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-6 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all"
          >
            End Conversation
          </button>
        </div>
      </div>
    </div>
  );
};
