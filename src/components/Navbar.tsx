import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import {
  Sparkles,
  Zap,
  User as UserIcon,
  LogOut,
  Settings,
  Shield,
  BarChart3,
  Menu,
} from 'lucide-react';

interface NavbarProps {
  currentTab: string;
  onNavigate: (tab: string) => void;
  onToggleSidebar?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab: _currentTab, onNavigate, onToggleSidebar }) => {
  const { user, isAuthenticated, logout, openLoginModal, openSignUpModal } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full h-16 glass-panel border-b border-white/10 px-4 sm:px-6 flex items-center justify-between">
      {/* Left: Mobile Toggle & Brand */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          aria-label="Toggle menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-cyan-500/25 group-hover:scale-105 transition-transform">
            <Sparkles className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-white group-hover:text-cyan-300 transition-colors">
                CAS AI STUDIO
              </span>
              <span className="hidden sm:inline-block px-1.5 py-0.2 rounded text-[10px] font-bold uppercase tracking-wider bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                PRO
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-medium tracking-wide -mt-0.5">
              Chat. Create. Imagine.
            </p>
          </div>
        </div>
      </div>

      {/* Center: Quick navigation links */}
      <nav className="hidden md:flex items-center gap-1 text-xs font-medium text-slate-400">
        <button
          onClick={() => onNavigate('chat')}
          className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/5 transition-colors"
        >
          Chat
        </button>
        <button
          onClick={() => onNavigate('voice')}
          className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/5 transition-colors"
        >
          Voice
        </button>
        <button
          onClick={() => onNavigate('images')}
          className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/5 transition-colors"
        >
          Images
        </button>
        <button
          onClick={() => onNavigate('videos')}
          className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/5 transition-colors"
        >
          Videos
        </button>
        <button
          onClick={() => onNavigate('writing')}
          className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/5 transition-colors"
        >
          Writing
        </button>
        <button
          onClick={() => onNavigate('coding')}
          className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/5 transition-colors"
        >
          Coding
        </button>
      </nav>

      {/* Right: Credits indicator & Auth */}
      <div className="flex items-center gap-3">
        {isAuthenticated && (
          <button
            onClick={() => onNavigate('usage')}
            title="View personal token usage and AI credits"
            className="flex items-center gap-1.5 py-1.5 px-3 rounded-full bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/25 text-xs font-semibold transition-all hover:scale-[1.02] shadow-sm shadow-cyan-500/10"
          >
            <Zap className="w-3.5 h-3.5 fill-cyan-400" />
            <span className="hidden sm:inline">Credits:</span>
            <span>8,650</span>
          </button>
        )}

        {isAuthenticated && user ? (
          <div className="relative">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2 p-1 rounded-full hover:bg-white/5 border border-transparent hover:border-white/10 transition-colors"
            >
              <img
                src={user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.id}`}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full border border-cyan-400/40 object-cover bg-slate-800"
              />
            </button>

            {dropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-64 rounded-2xl glass-panel border border-white/10 shadow-2xl p-2 z-50 text-slate-200 animate-in fade-in duration-150">
                  <div className="px-3 py-2 border-b border-white/5">
                    <p className="text-sm font-semibold text-white truncate">{user.name}</p>
                    <p className="text-xs text-slate-400 truncate">{user.email}</p>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-500/20">
                      {user.role === 'admin' ? 'Administrator' : 'Pro Creator'}
                    </span>
                  </div>

                  <div className="py-1">
                    <button
                      onClick={() => {
                        setDropdownOpen(false);
                        onNavigate('usage');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-xl hover:bg-white/5 hover:text-cyan-300 transition-colors text-left"
                    >
                      <BarChart3 className="w-4 h-4 text-cyan-400" />
                      <span>Personal Usage & Credits</span>
                    </button>

                    <button
                      onClick={() => {
                        setDropdownOpen(false);
                        onNavigate('settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-xl hover:bg-white/5 hover:text-white transition-colors text-left"
                    >
                      <Settings className="w-4 h-4 text-slate-400" />
                      <span>Account & Privacy Settings</span>
                    </button>

                    {user.role === 'admin' && (
                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          onNavigate('admin');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-xl hover:bg-purple-500/10 text-purple-300 transition-colors text-left"
                      >
                        <Shield className="w-4 h-4 text-purple-400" />
                        <span>Admin Portal</span>
                      </button>
                    )}
                  </div>

                  <div className="pt-1 border-t border-white/5">
                    <button
                      onClick={() => {
                        setDropdownOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-xl hover:bg-rose-500/10 text-rose-300 transition-colors text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={openLoginModal}
              className="py-1.5 px-3.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={openSignUpModal}
              className="py-1.5 px-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs font-semibold shadow-md shadow-cyan-500/20 transition-all active:scale-95"
            >
              Get Started
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
