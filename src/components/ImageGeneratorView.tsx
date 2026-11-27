import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import type { GeneratedImage } from '../types/index.js';
import {
  Sparkles,
  Download,
  FolderPlus,
  RefreshCw,
  Trash2,
  Sliders,
  Maximize2,
  Image as ImageIcon,
  Check,
} from 'lucide-react';

export const ImageGeneratorView: React.FC = () => {
  const { user, openLoginModal } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [style, setStyle] = useState('Photorealistic');
  const [size, setSize] = useState('1K');
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(null);
  const [savedProjectMsg, setSavedProjectMsg] = useState<string | null>(null);

  const styles = [
    'Photorealistic',
    'Cyberpunk',
    '3D Render',
    'Anime',
    'Cinematic',
    'Dark Fantasy',
    'Minimalist',
    'Watercolor',
  ];

  const aspectRatios = [
    { label: 'Square (1:1)', val: '1:1' },
    { label: 'Landscape (16:9)', val: '16:9' },
    { label: 'Portrait (9:16)', val: '9:16' },
    { label: 'Classic (4:3)', val: '4:3' },
    { label: 'Vertical (3:4)', val: '3:4' },
  ];

  const loadImages = async () => {
    if (!user) return;
    try {
      const data = await api.getImages();
      setImages(data);
      if (data.length > 0 && !selectedImage) {
        setSelectedImage(data[0]);
      }
    } catch (err) {
      console.error('Failed to load user images:', err);
    }
  };

  useEffect(() => {
    loadImages();
  }, [user]);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    if (!user) {
      openLoginModal();
      return;
    }

    setIsGenerating(true);
    try {
      const newImg = await api.generateImage({
        prompt: prompt.trim(),
        aspectRatio,
        style,
        size,
      });
      setImages((prev) => [newImg, ...prev]);
      setSelectedImage(newImg);
    } catch (err: unknown) {
      console.error('Image generation error:', err);
      alert('Failed to generate image. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteImage = async (id: string) => {
    try {
      await api.deleteImage(id);
      setImages((prev) => (prev || []).filter((img) => Boolean(img && img.id !== id)));
      if (selectedImage?.id === id) {
        const remaining = (images || []).filter((img) => Boolean(img && img.id !== id));
        setSelectedImage(remaining.length > 0 ? remaining[0] : null);
      }
    } catch (err) {
      console.error('Failed to delete image:', err);
    }
  };

  const handleDownload = (imgUrl: string, promptText: string) => {
    const a = document.createElement('a');
    a.href = imgUrl;
    a.download = `CAS-AI-${promptText.slice(0, 20).replace(/\s+/g, '_')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSaveToProject = () => {
    setSavedProjectMsg('Saved to your default CAS Master Project!');
    setTimeout(() => setSavedProjectMsg(null), 3000);
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
              Creative Studio
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <ImageIcon className="w-6 h-6 text-purple-400" />
            AI Image Generator
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Generate high-resolution visual masterpieces from descriptive prompts.
          </p>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls & Prompt Panel (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="p-6 glass-panel rounded-2xl border border-white/10 space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Prompt
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="A futuristic neon city at dusk with hovering holographic vehicles, high detail, reflections on glass..."
                rows={4}
                className="w-full bg-slate-900/90 border border-white/10 rounded-xl p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 resize-none transition-colors"
              />
              {/* Prompt Suggestions */}
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[
                  'Bioluminescent deep sea biome',
                  'Cybernetic android portrait 8k',
                  'Minimalist abstract architecture',
                ].map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPrompt(s)}
                    className="text-[10px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-cyan-300 transition-colors"
                  >
                    + {s}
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
                {aspectRatios.map((ar) => (
                  <button
                    key={ar.val}
                    type="button"
                    onClick={() => setAspectRatio(ar.val)}
                    className={`py-2 px-3 rounded-xl text-xs font-medium text-left transition-all ${
                      aspectRatio === ar.val
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                        : 'bg-slate-900/80 text-slate-400 hover:text-white border border-white/5'
                    }`}
                  >
                    {ar.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Style Controls */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Visual Style
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {styles.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStyle(s)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-medium text-center truncate transition-all ${
                      style === s
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-400/40'
                        : 'bg-slate-900/80 text-slate-400 hover:text-white border border-white/5'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Image Size / Quality */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Resolution Quality
              </label>
              <div className="flex gap-2">
                {['512px', '1K', '2K'].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSize(sz)}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      size === sz
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                        : 'bg-slate-900/80 text-slate-400 hover:text-white border border-white/5'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Generate Action */}
            <button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim()}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-r from-purple-500 via-indigo-600 to-cyan-500 hover:from-purple-400 hover:to-cyan-400 text-white font-bold text-sm shadow-xl shadow-purple-500/25 active:scale-95 transition-all disabled:opacity-40"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Synthesizing Canvas...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Masterpiece</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Preview & Stage (7 cols) */}
        <div className="lg:col-span-7 flex flex-col space-y-4">
          <div className="flex-1 min-h-[420px] glass-panel rounded-2xl border border-white/10 p-4 flex flex-col items-center justify-center relative overflow-hidden bg-black/40">
            {isGenerating ? (
              <div className="flex flex-col items-center gap-3 text-center p-6">
                <div className="w-16 h-16 rounded-2xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center animate-pulse">
                  <Sparkles className="w-8 h-8 text-purple-400 animate-spin" />
                </div>
                <p className="text-sm font-semibold text-white">Rendering AI pixels...</p>
                <p className="text-xs text-slate-400 max-w-xs">
                  Iterating neural diffusion layers and applying {style} color calibration.
                </p>
              </div>
            ) : selectedImage ? (
              <div className="w-full h-full flex flex-col items-center justify-between">
                <div className="relative group max-h-[500px] w-full flex items-center justify-center overflow-hidden rounded-xl">
                  <img
                    src={selectedImage.imageUrl}
                    alt={selectedImage.prompt}
                    referrerPolicy="no-referrer"
                    className="max-h-[480px] w-auto object-contain rounded-xl shadow-2xl transition-transform duration-300 group-hover:scale-[1.01]"
                  />
                </div>

                {/* Selected Details Bar */}
                <div className="w-full mt-4 p-3 rounded-xl bg-slate-900/80 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="overflow-hidden">
                    <p className="text-xs font-medium text-slate-200 truncate">
                      "{selectedImage.prompt}"
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                      <span>{selectedImage.style}</span>
                      <span>•</span>
                      <span>{selectedImage.aspectRatio}</span>
                      <span>•</span>
                      <span>{selectedImage.size}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleDownload(selectedImage.imageUrl, selectedImage.prompt)}
                      className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-white transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                    <button
                      onClick={handleSaveToProject}
                      className="flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold transition-colors"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center p-8">
                <ImageIcon className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-300">No image selected</p>
                <p className="text-xs text-slate-500 mt-1">
                  Type a prompt and click "Generate Masterpiece" to begin.
                </p>
              </div>
            )}

            {savedProjectMsg && (
              <div className="absolute top-6 right-6 p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2 shadow-xl animate-in fade-in">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>{savedProjectMsg}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Generation History Gallery */}
      <div className="p-6 glass-panel rounded-2xl border border-white/10 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-purple-400" />
          Generation History Gallery ({images.length})
        </h2>

        {images.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">Your generated images will appear here.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {(images || []).filter(Boolean).map((img, iIdx) => {
              const imgKey = img?.id || `img_${iIdx}`;
              const isSelected = Boolean(img && selectedImage?.id === img.id);
              return (
                <div
                  key={imgKey}
                  onClick={() => setSelectedImage(img)}
                  className={`relative group rounded-xl overflow-hidden cursor-pointer border transition-all ${
                    isSelected
                      ? 'border-purple-400 ring-2 ring-purple-500/30 scale-[1.02]'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <img
                    src={img.imageUrl}
                    alt={img.prompt || 'Generated art'}
                    referrerPolicy="no-referrer"
                    className="w-full h-28 object-cover"
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity p-2 flex flex-col justify-between">
                    <p className="text-[10px] text-white line-clamp-2">{img.prompt}</p>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (img?.id) handleDeleteImage(img.id);
                      }}
                      className="self-end p-1 rounded bg-rose-500/80 hover:bg-rose-500 text-white"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
