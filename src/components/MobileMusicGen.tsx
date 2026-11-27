import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api.js';
import type { GeneratedMusic } from '../types/index.js';
import {
  Music,
  Play,
  Pause,
  Sparkles,
  Sliders,
  Trash2,
  Volume2,
  Disc3,
  Clock,
  Radio,
  Plus,
} from 'lucide-react';

interface MobileMusicGenProps {
  onBack?: () => void;
}

export const MobileMusicGen: React.FC<MobileMusicGenProps> = ({ onBack }) => {
  const [tracks, setTracks] = useState<GeneratedMusic[]>([]);
  const [prompt, setPrompt] = useState('');
  const [genre, setGenre] = useState('Lo-Fi');
  const [mood, setMood] = useState('Chill & Focus');
  const [duration, setDuration] = useState(30);
  const [isComposing, setIsComposing] = useState(false);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeOscillatorsRef = useRef<OscillatorNode[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const genres = ['Lo-Fi', 'Synthwave', 'Ambient', 'Cinematic', 'Cyberpunk', 'Piano Melody', 'Acoustic'];
  const moods = ['Chill & Focus', 'Epic & Uplifting', 'Deep Space', 'Warm Nostalgia', 'High Energy'];

  const loadTracks = async () => {
    try {
      const data = await api.getMusicTracks();
      if (data && Array.isArray(data.tracks)) {
        setTracks(data.tracks);
      }
    } catch {
      // Keep empty if fails
    }
  };

  useEffect(() => {
    loadTracks();
    return () => {
      stopAudio();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const stopAudio = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    activeOscillatorsRef.current.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {}
    });
    activeOscillatorsRef.current = [];
    setIsPlaying(false);
    setActiveTrackId(null);
  };

  // Real Web Audio Synthetic Melodic Arpeggio Engine
  const playSynthesizedTrack = (track: GeneratedMusic) => {
    if (activeTrackId === track.id && isPlaying) {
      stopAudio();
      return;
    }

    stopAudio();
    setActiveTrackId(track.id);
    setIsPlaying(true);

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const baseFrequencies =
        track.genre === 'Lo-Fi'
          ? [220, 261.63, 329.63, 392.0, 440]
          : track.genre === 'Synthwave'
          ? [110, 164.81, 220, 277.18, 329.63]
          : track.genre === 'Ambient'
          ? [174.61, 220, 261.63, 349.23, 440]
          : [130.81, 164.81, 196.0, 246.94, 293.66];

      let noteIdx = 0;
      const bpm = track.bpm || 110;
      const intervalMs = Math.round((60 / bpm) * 500);

      timerRef.current = setInterval(() => {
        if (!ctx || ctx.state === 'closed') return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        const freq = baseFrequencies[noteIdx % baseFrequencies.length];
        noteIdx++;

        osc.type = track.genre === 'Lo-Fi' ? 'sine' : track.genre === 'Synthwave' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + intervalMs / 1000);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + intervalMs / 1000);

        activeOscillatorsRef.current.push(osc);
      }, intervalMs);

      // Auto stop after duration
      setTimeout(() => {
        stopAudio();
      }, (track.duration || 30) * 1000);
    } catch {
      setIsPlaying(false);
      setActiveTrackId(null);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setIsComposing(true);
    setErrorMsg(null);

    try {
      const newTrack = await api.generateMusic({
        prompt: prompt.trim(),
        genre,
        mood,
        duration,
      });

      setTracks((prev) => [newTrack, ...prev]);
      setPrompt('');
      playSynthesizedTrack(newTrack);
    } catch {
      setErrorMsg('AI music engine is temporarily busy. Please try again.');
    } finally {
      setIsComposing(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteMusicTrack(id);
      if (activeTrackId === id) stopAudio();
      setTracks((prev) => prev.filter((t) => t.id !== id));
    } catch {}
  };

  return (
    <div className="flex flex-col h-[100dvh] w-full bg-[#07090e] text-slate-100 overflow-hidden select-none">
      {/* Header */}
      <header className="p-4 border-b border-white/5 bg-slate-950/40 backdrop-blur-md flex items-center justify-between z-10 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-pink-500/20">
            <Music className="w-4 h-4 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-pink-400 uppercase tracking-wider block">
              CAS AI + KIRO AI
            </span>
            <h2 className="text-base font-extrabold text-white tracking-tight">AI Music Studio</h2>
          </div>
        </div>

        {onBack && (
          <button
            onClick={onBack}
            className="py-1 px-3 rounded-full bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300"
          >
            Back to Chat
          </button>
        )}
      </header>

      {/* Main Content Body */}
      <main className="flex-1 overflow-y-auto p-4 space-y-5 max-w-xl mx-auto w-full pb-20">
        {/* Creator Prompt Card */}
        <form
          onSubmit={handleGenerate}
          className="p-4 rounded-3xl bg-slate-900/60 border border-white/10 backdrop-blur-xl shadow-xl space-y-4"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-pink-400" />
              Music Prompt & Concept
            </label>
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Late night coding beats with soft rain and vintage rhodes chords..."
              className="w-full rounded-2xl bg-black/40 border border-white/10 p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-pink-500/50 resize-none"
            />
          </div>

          {/* Genre Chips */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-400 block">Genre</span>
            <div className="flex flex-wrap gap-1.5">
              {genres.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenre(g)}
                  className={`py-1 px-2.5 rounded-full text-xs font-semibold transition-all ${
                    genre === g
                      ? 'bg-gradient-to-r from-pink-500 to-indigo-600 text-white shadow-md shadow-pink-500/20'
                      : 'bg-white/5 hover:bg-white/10 text-slate-400'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Mood Chips */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-400 block">Mood</span>
            <div className="flex flex-wrap gap-1.5">
              {moods.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(m)}
                  className={`py-1 px-2.5 rounded-full text-xs font-semibold transition-all ${
                    mood === m
                      ? 'bg-white text-slate-900 font-bold'
                      : 'bg-white/5 hover:bg-white/10 text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isComposing || !prompt.trim()}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-pink-500 to-indigo-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-pink-500/25 active:scale-95 disabled:opacity-50 transition-all"
          >
            {isComposing ? (
              <>
                <Disc3 className="w-4 h-4 animate-spin text-white" />
                <span>Composing Melody…</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-white" />
                <span>Generate Music Track</span>
              </>
            )}
          </button>

          {errorMsg && (
            <p className="text-xs text-rose-400 text-center font-medium">{errorMsg}</p>
          )}
        </form>

        {/* Tracks List */}
        <div className="space-y-3">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block px-1">
            Your Generated Tracks ({tracks.length})
          </span>

          {tracks.length === 0 ? (
            <div className="p-8 rounded-3xl bg-white/5 border border-white/5 text-center space-y-2">
              <Disc3 className="w-8 h-8 text-slate-500 mx-auto animate-pulse" />
              <p className="text-xs text-slate-400">
                No music generated yet. Enter a prompt above to compose your first track!
              </p>
            </div>
          ) : (
            tracks.map((track) => {
              const isThisPlaying = activeTrackId === track.id && isPlaying;
              return (
                <div
                  key={track.id}
                  onClick={() => playSynthesizedTrack(track)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isThisPlaying
                      ? 'bg-gradient-to-r from-pink-500/20 to-indigo-500/20 border-pink-500/40 shadow-lg'
                      : 'bg-slate-900/40 border-white/5 hover:bg-slate-900/70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-md ${
                        isThisPlaying
                          ? 'bg-pink-500 text-white animate-pulse'
                          : 'bg-white/10 hover:bg-white/20 text-white'
                      }`}
                    >
                      {isThisPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>
                    <div>
                      <h4 className="text-sm font-bold text-white tracking-tight leading-snug">
                        {track.title}
                      </h4>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                        <span className="text-pink-400 font-semibold">{track.genre}</span>
                        <span>•</span>
                        <span>{track.bpm} BPM</span>
                        <span>•</span>
                        <span>{track.key}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isThisPlaying && (
                      <div className="flex items-center gap-0.5 px-2">
                        <span className="w-1 h-3 bg-pink-400 animate-pulse rounded-full" />
                        <span className="w-1 h-5 bg-indigo-400 animate-pulse rounded-full delay-75" />
                        <span className="w-1 h-2 bg-pink-400 animate-pulse rounded-full delay-150" />
                      </div>
                    )}
                    <button
                      onClick={(e) => handleDelete(track.id, e)}
                      className="p-1.5 rounded-full hover:bg-white/10 text-slate-500 hover:text-rose-400 transition-colors"
                      title="Delete Track"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
};
