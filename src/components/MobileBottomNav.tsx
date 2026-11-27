import React from 'react';
import { Home, MessageSquare, Mic, Sparkles, Sliders } from 'lucide-react';

interface MobileBottomNavProps {
  currentTab: string;
  onNavigate: (tab: string) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ currentTab, onNavigate }) => {
  const tabs = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'voice', label: 'Voice', icon: Mic, isOrb: true },
    { id: 'create', label: 'Create', icon: Sparkles },
    { id: 'tools', label: 'Tools', icon: Sliders },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#07090e]/95 backdrop-blur-2xl border-t border-white/10 px-2 pt-1 pb-safe max-w-md md:max-w-3xl lg:max-w-4xl xl:max-w-5xl mx-auto">
      <div className="flex items-center justify-around h-14">
        {tabs.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = Boolean(tab && tab.id && currentTab === tab.id);
          const tabId = tab?.id || `tab_${idx}`;

          if (tab.isOrb) {
            return (
              <button
                key={tabId}
                onClick={() => tab?.id && onNavigate(tab.id)}
                className="relative -top-3 flex flex-col items-center"
              >
                <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 shadow-lg shadow-cyan-500/30 flex items-center justify-center text-white active:scale-95 transition-transform border border-cyan-300/40">
                  <Mic className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold text-cyan-300 mt-0.5">Voice</span>
              </button>
            );
          }

          return (
            <button
              key={tabId}
              onClick={() => tab?.id && onNavigate(tab.id)}
              className={`flex flex-col items-center justify-center w-14 py-1 rounded-xl transition-colors ${
                isActive ? 'text-cyan-400 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {isActive && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400" />
                )}
              </div>
              <span className="text-[10px] mt-1">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
