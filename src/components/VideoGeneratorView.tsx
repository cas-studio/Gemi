import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import type { GeneratedVideo } from '../types/index.js';
import {
  Video,
  Sparkles,
  Play,
  Download,
  FolderPlus,
  RefreshCw,
  Film,
  Layers,
  Upload,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export const VideoGeneratorView: React.FC = () => {
  const { user, openLoginModal } = useAuth();
  const [mode, setMode] = useState<'text' | 'image'>('text');
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState(5);
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [quality, setQuality] = useState('1080p');
  const [videos, setVideos] = useState<GeneratedVideo[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [activeStage, setActiveStage] = useState('Initializing Scene Model...');
  const [selectedVideo, setSelectedVideo] = useState<GeneratedVideo | null>(null);

  const loadVideos = async () => {
    if (!user) return;
    try {
      const data = await api.getVideos();
      setVideos(data);
      if (data.length > 0 && !selectedVideo) {
        setSelectedVideo(data[0]);
      }
    } catch (err) {
      console.error('Failed to load user videos:', err);
    }
  };

  useEffect(() => {
    loadVideos();
  }, [user]);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    if (!user) {
      openLoginModal();
      return;
    }

    setIsGenerating(true);
    setGenerationProgress(10);
    setActiveStage('Deconstructing cinematic prompt...');

    const interval = setInterval(() => {
      setGenerationProgress((prev) => {
        if (prev < 40) {
          setActiveStage('Synthesizing high-coherence keyframes...');
          return prev + 15;
        } else if (prev < 75) {
          setActiveStage('Temporal frame interpolation & neural motion...');
          return prev + 12;
        } else if (prev < 95) {
          setActiveStage('Encoding 1080p cinematic video stream...');
          return prev + 8;
        }
        return prev;
      });
    }, 900);

    try {
      const newVid = await api.generateVideo({
        prompt: prompt.trim(),
        duration,
        aspectRatio,
        quality,
      });

      clearInterval(interval);
      setGenerationProgress(100);
      setActiveStage('Rendering complete!');
      setVideos((prev) => [newVid, ...prev]);
      setSelectedVideo(newVid);
    } catch (err: unknown) {
      clearInterval(interval);
      console.error('Video generation error:', err);
      alert('Video generation failed. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/30">
            Cinema Engine
          </span>
          <span className="text-xs text-slate-400">Veo Multimodal Architecture</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <Film className="w-6 h-6 text-rose-400" />
          AI Video Generator
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Generate cinematic video clips with temporal motion stability and fluid physics.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Settings & Prompt (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="p-6 glass-panel rounded-2xl border border-white/10 space-y-5">
            {/* Mode switch: Text-to-Video vs Image-to-Video */}
            <div className="flex rounded-xl bg-slate-900/80 p-1 border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setMode('text')}
                className={`flex-1 py-1.5 rounded-lg font-semibold transition-colors ${
                  mode === 'text'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Text-to-Video
              </button>
              <button
                type="button"
                onClick={() => setMode('image')}
                className={`flex-1 py-1.5 rounded-lg font-semibold transition-colors ${
                  mode === 'image'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Image-to-Video
              </button>
            </div>

            {/* Prompt */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Cinematic Motion Prompt
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Cinematic drone flythrough of ancient moss-covered ruins emerging from morning mist, cinematic lens flare, 4k..."
                rows={4}
                className="w-full bg-slate-900/90 border border-white/10 rounded-xl p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400 resize-none transition-colors"
              />
            </div>

            {mode === 'image' && (
              <div className="p-4 rounded-xl border border-dashed border-white/20 text-center space-y-2 hover:border-rose-400/50 cursor-pointer">
                <Upload className="w-6 h-6 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-300">Drop starting frame image here</p>
                <p className="text-[10px] text-slate-500">PNG, JPG up to 10MB</p>
              </div>
            )}

            {/* Duration Selector */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Duration
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[3, 5, 7, 10].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDuration(d)}
                    className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                      duration === d
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-slate-900/80 text-slate-400 hover:text-white border border-white/5'
                    }`}
                  >
                    {d}s
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Aspect Ratio
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Landscape 16:9', val: '16:9' },
                  { label: 'Portrait 9:16', val: '9:16' },
                ].map((ar) => (
                  <button
                    key={ar.val}
                    type="button"
                    onClick={() => setAspectRatio(ar.val)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all ${
                      aspectRatio === ar.val
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-slate-900/80 text-slate-400 hover:text-white border border-white/5'
                    }`}
                  >
                    {ar.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quality */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Quality Preset
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['720p', '1080p', '4K'].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuality(q)}
                    className={`py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      quality === q
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-slate-900/80 text-slate-400 hover:text-white border border-white/5'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-r from-rose-500 via-indigo-600 to-purple-600 hover:from-rose-400 hover:to-purple-500 text-white font-bold text-sm shadow-xl shadow-rose-500/25 active:scale-95 transition-all disabled:opacity-40"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Synthesizing Frames ({generationProgress}%)...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Cinematic Video</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Video Stage & Preview Player (7 cols) */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          <div className="flex-1 min-h-[420px] glass-panel rounded-2xl border border-white/10 p-4 flex flex-col items-center justify-center relative overflow-hidden bg-black/50">
            {isGenerating ? (
              <div className="w-full max-w-md text-center p-6 space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center mx-auto animate-pulse">
                  <Film className="w-8 h-8 text-rose-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white mb-1">Rendering Video Clip</h3>
                  <p className="text-xs text-rose-300/80 font-medium">{activeStage}</p>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-rose-500 to-purple-500 h-2.5 rounded-full transition-all duration-300"
                    style={{ width: `${generationProgress}%` }}
                  />
                </div>
                <span className="text-xs text-slate-400">{generationProgress}% complete</span>
              </div>
            ) : selectedVideo ? (
              <div className="w-full h-full flex flex-col items-center justify-between">
                <div className="relative w-full max-h-[460px] overflow-hidden rounded-xl bg-black flex items-center justify-center">
                  <video
                    controls
                    poster={selectedVideo.posterUrl}
                    src={selectedVideo.videoUrl}
                    className="max-h-[440px] w-auto rounded-xl object-contain shadow-2xl"
                  />
                </div>

                <div className="w-full mt-4 p-3 rounded-xl bg-slate-900/80 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-200 truncate">
                      "{selectedVideo.prompt}"
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                      <span>{selectedVideo.duration}s</span>
                      <span>•</span>
                      <span>{selectedVideo.aspectRatio}</span>
                      <span>•</span>
                      <span>{selectedVideo.quality}</span>
                      <span>•</span>
                      <span className="text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Ready
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => alert('Downloading high-res video clip...')}
                      className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-white transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                    <button
                      onClick={() => alert('Saved to CAS Studio Projects!')}
                      className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-colors"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center p-8">
                <Video className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-300">No video selected</p>
                <p className="text-xs text-slate-500 mt-1">
                  Configure your cinematic prompt to generate a new motion sequence.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
