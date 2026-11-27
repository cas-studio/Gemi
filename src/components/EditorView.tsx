import React, { useState } from 'react';
import {
  Edit3,
  Scissors,
  Sparkles,
  Type,
  Sliders,
  Crop,
  Layers,
  Wand2,
  Download,
  Check,
  RefreshCw,
  Eye,
  Film,
} from 'lucide-react';

export const EditorView: React.FC = () => {
  const [activeMedia, setActiveMedia] = useState<'image' | 'video'>('image');
  const [tool, setTool] = useState<string>('bg-remove');
  const [objectPrompt, setObjectPrompt] = useState('');
  const [captionText, setCaptionText] = useState('CAS AI Studio 2026');
  const [isProcessing, setIsProcessing] = useState(false);
  const [appliedEffect, setAppliedEffect] = useState<string | null>(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [blur, setBlur] = useState(0);

  // Video trim states
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(10);

  const sampleImage =
    'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1000&q=80';

  const handleApplyTool = (toolName: string) => {
    setIsProcessing(true);
    setTool(toolName);
    setTimeout(() => {
      setIsProcessing(false);
      setAppliedEffect(`Applied: ${toolName}`);
      setTimeout(() => setAppliedEffect(null), 3000);
    }, 1200);
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
            Post-Production
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <Edit3 className="w-6 h-6 text-cyan-400" />
          AI Image & Video Editor
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Neural background removal, semantic object replacement, enhancement filters, and video captions.
        </p>
      </div>

      {/* Editor Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Toolbar (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Media selector */}
          <div className="flex rounded-xl bg-slate-900/80 p-1 border border-white/10 text-xs">
            <button
              onClick={() => setActiveMedia('image')}
              className={`flex-1 py-1.5 rounded-lg font-semibold transition-colors ${
                activeMedia === 'image'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Image Tools
            </button>
            <button
              onClick={() => setActiveMedia('video')}
              className={`flex-1 py-1.5 rounded-lg font-semibold transition-colors ${
                activeMedia === 'video'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Video Tools
            </button>
          </div>

          <div className="p-5 glass-panel rounded-2xl border border-white/10 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              AI Tools Palette
            </h3>

            {activeMedia === 'image' ? (
              <div className="space-y-2">
                <button
                  onClick={() => handleApplyTool('Background Removal')}
                  className="w-full flex items-center justify-between p-3 rounded-xl glass-card hover:border-cyan-500/30 text-xs font-semibold text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Scissors className="w-4 h-4 text-cyan-400" />
                    <span>AI Background Cutout</span>
                  </div>
                  <span className="text-[10px] text-cyan-400 font-bold">Apply</span>
                </button>

                <button
                  onClick={() => handleApplyTool('Upscale & Enhance')}
                  className="w-full flex items-center justify-between p-3 rounded-xl glass-card hover:border-cyan-500/30 text-xs font-semibold text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Wand2 className="w-4 h-4 text-purple-400" />
                    <span>4K AI Upscale & Sharpen</span>
                  </div>
                  <span className="text-[10px] text-purple-400 font-bold">Apply</span>
                </button>

                <div className="pt-2">
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                    Object Replacement Prompt
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={objectPrompt}
                      onChange={(e) => setObjectPrompt(e.target.value)}
                      placeholder="e.g. Replace flower with crystal orb"
                      className="flex-1 bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      onClick={() => handleApplyTool(`Replace: ${objectPrompt}`)}
                      className="px-3 py-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold hover:bg-cyan-500/30"
                    >
                      Swap
                    </button>
                  </div>
                </div>

                {/* Adjustments */}
                <div className="pt-4 border-t border-white/5 space-y-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Color & Filter Adjustments
                  </span>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Brightness</span>
                      <span>{brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Contrast</span>
                      <span>{contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={contrast}
                      onChange={(e) => setContrast(Number(e.target.value))}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                    AI Auto-Subtitles & Captions
                  </label>
                  <input
                    type="text"
                    value={captionText}
                    onChange={(e) => setCaptionText(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    onClick={() => handleApplyTool('AI Captions Generated')}
                    className="w-full mt-2 py-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold hover:bg-cyan-500/30"
                  >
                    Generate AI Subtitles
                  </button>
                </div>

                <div className="pt-3 border-t border-white/5">
                  <span className="text-[11px] font-semibold text-slate-300 block mb-2">
                    Video Trimming Timeline
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400">Start (sec)</span>
                      <input
                        type="number"
                        min={0}
                        max={trimEnd}
                        value={trimStart}
                        onChange={(e) => setTrimStart(Number(e.target.value))}
                        className="w-full bg-slate-900 border border-white/10 rounded-lg p-1.5 text-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400">End (sec)</span>
                      <input
                        type="number"
                        min={trimStart}
                        max={60}
                        value={trimEnd}
                        onChange={(e) => setTrimEnd(Number(e.target.value))}
                        className="w-full bg-slate-900 border border-white/10 rounded-lg p-1.5 text-white"
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => handleApplyTool(`Trimmed (${trimStart}s - ${trimEnd}s)`)}
                    className="w-full mt-3 py-2 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-semibold hover:bg-purple-500/30"
                  >
                    Trim Clip
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live Canvas / Preview Stage (8 cols) */}
        <div className="lg:col-span-8 flex flex-col space-y-4">
          <div className="flex-1 min-h-[460px] glass-panel rounded-2xl border border-white/10 p-6 flex flex-col items-center justify-center relative overflow-hidden bg-black/60">
            {isProcessing ? (
              <div className="flex flex-col items-center gap-3">
                <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin" />
                <p className="text-sm font-semibold text-white">Applying Neural Transformation...</p>
              </div>
            ) : activeMedia === 'image' ? (
              <div className="relative max-h-[440px] flex items-center justify-center">
                <img
                  src={sampleImage}
                  alt="Editor workspace"
                  referrerPolicy="no-referrer"
                  style={{
                    filter: `brightness(${brightness}%) contrast(${contrast}%) blur(${blur}px)`,
                  }}
                  className="max-h-[420px] w-auto rounded-xl object-contain shadow-2xl transition-all"
                />
                {captionText && (
                  <div className="absolute bottom-6 px-4 py-1.5 rounded-lg bg-black/75 backdrop-blur-md border border-white/15 text-white font-bold text-sm tracking-wide shadow-xl">
                    {captionText}
                  </div>
                )}
              </div>
            ) : (
              <div className="relative max-h-[440px] w-full flex items-center justify-center">
                <video
                  controls
                  src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
                  className="max-h-[420px] rounded-xl shadow-2xl"
                />
                {captionText && (
                  <div className="absolute bottom-12 px-4 py-1.5 rounded-lg bg-black/80 text-yellow-300 font-extrabold text-sm tracking-wide">
                    {captionText}
                  </div>
                )}
              </div>
            )}

            {appliedEffect && (
              <div className="absolute top-6 right-6 p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2 shadow-xl animate-in fade-in">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>{appliedEffect}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
