import React from 'react';
import { Sparkles, Shield, Heart } from 'lucide-react';

interface FooterProps {
  onNavigate?: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="w-full mt-auto border-t border-white/5 bg-[#06080d]/80 backdrop-blur-md py-8 px-4 sm:px-8 text-xs text-slate-400">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Brand identity */}
        <div className="flex flex-col items-center md:items-start gap-1">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span className="font-bold text-slate-200 tracking-wide">CAS AI STUDIO</span>
          </div>
          <p className="text-slate-500 text-[11px] mt-0.5">
            Chat. Create. Imagine. — Your private AI workspace for conversation, creativity, voice, images, videos and more.
          </p>
        </div>

        {/* Quick Links */}
        <div className="flex items-center gap-6 text-[11px]">
          <button
            onClick={() => onNavigate?.('usage')}
            className="hover:text-cyan-400 transition-colors"
          >
            Personal Usage
          </button>
          <button
            onClick={() => onNavigate?.('settings')}
            className="hover:text-cyan-400 transition-colors"
          >
            Privacy & Security
          </button>
          <div className="flex items-center gap-1 text-slate-500">
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span>Row-Level Isolated</span>
          </div>
        </div>

        {/* Official Spec Footer Text */}
        <div className="text-center md:text-right text-[11px] text-slate-500 leading-relaxed">
          <p className="font-semibold text-slate-400">
            © 2026 CAS AI STUDIO
          </p>
          <p>Founded by Chandan Shanbhag</p>
          <p className="text-cyan-400/80">100% Free for All • CAS AI Studio</p>
          <p className="text-[10px] text-slate-600 mt-1">
            CAS AI STUDIO — Founder: Chandan Shanbhag | Completely Free for Everyone
          </p>
        </div>
      </div>
    </footer>
  );
};
