import React from 'react';
import { useAuth } from '../context/AuthContext.js';
import { BlackOrbBot } from './BlackOrbBot.js';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  MessageSquare,
  Mic,
  Image as ImageIcon,
  Video,
  Code,
  FileText,
  BarChart2,
  Lock,
} from 'lucide-react';

interface LandingPageProps {
  onStartCreating: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onStartCreating }) => {
  const { user, openLoginModal, googleLogin } = useAuth();

  const handleContinueWithGoogle = () => {
    if (user) {
      onStartCreating();
    } else {
      googleLogin('c11666554699@gmail.com', 'Chandan AI Creator');
    }
  };

  const featureCards = [
    {
      title: 'Private AI Chat & Research',
      desc: 'Row-level encrypted multi-turn conversations with real-time web search grounding and citations.',
      icon: MessageSquare,
      color: 'from-cyan-500 to-blue-600',
    },
    {
      title: 'CAS Voice Conversation',
      desc: 'Multimodal 3D glowing orb with dynamic listening, thinking, and speaking sound-wave states.',
      icon: Mic,
      color: 'from-purple-500 to-pink-600',
    },
    {
      title: 'AI Image & Video Studio',
      desc: 'High-resolution image generation with custom aspect ratios, styles, and cinematic Veo video motion.',
      icon: ImageIcon,
      color: 'from-amber-500 to-rose-600',
    },
    {
      title: 'Coding & Document Intelligence',
      desc: 'Multi-language code generator, syntax debugger, and private PDF/DOCX analytical extraction.',
      icon: Code,
      color: 'from-emerald-500 to-teal-600',
    },
    {
      title: 'Personal Usage Dashboard',
      desc: 'Real-time telemetry showing token consumption, modality breakdowns, and remaining credit quotas.',
      icon: BarChart2,
      color: 'from-indigo-500 to-cyan-500',
    },
    {
      title: 'Zero Training Sovereignty',
      desc: 'Your private data, chats, and documents remain strictly isolated. No data is used for model training.',
      icon: Lock,
      color: 'from-slate-600 to-slate-800',
    },
  ];

  return (
    <div className="relative overflow-hidden min-h-screen flex flex-col justify-between">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-to-tr from-cyan-500/10 via-purple-600/10 to-transparent rounded-full blur-[140px] pointer-events-none" />

      {/* Hero Section */}
      <section className="relative pt-12 sm:pt-20 pb-16 px-4 sm:px-6 max-w-5xl mx-auto text-center flex flex-col items-center">
        {/* Top Tag Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-xs font-semibold mb-6 shadow-sm shadow-cyan-500/10 animate-in fade-in">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>Next-Generation Private AI Operating System</span>
        </div>

        {/* Prominent 3D Animated AI Orb */}
        <div className="relative my-4">
          <BlackOrbBot state="idle" size={168} showShadow={true} />
        </div>

        {/* Hero Title & Exact Tagline */}
        <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white mb-2">
          CAS AI STUDIO
        </h1>

        <p className="text-lg sm:text-2xl font-bold bg-gradient-to-r from-cyan-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent mb-4 tracking-wide">
          Chat. Create. Imagine.
        </p>

        {/* Subtitle */}
        <p className="text-sm sm:text-lg text-slate-400 max-w-2xl mx-auto mb-8 leading-relaxed">
          Your private AI workspace for conversation, creativity, voice, images, videos and more.
        </p>

        {/* Primary Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
          <button
            onClick={onStartCreating}
            className="w-full sm:w-auto flex items-center justify-center gap-2.5 py-4 px-8 rounded-2xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white font-bold text-sm shadow-xl shadow-cyan-500/25 active:scale-95 transition-all group"
          >
            <span>Start Creating</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>

          <button
            onClick={handleContinueWithGoogle}
            className="w-full sm:w-auto flex items-center justify-center gap-3 py-4 px-8 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm shadow-lg shadow-white/10 active:scale-95 transition-all"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>

        {/* Security endorsement badge */}
        <div className="flex items-center gap-2 text-xs text-slate-500 mt-8">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Strict user isolation • Server-side API credentials • Encrypted sessions</span>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="text-center mb-10">
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Integrated Creative Intelligence Suite
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Everything you need to conceptualize, write, program, generate, and animate in one unified platform.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {featureCards.map((feat, i) => {
            const Icon = feat.icon;
            return (
              <div
                key={i}
                className="p-6 rounded-2xl glass-card border border-white/10 glass-card-hover text-left flex flex-col justify-between group"
              >
                <div>
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${feat.color} flex items-center justify-center text-white mb-4 shadow-lg group-hover:scale-105 transition-transform`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white mb-1.5 group-hover:text-cyan-300 transition-colors">
                    {feat.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>

                <div className="mt-6 pt-3 border-t border-white/5 flex items-center gap-1.5 text-xs font-semibold text-cyan-400">
                  <span>Explore workspace</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
