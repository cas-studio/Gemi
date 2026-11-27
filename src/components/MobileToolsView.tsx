import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { UsageDashboard } from './UsageDashboard.js';
import { SubscriptionPlansView } from './SubscriptionPlansView.js';
import {
  Sliders,
  User as UserIcon,
  Shield,
  Brain,
  Download,
  Trash2,
  LogOut,
  Zap,
  Sparkles,
  CheckCircle2,
  Check,
  Crown,
  Coins,
} from 'lucide-react';

interface MobileToolsViewProps {
  onOpenAdmin?: () => void;
}

export const MobileToolsView: React.FC<MobileToolsViewProps> = ({ onOpenAdmin }) => {
  const { user, logout, deleteAccount, updateProfile, openLoginModal, subscription, openSubscriptionModal } = useAuth();
  const [activeTab, setActiveTab] = useState<'plans' | 'usage' | 'settings'>('plans');
  const [memoryEnabled, setMemoryEnabled] = useState(user?.settings?.memoryEnabled ?? true);
  const [optOutTraining, setOptOutTraining] = useState(user?.settings?.optOutTraining ?? true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleToggleMemory = async (val: boolean) => {
    setMemoryEnabled(val);
    if (!user) return;
    await updateProfile({
      settings: { ...user.settings, memoryEnabled: val },
    });
    setStatusMsg(val ? 'Conversational memory active' : 'Conversational memory disabled');
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleToggleOptOut = async (val: boolean) => {
    setOptOutTraining(val);
    if (!user) return;
    await updateProfile({
      settings: { ...user.settings, optOutTraining: val },
    });
    setStatusMsg('Zero-training privacy preference saved');
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleExportData = async () => {
    if (!user) return;
    try {
      const chats = await api.getChats();
      const images = await api.getImages();
      const files = await api.getFiles();
      const usage = await api.getUsageStats();

      const blob = new Blob(
        [JSON.stringify({ user, chats, images, files, usage }, null, 2)],
        { type: 'application/json' }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CASPRO-User-Data-${user?.id || 'export'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Data export failed.');
    }
  };

  const handleDeleteAllChats = async () => {
    if (!confirm('Permanently delete all private chat conversations? This cannot be undone.')) return;
    await api.deleteAllChats();
    setStatusMsg('All private conversations deleted.');
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleDeleteAccount = async () => {
    if (
      !confirm(
        'PERMANENT ACCOUNT PURGE:\nAre you sure you want to delete your account? All private records will be erased.'
      )
    )
      return;
    await deleteAccount();
  };

  return (
    <div className="p-4 space-y-5 pb-28 animate-in fade-in duration-300">
      {/* Tab Switcher: Plans vs Usage vs Settings */}
      <div className="flex rounded-2xl bg-slate-900/90 p-1 border border-white/10 text-xs">
        <button
          onClick={() => setActiveTab('plans')}
          className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'plans'
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
              : 'text-slate-400'
          }`}
        >
          <Crown className="w-3.5 h-3.5" />
          <span>Plans & Credits</span>
        </button>

        <button
          onClick={() => setActiveTab('usage')}
          className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'usage'
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
              : 'text-slate-400'
          }`}
        >
          <Zap className="w-3.5 h-3.5 fill-cyan-400" />
          <span>Usage & Stats</span>
        </button>

        <button
          onClick={() => setActiveTab('settings')}
          className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'settings'
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
              : 'text-slate-400'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Account & Privacy</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {activeTab === 'plans' ? (
        <SubscriptionPlansView />
      ) : activeTab === 'usage' ? (
        <UsageDashboard />
      ) : (
        <div className="space-y-4">
          {/* User Profile Card */}
          <div className="glass-panel p-4 rounded-2xl border border-white/10 space-y-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              User Profile
            </span>
            {user ? (
              <div className="flex items-center gap-3">
                <img
                  src={user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user?.id || 'guest'}`}
                  alt={user.name || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover border border-cyan-400/40 bg-slate-800"
                />
                <div className="overflow-hidden">
                  <p className="text-sm font-bold text-white truncate">{user.name}</p>
                  <p className="text-xs text-slate-400 truncate">{user.email}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="inline-block text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                      {subscription?.tierName || (user.role === 'admin' ? 'CAS Pro Ultimate' : 'CAS Premium')}
                    </span>
                    <button
                      onClick={() => setActiveTab('plans')}
                      className="text-[10px] text-cyan-400 hover:underline font-semibold"
                    >
                      Manage Plan →
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-2 space-y-2">
                <p className="text-xs text-slate-400">Sign in to manage your account</p>
                <button
                  onClick={openLoginModal}
                  className="py-2 px-4 rounded-xl bg-cyan-500 text-white font-bold text-xs"
                >
                  Continue with Google / Email
                </button>
              </div>
            )}
          </div>

          {/* Privacy & Sovereignty */}
          <div className="glass-panel p-4 rounded-2xl border border-white/10 space-y-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Privacy & Memory
            </span>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-white/5">
              <div>
                <span className="text-xs font-semibold text-white block">AI Memory</span>
                <span className="text-[10px] text-slate-400">Remember user preferences</span>
              </div>
              <input
                type="checkbox"
                checked={memoryEnabled}
                onChange={(e) => handleToggleMemory(e.target.checked)}
                className="w-4 h-4 accent-cyan-400 rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-white/5">
              <div>
                <span className="text-xs font-semibold text-white block">Zero Data Training</span>
                <span className="text-[10px] text-slate-400">Exclude from model training</span>
              </div>
              <input
                type="checkbox"
                checked={optOutTraining}
                onChange={(e) => handleToggleOptOut(e.target.checked)}
                className="w-4 h-4 accent-emerald-400 rounded cursor-pointer"
              />
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={handleExportData}
                className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex items-center justify-center gap-2"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                <span>Export My Private Data (JSON)</span>
              </button>

              <button
                onClick={handleDeleteAllChats}
                className="w-full py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-300 border border-rose-500/20 flex items-center justify-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete All Private Chats</span>
              </button>
            </div>
          </div>

          {/* Account Actions */}
          {user && (
            <div className="pt-2 flex items-center justify-between text-xs">
              <button
                onClick={handleDeleteAccount}
                className="text-rose-500 hover:text-rose-400 font-semibold text-[11px]"
              >
                Delete Account
              </button>

              <button
                onClick={logout}
                className="py-1.5 px-3 rounded-lg text-slate-400 hover:text-white bg-white/5"
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      )}

      {/* Official Required Branding Footer */}
      <footer className="pt-6 border-t border-white/5 text-center text-[10px] text-slate-500 space-y-1">
        <p className="font-semibold text-slate-400">© 2026 CAS AI STUDIO • 100% Free for All</p>
        <p>Founder: Chandan Shanbhag • Chandan AI Studio</p>
      </footer>
    </div>
  );
};
