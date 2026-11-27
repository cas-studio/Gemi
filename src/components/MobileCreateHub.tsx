import React, { useState } from 'react';
import { MobileImageGen } from './MobileImageGen.js';
import { MobileVideoGen } from './MobileVideoGen.js';
import { MobileMusicGen } from './MobileMusicGen.js';
import { WritingView } from './WritingView.js';
import { CodingView } from './CodingView.js';
import { FilesView } from './FilesView.js';
import { EditorView } from './EditorView.js';
import {
  Sparkles,
  Image as ImageIcon,
  Video,
  Music,
  Mic,
  FileText,
  Palette,
  Code,
  FileCode2,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';

interface MobileCreateHubProps {
  onNavigateToVoice: () => void;
}

export const MobileCreateHub: React.FC<MobileCreateHubProps> = ({ onNavigateToVoice }) => {
  const [activeSubTool, setActiveSubTool] = useState<string | null>(null);

  const tools = [
    {
      id: 'image',
      title: 'AI Image Generator',
      desc: 'Prompt-to-canvas neural generation with custom styles',
      icon: ImageIcon,
      color: 'from-pink-500 to-rose-600',
      badge: 'Visual AI',
    },
    {
      id: 'video',
      title: 'AI Video Generator',
      desc: 'Cinematic motion sequences & Veo pipeline',
      icon: Video,
      color: 'from-amber-500 to-orange-600',
      badge: 'Cinema',
    },
    {
      id: 'music',
      title: 'AI Music & Audio Studio',
      desc: 'Melodic tracks, lo-fi beats, synthwave & ambient synthesis',
      icon: Music,
      color: 'from-pink-500 to-indigo-600',
      badge: 'Synthesizer',
    },
    {
      id: 'editor',
      title: 'Media Editor',
      desc: 'AI background cutout, object swap & subtitles',
      icon: Palette,
      color: 'from-cyan-500 to-blue-600',
      badge: 'Post-Prod',
    },
    {
      id: 'writing',
      title: 'AI Writing Studio',
      desc: 'Polish prose, executive summaries, scripts & translation',
      icon: FileText,
      color: 'from-blue-500 to-indigo-600',
      badge: 'Copywriting',
    },
    {
      id: 'coding',
      title: 'AI Coding Workspace',
      desc: 'TypeScript, Python, debugging & code explanation',
      icon: Code,
      color: 'from-emerald-500 to-teal-600',
      badge: 'Developer',
    },
    {
      id: 'documents',
      title: 'Document Intelligence',
      desc: 'PDF/DOCX analysis, summaries & citation Q&A',
      icon: FileCode2,
      color: 'from-purple-500 to-indigo-600',
      badge: 'Private Docs',
    },
  ];

  if (activeSubTool === 'image') {
    return (
      <div className="space-y-2">
        <button
          onClick={() => setActiveSubTool(null)}
          className="flex items-center gap-1.5 p-3 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Create Hub</span>
        </button>
        <MobileImageGen />
      </div>
    );
  }

  if (activeSubTool === 'video') {
    return (
      <div className="space-y-2">
        <button
          onClick={() => setActiveSubTool(null)}
          className="flex items-center gap-1.5 p-3 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Create Hub</span>
        </button>
        <MobileVideoGen />
      </div>
    );
  }

  if (activeSubTool === 'music') {
    return (
      <div className="space-y-2">
        <button
          onClick={() => setActiveSubTool(null)}
          className="flex items-center gap-1.5 p-3 text-xs font-semibold text-pink-400 hover:text-pink-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Create Hub</span>
        </button>
        <MobileMusicGen onBack={() => setActiveSubTool(null)} />
      </div>
    );
  }

  if (activeSubTool === 'editor') {
    return (
      <div className="space-y-2">
        <button
          onClick={() => setActiveSubTool(null)}
          className="flex items-center gap-1.5 p-3 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Create Hub</span>
        </button>
        <EditorView />
      </div>
    );
  }

  if (activeSubTool === 'writing') {
    return (
      <div className="space-y-2">
        <button
          onClick={() => setActiveSubTool(null)}
          className="flex items-center gap-1.5 p-3 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Create Hub</span>
        </button>
        <WritingView />
      </div>
    );
  }

  if (activeSubTool === 'coding') {
    return (
      <div className="space-y-2">
        <button
          onClick={() => setActiveSubTool(null)}
          className="flex items-center gap-1.5 p-3 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Create Hub</span>
        </button>
        <CodingView />
      </div>
    );
  }

  if (activeSubTool === 'documents') {
    return (
      <div className="space-y-2">
        <button
          onClick={() => setActiveSubTool(null)}
          className="flex items-center gap-1.5 p-3 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Create Hub</span>
        </button>
        <FilesView />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 pb-24 animate-in fade-in duration-300">
      <div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 mb-1">
          <Sparkles className="w-3 h-3 text-cyan-400" />
          <span>Studio Intelligence Hub</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight text-white">
          Create & Imagine
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Select a creative modality below to generate high-fidelity media, copy, or code.
        </p>
      </div>

      <div className="space-y-2.5">
        {tools.map((t, idx) => {
          const Icon = t.icon;
          const toolId = t?.id || `tool_${idx}`;
          return (
            <button
              key={toolId}
              onClick={() => t?.id && setActiveSubTool(t.id)}
              className="w-full p-4 rounded-2xl glass-card border border-white/10 hover:border-cyan-500/30 text-left flex items-center justify-between group active:scale-[0.99] transition-all"
            >
              <div className="flex items-center gap-3.5 overflow-hidden">
                <div
                  className={`w-11 h-11 rounded-2xl bg-gradient-to-tr ${t.color} flex items-center justify-center text-white shrink-0 shadow-md group-hover:scale-105 transition-transform`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="overflow-hidden">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white group-hover:text-cyan-300 transition-colors">
                      {t.title}
                    </span>
                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded bg-white/5 text-slate-300 border border-white/5">
                      {t.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                    {t.desc}
                  </p>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
            </button>
          );
        })}
      </div>
    </div>
  );
};
