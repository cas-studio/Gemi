import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import {
  DEFAULT_WAKE_WORD,
  WAKE_WORD_PRESETS,
  loadLocalWakeWordSettings,
  saveLocalWakeWordSettings,
  validateWakeWord,
} from '../utils/wakeWord.js';
import {
  Settings,
  User as UserIcon,
  Shield,
  Brain,
  Radio,
  Trash2,
  Download,
  CheckCircle2,
} from 'lucide-react';

export const SettingsView: React.FC = () => {
  const { user, updateProfile, deleteAccount, logout, openLoginModal } = useAuth();
  const localWake = loadLocalWakeWordSettings();

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [theme, setTheme] = useState(user?.settings?.theme || 'dark');
  const [voice, setVoice] = useState(user?.settings?.voice || 'Kore');
  const [wakeWord, setWakeWord] = useState(
    user?.settings?.wakeWord || localWake.wakeWord || DEFAULT_WAKE_WORD
  );
  const [wakeWordEnabled, setWakeWordEnabled] = useState(
    user?.settings?.wakeWordEnabled ?? localWake.enabled
  );
  const [memoryEnabled, setMemoryEnabled] = useState(user?.settings?.memoryEnabled ?? true);
  const [optOutTraining, setOptOutTraining] = useState(user?.settings?.optOutTraining ?? true);
  const [rememberedContext, setRememberedContext] = useState<string[]>(
    user?.settings?.rememberedContext || [
      'User prefers concise, high-signal technical answers.',
      'User works primarily with modern TypeScript and full-stack web architectures.',
    ]
  );
  const [newContextItem, setNewContextItem] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.settings?.wakeWord) {
      setWakeWord(user.settings.wakeWord);
    }
    if (typeof user?.settings?.wakeWordEnabled === 'boolean') {
      setWakeWordEnabled(user.settings.wakeWordEnabled);
    }
  }, [user?.settings?.wakeWord, user?.settings?.wakeWordEnabled]);

  if (!user) {
    return (
      <div className="p-8 text-center glass-panel rounded-2xl border border-white/10 max-w-md mx-auto my-12">
        <p className="text-slate-400 mb-4">Please sign in to manage your account and privacy preferences.</p>
        <button
          onClick={openLoginModal}
          className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-white font-semibold text-xs shadow-md"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSaveSettings = async () => {
    const wakeCheck = validateWakeWord(wakeWord);
    if (!wakeCheck.valid) {
      setStatusError(wakeCheck.error || 'Please enter a valid wake word (2–32 characters).');
      return;
    }
    setStatusError(null);
    setWakeWord(wakeCheck.cleaned);
    saveLocalWakeWordSettings({ wakeWord: wakeCheck.cleaned, enabled: wakeWordEnabled });

    try {
      await updateProfile({
        name,
        bio,
        settings: {
          ...user.settings,
          theme,
          voice,
          wakeWord: wakeCheck.cleaned,
          wakeWordEnabled,
          memoryEnabled,
          optOutTraining,
          rememberedContext,
        },
      });
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2500);
    } catch (err) {
      console.error('Failed to update settings:', err);
      setStatusError('Failed to save settings to server. Wake word was saved locally.');
    }
  };

  const handleAddContext = () => {
    if (!newContextItem.trim()) return;
    setRememberedContext((prev) => [...prev, newContextItem.trim()]);
    setNewContextItem('');
  };

  const handleRemoveContext = (idx: number) => {
    setRememberedContext((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleExportData = async () => {
    try {
      const chats = await api.getChats();
      const images = await api.getImages();
      const files = await api.getFiles();
      const usage = await api.getUsageStats();

      const exportBundle = {
        exportDate: new Date().toISOString(),
        user: { id: user.id, email: user.email, name: user.name },
        chats,
        images,
        files,
        usage,
      };

      const blob = new Blob([JSON.stringify(exportBundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CAS-AI-Export-${user.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      alert('Data export failed.');
    }
  };

  const handleDeleteAllChats = async () => {
    if (!confirm('Permanently wipe all private chat conversations? This cannot be undone.')) return;
    try {
      await api.deleteAllChats();
      alert('All chats deleted permanently.');
    } catch (err) {
      alert('Failed to delete chats.');
    }
  };

  const handleDeleteAccount = async () => {
    if (
      !confirm(
        'PERMANENT ACCOUNT DELETION:\nAre you absolutely sure? All private chats, documents, images, and usage logs will be wiped permanently.'
      )
    )
      return;
    try {
      await deleteAccount();
      alert('Your account and private data have been purged.');
    } catch (err) {
      alert('Account deletion failed.');
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-8 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
            Control Center
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-cyan-400" />
          Settings & Privacy Controls
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Manage your identity, AI persona parameters, memory persistence, and data sovereignty.
        </p>
      </div>

      {isSaved && (
        <div className="p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2 shadow-lg animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Your settings and preferences have been updated successfully!</span>
        </div>
      )}

      {statusError && (
        <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2 shadow-lg animate-in fade-in">
          <span>{statusError}</span>
        </div>
      )}

      {/* User Profile */}
      <div className="p-6 glass-panel rounded-2xl border border-white/10 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <UserIcon className="w-4 h-4 text-cyan-400" />
          User Profile & Identity
        </h2>

        <div className="flex items-center gap-4">
          <img
            src={user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.id}`}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl border-2 border-cyan-400/40 object-cover bg-slate-800"
          />
          <div>
            <p className="text-base font-bold text-white">{user.name}</p>
            <p className="text-xs text-slate-400">{user.email}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                {user.provider === 'google' ? 'Google Account' : 'Password Auth'}
              </span>
              <span className="text-[10px] text-slate-500">
                Member since {new Date(user.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Display Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Bio / Role</label>
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="e.g. Senior AI Systems Engineer"
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>
      </div>

      {/* AI Preferences & Memory */}
      <div className="p-6 glass-panel rounded-2xl border border-white/10 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Brain className="w-4 h-4 text-purple-400" />
          AI Memory & Persona Controls
        </h2>

        <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/80 border border-white/5">
          <div>
            <span className="text-xs font-semibold text-white block">Conversational Memory</span>
            <span className="text-[11px] text-slate-400">
              Allow CAS AI to remember high-level preferences across conversations.
            </span>
          </div>
          <input
            type="checkbox"
            checked={memoryEnabled}
            onChange={(e) => setMemoryEnabled(e.target.checked)}
            className="w-4 h-4 accent-cyan-400 rounded cursor-pointer"
          />
        </div>

        {memoryEnabled && (
          <div className="space-y-2 pt-2">
            <span className="text-xs font-semibold text-slate-300 block">
              Remembered Facts & Directives ({rememberedContext.length})
            </span>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {rememberedContext.map((ctx, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 text-xs text-slate-200"
                >
                  <span className="truncate pr-2">{ctx}</span>
                  <button
                    onClick={() => handleRemoveContext(idx)}
                    className="text-slate-400 hover:text-rose-400 font-bold px-1"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newContextItem}
                onChange={(e) => setNewContextItem(e.target.value)}
                placeholder="Add custom preference (e.g. Always format responses in Markdown)..."
                className="flex-1 bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={handleAddContext}
                className="px-3 py-1.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold hover:bg-cyan-500/30"
              >
                Add
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Default Voice Persona</label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value as any)}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-cyan-400 font-semibold focus:outline-none"
            >
              <option value="Kore">Kore (Warm & Natural)</option>
              <option value="Fenrir">Fenrir (Authoritative & Deep)</option>
              <option value="Puck">Puck (Energetic & Expressive)</option>
              <option value="Zephyr">Zephyr (Futuristic & Crisp)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Theme Preset</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as any)}
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-semibold focus:outline-none"
            >
              <option value="dark">Deep Obsidian Dark</option>
              <option value="oled">Pure OLED Black</option>
              <option value="cyber">Cyberpunk Neon</option>
            </select>
          </div>
        </div>

        {/* Custom Wake Word Control */}
        <div className="pt-3 border-t border-white/10 space-y-3">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/80 border border-white/5">
            <div className="flex items-center gap-2.5">
              <Radio className="w-4 h-4 text-cyan-400 shrink-0" />
              <div>
                <span className="text-xs font-semibold text-white block">
                  Hands-Free Wake Word Detection
                </span>
                <span className="text-[11px] text-slate-400">
                  Say &ldquo;{wakeWord || DEFAULT_WAKE_WORD}&rdquo; to initiate voice dialogue automatically.
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              checked={wakeWordEnabled}
              onChange={(e) => setWakeWordEnabled(e.target.checked)}
              className="w-4 h-4 accent-cyan-400 rounded cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Custom Wake Word Phrase
            </label>
            <input
              type="text"
              maxLength={32}
              value={wakeWord}
              onChange={(e) => {
                setWakeWord(e.target.value);
                setStatusError(null);
              }}
              placeholder="e.g. Hey Gemi"
              className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {WAKE_WORD_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setWakeWord(preset);
                    setStatusError(null);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                    wakeWord.trim().toLowerCase() === preset.toLowerCase()
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40'
                      : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Privacy & Sovereignty */}
      <div className="p-6 glass-panel rounded-2xl border border-white/10 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-400" />
          Privacy & Data Sovereignty
        </h2>

        <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/80 border border-white/5">
          <div>
            <span className="text-xs font-semibold text-white block">
              Exclude Conversations from Model Training
            </span>
            <span className="text-[11px] text-slate-400">
              Zero training policy: Your private prompts and documents are strictly isolated.
            </span>
          </div>
          <input
            type="checkbox"
            checked={optOutTraining}
            onChange={(e) => setOptOutTraining(e.target.checked)}
            className="w-4 h-4 accent-emerald-400 rounded cursor-pointer"
          />
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={handleExportData}
            className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white transition-colors"
          >
            <Download className="w-4 h-4 text-cyan-400" />
            <span>Export All Data (JSON)</span>
          </button>

          <button
            onClick={handleDeleteAllChats}
            className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-300 border border-rose-500/20 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete All Chats</span>
          </button>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex justify-between items-center pt-2">
        <button
          onClick={handleDeleteAccount}
          className="text-xs text-rose-500 hover:text-rose-400 font-semibold"
        >
          Delete Account Permanently
        </button>

        <div className="flex items-center gap-3">
          <button
            onClick={logout}
            className="py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            Log Out
          </button>
          <button
            onClick={handleSaveSettings}
            className="py-2.5 px-6 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 active:scale-95 transition-all"
          >
            Save All Changes
          </button>
        </div>
      </div>
    </div>
  );
};
