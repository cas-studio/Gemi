import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Mic,
  Radio,
  RotateCcw,
  Check,
  AlertCircle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  DEFAULT_WAKE_WORD,
  WAKE_WORD_PRESETS,
  validateWakeWord,
  matchWakeWord,
} from '../utils/wakeWord.js';
import type { WakeListenerStatus } from '../hooks/useWakeWordListener.js';
import { hapticTap, hapticSuccess } from '../utils/haptics.js';

interface VoiceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  wakeWord: string;
  wakeWordEnabled: boolean;
  listenerStatus: WakeListenerStatus;
  isSpeechSupported: boolean;
  onSave: (settings: { wakeWord: string; enabled: boolean }) => Promise<void> | void;
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  isOpen,
  onClose,
  theme,
  wakeWord,
  wakeWordEnabled,
  listenerStatus,
  isSpeechSupported,
  onSave,
}) => {
  const [draftWakeWord, setDraftWakeWord] = useState(wakeWord);
  const [draftEnabled, setDraftEnabled] = useState(wakeWordEnabled);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Interactive wake-word microphone test inside settings
  const [testing, setTesting] = useState(false);
  const [testTranscript, setTestTranscript] = useState('');
  const [testMatched, setTestMatched] = useState(false);
  const testRecRef = useRef<any>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftWakeWord(wakeWord);
      setDraftEnabled(wakeWordEnabled);
      setErrorMsg(null);
      setTesting(false);
      setTestTranscript('');
      setTestMatched(false);
    } else {
      stopTest();
    }
    return () => stopTest();
  }, [isOpen, wakeWord, wakeWordEnabled]);

  const stopTest = () => {
    if (testRecRef.current) {
      try {
        testRecRef.current.onresult = null;
        testRecRef.current.onerror = null;
        testRecRef.current.onend = null;
        testRecRef.current.abort();
      } catch {
        // Ignore
      }
      testRecRef.current = null;
    }
    setTesting(false);
  };

  const handleToggleTest = () => {
    hapticTap();
    if (testing) {
      stopTest();
      return;
    }
    if (!isSpeechSupported) {
      setErrorMsg('Voice recognition is not supported on this browser.');
      return;
    }

    const validation = validateWakeWord(draftWakeWord);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Enter a valid wake word before testing.');
      return;
    }

    setErrorMsg(null);
    setTestTranscript('');
    setTestMatched(false);

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    try {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onstart = () => setTesting(true);
      rec.onresult = (event: any) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i++) {
          spoken += event.results[i][0]?.transcript || '';
        }
        setTestTranscript(spoken.trim());
        const res = matchWakeWord(spoken, validation.cleaned);
        if (res.matched) {
          setTestMatched(true);
          hapticSuccess();
          try {
            rec.stop();
          } catch {
            // Ignore
          }
        }
      };
      rec.onerror = (ev: any) => {
        if (ev?.error === 'not-allowed') {
          setErrorMsg('Microphone access was denied. Please allow microphone permissions.');
        }
        setTesting(false);
      };
      rec.onend = () => setTesting(false);
      testRecRef.current = rec;
      rec.start();
    } catch {
      setTesting(false);
      setErrorMsg('Could not start microphone test. Please try again.');
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    hapticTap();
    const validation = validateWakeWord(draftWakeWord);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Invalid wake word.');
      return;
    }

    stopTest();
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({ wakeWord: validation.cleaned, enabled: draftEnabled });
      hapticSuccess();
      onClose();
    } catch {
      setErrorMsg('Could not save wake word settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = () => {
    hapticTap();
    setDraftWakeWord(DEFAULT_WAKE_WORD);
    setErrorMsg(null);
    setTestMatched(false);
  };

  if (!isOpen) return null;

  const isDark = theme === 'dark';
  const previewWord = draftWakeWord.trim() || DEFAULT_WAKE_WORD;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] animate-in slide-in-from-bottom duration-200 ${
          isDark
            ? 'bg-[#18191b] border-[#2e2f30] text-white'
            : 'bg-white border-black/10 text-[#1f1f1f]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-4 border-b ${
            isDark ? 'border-[#2e2f30]' : 'border-[#e3e3e3]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#4A88F7]/20 to-[#B865D6]/20 border border-[#4A88F7]/30 flex items-center justify-center">
              <Radio className="w-4 h-4 text-[#4A88F7]" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight">Voice &amp; Wake Word</h2>
              <p className={`text-[11px] ${isDark ? 'text-gray-400' : 'text-[#5f6368]'}`}>
                Customize how you initiate hands-free voice dialogue
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice settings"
            className={`p-2 rounded-full transition-colors ${
              isDark ? 'hover:bg-white/10 text-gray-400' : 'hover:bg-black/5 text-[#5f6368]'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="p-5 space-y-5 overflow-y-auto">
          {/* Hands-free Wake Word Toggle */}
          <div
            className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
              isDark ? 'bg-[#1f2023] border-[#2e2f30]' : 'bg-[#f4f6fa] border-[#e3e3e3]'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold">Hands-Free Wake Listening</span>
                {draftEnabled && listenerStatus === 'listening' && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </div>
              <p className={`text-[11px] mt-0.5 leading-snug ${isDark ? 'text-gray-400' : 'text-[#5f6368]'}`}>
                {!isSpeechSupported
                  ? 'Speech recognition is unavailable on this browser.'
                  : listenerStatus === 'permission_denied'
                  ? 'Microphone permission denied. Allow mic access in browser settings.'
                  : draftEnabled
                  ? `Say "${previewWord}" anytime to launch Voice Dialogue.`
                  : 'Enable to start Voice Dialogue by speaking your wake word.'}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={draftEnabled}
              aria-label="Toggle hands-free wake word listening"
              disabled={!isSpeechSupported}
              onClick={() => {
                hapticTap();
                setDraftEnabled((prev) => !prev);
              }}
              className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${
                !isSpeechSupported
                  ? 'opacity-40 cursor-not-allowed bg-gray-500'
                  : draftEnabled
                  ? 'bg-[#4A88F7]'
                  : isDark
                  ? 'bg-[#37393b]'
                  : 'bg-gray-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform ${
                  draftEnabled ? 'translate-x-[22px]' : 'translate-x-[2px]'
                }`}
              />
            </button>
          </div>

          {/* Wake Word Text Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="wake-word-input"
                className={`text-xs font-semibold ${isDark ? 'text-gray-200' : 'text-[#1f1f1f]'}`}
              >
                Custom Wake Word Phrase
              </label>
              <button
                type="button"
                onClick={handleResetDefault}
                className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors ${
                  isDark ? 'text-gray-400 hover:text-white' : 'text-[#5f6368] hover:text-[#1f1f1f]'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset default</span>
              </button>
            </div>

            <div className="relative">
              <input
                id="wake-word-input"
                type="text"
                maxLength={32}
                value={draftWakeWord}
                onChange={(e) => {
                  setDraftWakeWord(e.target.value);
                  setErrorMsg(null);
                  setTestMatched(false);
                }}
                placeholder="e.g. Hey Gemi"
                className={`w-full px-3.5 py-2.5 rounded-2xl border text-sm font-medium outline-none transition-colors ${
                  isDark
                    ? 'bg-[#131314] border-[#37393b] text-white placeholder-gray-500 focus:border-[#4A88F7]'
                    : 'bg-[#f8f9fa] border-[#d3d7df] text-[#1f1f1f] placeholder-gray-400 focus:border-[#4A88F7]'
                }`}
              />
              <span
                className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] ${
                  isDark ? 'text-gray-500' : 'text-gray-400'
                }`}
              >
                {draftWakeWord.trim().length}/32
              </span>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {WAKE_WORD_PRESETS.map((preset) => {
                const selected = draftWakeWord.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      hapticTap();
                      setDraftWakeWord(preset);
                      setErrorMsg(null);
                      setTestMatched(false);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all active:scale-95 ${
                      selected
                        ? 'bg-[#4A88F7] text-white border-[#4A88F7] shadow-sm'
                        : isDark
                        ? 'bg-[#232427] border-[#37393b] text-gray-300 hover:bg-[#2c2e33]'
                        : 'bg-[#f0f4f9] border-[#dce3ee] text-[#1f1f1f] hover:bg-[#e3ebf7]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Wake Word Microphone Test */}
          <div
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              isDark ? 'bg-[#131314] border-[#2e2f30]' : 'bg-[#f8f9fa] border-[#e3e3e3]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Volume2 className="w-4 h-4 text-[#B865D6] shrink-0" />
                <span className="text-xs font-semibold truncate">Test Your Wake Word</span>
              </div>
              <button
                type="button"
                onClick={handleToggleTest}
                disabled={!isSpeechSupported}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all active:scale-95 ${
                  testing
                    ? 'bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse'
                    : 'bg-[#4A88F7]/15 text-[#4A88F7] border border-[#4A88F7]/30 hover:bg-[#4A88F7]/25'
                } disabled:opacity-40`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>{testing ? 'Listening...' : 'Test Mic'}</span>
              </button>
            </div>

            <p className={`text-[11px] leading-relaxed ${isDark ? 'text-gray-400' : 'text-[#5f6368]'}`}>
              {testMatched ? (
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Matched &ldquo;{previewWord}&rdquo;! Voice Dialogue will trigger on this phrase.
                </span>
              ) : testTranscript ? (
                <span>Heard: &ldquo;{testTranscript}&rdquo;</span>
              ) : (
                <span>
                  Tap <strong>Test Mic</strong> and say <strong>&ldquo;{previewWord}&rdquo;</strong> or{' '}
                  <strong>&ldquo;{previewWord}, what&apos;s the weather?&rdquo;</strong>
                </span>
              )}
            </p>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 py-2.5 px-4 rounded-2xl text-xs font-semibold border transition-colors ${
                isDark
                  ? 'bg-[#232427] border-[#37393b] text-gray-300 hover:bg-[#2c2e33]'
                  : 'bg-[#f0f4f9] border-[#dce3ee] text-[#1f1f1f] hover:bg-[#e3ebf7]'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 px-4 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-[#4A88F7] to-[#B865D6] shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Wake Word'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
