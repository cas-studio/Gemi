import React from 'react';
import { useAuth } from '../context/AuthContext.js';
import {
  Home,
  MessageSquare,
  Mic,
  Sparkles,
  Image as ImageIcon,
  Video,
  Edit3,
  FileText,
  Code,
  FolderKanban,
  FileCode2,
  BarChart2,
  Settings,
  ShieldAlert,
  ChevronRight,
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onNavigate: (tab: string) => void;
  isOpen: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onNavigate, isOpen, onClose }) => {
  const { user } = useAuth();

  const mainNav = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'chat', label: 'AI Chat', icon: MessageSquare, badge: 'Private' },
    { id: 'voice', label: 'CAS Voice', icon: Mic, badge: '3D Orb' },
    { id: 'create', label: 'Create Hub', icon: Sparkles },
    { id: 'images', label: 'Images', icon: ImageIcon },
    { id: 'videos', label: 'Videos', icon: Video },
    { id: 'editor', label: 'Media Editor', icon: Edit3 },
    { id: 'writing', label: 'AI Writing', icon: FileText },
    { id: 'coding', label: 'AI Coding', icon: Code },
    { id: 'files', label: 'Document AI', icon: FileCode2 },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
  ];

  const bottomNav = [
    { id: 'usage', label: 'Personal Usage', icon: BarChart2, highlight: true },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  if (user?.role === 'admin') {
    bottomNav.push({ id: 'admin', label: 'Admin Portal', icon: ShieldAlert, highlight: false });
  }

  return (
    <>
      {/* Backdrop for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed lg:static top-0 bottom-0 left-0 z-40 w-64 glass-panel border-r border-white/10 flex flex-col justify-between py-4 px-3 transition-transform duration-300 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="space-y-6 overflow-y-auto">
          {/* Section: Main Menu */}
          <div className="space-y-1">
            <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Studio Core
            </span>
            {mainNav.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.id);
                    onClose?.();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all group ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-500/20 to-indigo-500/10 text-cyan-300 border border-cyan-500/30 shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 transition-colors ${isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-white'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Section: Account & Management */}
        <div className="pt-4 border-t border-white/5 space-y-1">
          <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Account & System
          </span>
          {bottomNav.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  onClose?.();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-500/20 to-indigo-500/10 text-cyan-300 border border-cyan-500/30'
                    : item.highlight
                    ? 'text-cyan-400/90 hover:text-cyan-300 hover:bg-cyan-500/10'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 opacity-50" />
              </button>
            );
          })}

          <div className="pt-3 px-3">
            <p className="text-[10px] text-slate-500 font-medium">
              Chandan AI Studio
            </p>
            <p className="text-[9px] text-slate-600">
              v3.8 • Private AI OS
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};
