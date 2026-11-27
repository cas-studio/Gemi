import React, { useState } from 'react';
import {
  Home,
  MessageSquare,
  Mic,
  Sparkles,
  BarChart2,
  X,
  Image as ImageIcon,
  Video,
  Edit3,
  FileText,
  Code,
  FolderKanban,
  FileCode2,
} from 'lucide-react';

interface MobileNavProps {
  currentTab: string;
  onNavigate: (tab: string) => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ currentTab, onNavigate }) => {
  const [toolsOpen, setToolsOpen] = useState(false);

  const tools = [
    { id: 'images', label: 'Images', icon: ImageIcon, desc: 'AI Image Studio' },
    { id: 'videos', label: 'Videos', icon: Video, desc: 'Text-to-Video Engine' },
    { id: 'editor', label: 'Media Editor', icon: Edit3, desc: 'Cutout & Filters' },
    { id: 'writing', label: 'AI Writing', icon: FileText, desc: 'Copy & Content' },
    { id: 'coding', label: 'AI Coding', icon: Code, desc: 'Code Assistant' },
    { id: 'files', label: 'Document AI', icon: FileCode2, desc: 'PDFs & Q&A' },
    { id: 'projects', label: 'Projects', icon: FolderKanban, desc: 'Private Workspace' },
  ];

  return (
    <>
      {/* Bottom Sheet Drawer for Tools */}
      {toolsOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm lg:hidden animate-in fade-in duration-200">
          <div
            className="flex-1"
            onClick={() => setToolsOpen(false)}
          />
          <div className="p-6 rounded-t-3xl glass-panel border-t border-white/10 shadow-2xl space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  CAS AI Creative Tools
                </h3>
                <p className="text-xs text-slate-400">All-in-one studio intelligence tools</p>
              </div>
              <button
                onClick={() => setToolsOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {tools.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => {
                      onNavigate(t.id);
                      setToolsOpen(false);
                    }}
                    className="p-3.5 rounded-xl glass-card border border-white/10 hover:border-cyan-500/30 text-left flex items-start gap-3 transition-colors"
                  >
                    <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-white block">{t.label}</span>
                      <span className="text-[10px] text-slate-400 block line-clamp-1">{t.desc}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Persistent Bottom Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden h-16 glass-panel border-t border-white/10 flex items-center justify-around px-2">
        <button
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-medium transition-colors ${
            currentTab === 'home' ? 'text-cyan-400 font-bold' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button
          onClick={() => onNavigate('chat')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-medium transition-colors ${
            currentTab === 'chat' ? 'text-cyan-400 font-bold' : 'text-slate-400 hover:text-white'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Chat</span>
        </button>

        {/* Central Glowing Orb Shortcut */}
        <button
          onClick={() => onNavigate('voice')}
          className="relative -top-3 p-3 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-600 shadow-lg shadow-cyan-500/30 text-white flex items-center justify-center active:scale-95 transition-transform"
        >
          <Mic className="w-5 h-5" />
        </button>

        <button
          onClick={() => setToolsOpen(true)}
          className="flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-medium text-slate-400 hover:text-white transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          <span>Tools</span>
        </button>

        <button
          onClick={() => onNavigate('usage')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-medium transition-colors ${
            currentTab === 'usage' ? 'text-cyan-400 font-bold' : 'text-slate-400 hover:text-white'
          }`}
        >
          <BarChart2 className="w-4 h-4" />
          <span>Usage</span>
        </button>
      </nav>
    </>
  );
};
