import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { BlackOrbBot } from './BlackOrbBot.js';
import { Sparkles, Zap, ChevronDown, User as UserIcon, LogOut, Check, Coins, Crown } from 'lucide-react';

interface MobileHeaderProps {
  currentModel: string;
  onSelectModel: (model: string) => void;
  onOpenUsage: () => void;
  onOpenProfile: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  currentModel,
  onSelectModel,
  onOpenUsage,
  onOpenProfile,
}) => {
  const { user, isAuthenticated, openLoginModal, userUsage, openSubscriptionModal, subscription } = useAuth();
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);

  const models = [
    { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite', tag: 'Ultra Fast & High Quota' },
    { id: 'gemini-4-hydrogen', name: 'Gemini 4 Flash', tag: 'Fast & Sharp' },
    { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro', tag: 'Deep Reasoning' },
  ];

  const currentModelObj = models.find((m) => Boolean(m && m.id === currentModel)) || models[0];

  return (
    <header className="sticky top-0 z-40 w-full h-14 bg-[#07090e]/90 backdrop-blur-xl border-b border-white/10 px-3.5 flex items-center justify-between">
      {/* Brand Logo */}
      <div className="flex items-center gap-2">
        <BlackOrbBot size={28} state="idle" showShadow={false} />
        <div className="flex flex-col">
          <span className="text-sm font-extrabold tracking-tight text-white leading-none">
            CAS + KIRO AI
          </span>
          <span className="text-[9px] text-cyan-400/90 font-medium tracking-tight">
            Founder: Chandan Shanbhag • Free for All
          </span>
        </div>
      </div>

      {/* Model Selector Pill */}
      <div className="relative">
        <button
          onClick={() => setModelDropdownOpen(!modelDropdownOpen)}
          className="flex items-center gap-1.5 py-1 px-2.5 rounded-full bg-slate-900 border border-white/10 hover:border-cyan-400/40 text-xs text-slate-200 transition-colors"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
          <span className="font-semibold truncate max-w-[95px] text-[11px]">
            {currentModelObj.name.replace('Gemini ', '')}
          </span>
          <ChevronDown className="w-3 h-3 text-slate-400" />
        </button>

        {modelDropdownOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setModelDropdownOpen(false)}
            />
            <div className="absolute left-1/2 -translate-x-1/2 top-9 w-52 rounded-2xl glass-panel border border-white/10 shadow-2xl p-1.5 z-50 animate-in fade-in duration-150">
              <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Select Model
              </span>
              {models.map((m) => {
                const isSelected = currentModel === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      onSelectModel(m.id);
                      setModelDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <div>
                      <span className="block">{m.name}</span>
                      <span className="text-[10px] text-slate-400 block font-normal">{m.tag}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Status & Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Live Credit Pill */}
        <button
          onClick={() => openSubscriptionModal('credits')}
          className="flex items-center gap-1 py-1 px-2.5 rounded-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-bold transition-all active:scale-95 shadow-sm"
          title="Click to recharge credits or manage plan"
        >
          <Coins className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span className="text-[11px] font-black tracking-tight">
            {(userUsage?.credits?.remaining ?? 1000).toLocaleString()}
          </span>
        </button>

        <div
          className="hidden xs:flex items-center gap-1 py-0.5 px-2 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-semibold"
          title="AI Service Active"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>Online</span>
        </div>

        {isAuthenticated && user && !user.email?.endsWith('@guest.caspro.ai') ? (
          <button
            onClick={onOpenProfile}
            className="p-0.5 rounded-full border border-cyan-400/40 hover:scale-105 transition-transform"
          >
            <img
              src={user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user?.id || 'guest'}`}
              alt={user.name || 'User'}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover bg-slate-800"
            />
          </button>
        ) : (
          <button
            onClick={openLoginModal}
            className="py-1 px-2.5 rounded-lg bg-cyan-500 text-white font-bold text-xs shadow-md"
          >
            Sign In
          </button>
        )}
      </div>
    </header>
  );
};
