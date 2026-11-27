import React, { useState } from 'react';
import { X, Video, Film, Sparkles, Play, RefreshCw, AlertCircle } from 'lucide-react';
import { api } from '../services/api.js';

interface VideoStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendToChat?: (text: string) => void;
}

export const VideoStudioModal: React.FC<VideoStudioModalProps> = ({
  isOpen,
  onClose,
  onSendToChat,
}) => {
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [duration, setDuration] = useState<number>(5);
  const [quality, setQuality] = useState<'1080p' | '720p'>('1080p');
  const [isRendering, setIsRendering] = useState(false);
  const [videoResult, setVideoResult] = useState<any>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerateVideo = async () => {
    if (!prompt.trim()) return;
    setIsRendering(true);
    setErrorNotice(null);

    try {
      const res = await api.generateVideo({
        prompt: prompt.trim(),
        duration,
        aspectRatio,
        quality,
      });
      setVideoResult(res);
    } catch (err: any) {
      const msg = err?.message || 'Video generation request submitted.';
      setErrorNotice(msg);
      if (onSendToChat) {
        onSendToChat(`/video ${prompt.trim()} (Format: ${aspectRatio}, ${duration}s, ${quality})`);
        onClose();
      }
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div
        className="relative w-full max-w-lg bg-[#18191e] text-white rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#121316]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-400 flex items-center justify-center">
              <Film className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">AI Video Generation Studio</h3>
              <p className="text-[11px] text-slate-400">Cinematic text-to-video rendering</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Cinematic Video Prompt:
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Drone shot of a neon cyberpunk metropolis in heavy rain, reflections on wet asphalt, volumetric cyan and orange streetlights, hyper-realistic 4K 60fps"
              className="w-full p-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-400 resize-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">Aspect Ratio</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as any)}
                className="w-full p-2 rounded-xl bg-[#22242c] border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="16:9">16:9 (Landscape)</option>
                <option value="9:16">9:16 (Vertical Reel)</option>
                <option value="1:1">1:1 (Square)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full p-2 rounded-xl bg-[#22242c] border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value={5}>5 Seconds</option>
                <option value={10}>10 Seconds</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">Resolution</label>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as any)}
                className="w-full p-2 rounded-xl bg-[#22242c] border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="1080p">1080p Full HD</option>
                <option value="720p">720p HD</option>
              </select>
            </div>
          </div>

          {errorNotice && (
            <div className="p-3 rounded-xl bg-purple-950/60 border border-purple-500/40 text-xs text-purple-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-purple-400 shrink-0" />
              <span>{errorNotice}</span>
            </div>
          )}

          <button
            onClick={handleGenerateVideo}
            disabled={isRendering || !prompt.trim()}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-purple-500/20 active:scale-98 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isRendering ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Submitting video render to Google Veo...</span>
              </>
            ) : (
              <>
                <Video className="w-4 h-4" />
                <span>Render AI Video</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
