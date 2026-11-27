import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { CasproCore3D } from './CasproCore3D.js';
import type { GeneratedImage } from '../types/index.js';
import {
  Sparkles,
  Download,
  Share2,
  RotateCcw,
  FolderPlus,
  Edit2,
  Check,
} from 'lucide-react';

export const MobileImageGen: React.FC = () => {
  const { user, openLoginModal } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Photorealistic');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentImage, setCurrentImage] = useState<GeneratedImage | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savedProject, setSavedProject] = useState(false);

  const styles = ['Photorealistic', 'Cyberpunk', '3D Render', 'Anime', 'Cinematic', 'Dark Fantasy'];

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    if (!user) {
      openLoginModal();
      return;
    }

    setIsGenerating(true);
    try {
      const res = await api.generateImage({
        prompt: prompt.trim(),
        style,
        aspectRatio,
      });
      setCurrentImage(res);
    } catch (err) {
      console.error('Image gen error:', err);
      alert('Failed to generate image. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!currentImage) return;
    const a = document.createElement('a');
    a.href = currentImage.imageUrl;
    a.download = `CASPRO-${prompt.slice(0, 15).replace(/\s+/g, '_')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleShare = () => {
    if (!currentImage) return;
    navigator.clipboard.writeText(currentImage.imageUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSave = () => {
    setSavedProject(true);
    setTimeout(() => setSavedProject(false), 2500);
  };

  return (
    <div className="p-4 space-y-5 pb-24 animate-in fade-in duration-300">
      {/* 3D Creative Animation Core */}
      <div className="flex flex-col items-center justify-center">
        <CasproCore3D
          state={isGenerating ? 'creating_image' : 'idle'}
          size={isGenerating ? 180 : 140}
          showLabel={isGenerating}
        />
      </div>

      {/* Generated Image Preview Card */}
      {currentImage && (
        <div className="glass-panel p-3 rounded-2xl border border-white/10 space-y-3">
          <div className="rounded-xl overflow-hidden bg-black flex items-center justify-center max-h-72">
            <img
              src={currentImage.imageUrl}
              alt={currentImage.prompt}
              referrerPolicy="no-referrer"
              className="max-h-72 w-auto object-contain rounded-xl shadow-xl"
            />
          </div>

          <p className="text-xs text-slate-300 italic line-clamp-2">
            "{currentImage.prompt}"
          </p>

          {/* Action Row */}
          <div className="grid grid-cols-4 gap-2 pt-1 border-t border-white/5">
            <button
              onClick={handleDownload}
              className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex flex-col items-center gap-1 active:scale-95"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-[10px]">Download</span>
            </button>

            <button
              onClick={handleShare}
              className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex flex-col items-center gap-1 active:scale-95"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-purple-400" />}
              <span className="text-[10px]">{copiedLink ? 'Copied' : 'Share'}</span>
            </button>

            <button
              onClick={handleSave}
              className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex flex-col items-center gap-1 active:scale-95"
            >
              {savedProject ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <FolderPlus className="w-3.5 h-3.5 text-pink-400" />}
              <span className="text-[10px]">{savedProject ? 'Saved' : 'Save'}</span>
            </button>

            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex flex-col items-center gap-1 active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[10px]">Retry</span>
            </button>
          </div>
        </div>
      )}

      {/* Prompt Box */}
      <div className="glass-panel p-4 rounded-2xl border border-white/10 space-y-4">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Prompt
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="A surreal portrait of an astronaut floating inside a celestial garden, neon petals, cinematic lighting..."
            rows={3}
            className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 resize-none"
          />
        </div>

        {/* Styles Horizontal Scroll */}
        <div>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Style
          </span>
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {styles.map((s) => (
              <button
                key={s}
                onClick={() => setStyle(s)}
                className={`py-1.5 px-3 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                  style === s
                    ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-sm'
                    : 'bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Aspect Ratio Pills */}
        <div>
          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Aspect Ratio
          </span>
          <div className="flex gap-2">
            {['1:1', '16:9', '9:16', '4:3'].map((ar) => (
              <button
                key={ar}
                onClick={() => setAspectRatio(ar)}
                className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  aspectRatio === ar
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                    : 'bg-slate-900 text-slate-400 border border-white/5'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>

        {/* Generate Button */}
        <button
          onClick={handleGenerate}
          disabled={isGenerating || !prompt.trim()}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-pink-500 via-purple-600 to-cyan-500 text-white font-bold text-xs shadow-lg shadow-pink-500/25 active:scale-95 disabled:opacity-40 transition-all flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          <span>{isGenerating ? 'Synthesizing Image…' : 'Generate Artwork'}</span>
        </button>
      </div>
    </div>
  );
};
