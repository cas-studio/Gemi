import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Smartphone,
  CheckCircle2,
  Share2,
  ExternalLink,
  ShieldCheck,
  Zap,
  Sparkles,
  ArrowDownToLine,
  Layers,
  Copy,
  Info,
  Check
} from 'lucide-react';

interface AppDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
}

export const AppDownloadModal: React.FC<AppDownloadModalProps> = ({
  isOpen,
  onClose,
  theme,
}) => {
  const [activeTab, setActiveTab] = useState<'apk' | 'pwa'>('apk');
  const [downloadStatus, setDownloadStatus] = useState<'idle' | 'downloading' | 'success'>('idle');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isPwaInstalled, setIsPwaInstalled] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedApkUrl, setCopiedApkUrl] = useState(false);

  // Catch PWA beforeinstallprompt event
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handler);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsPwaInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, []);

  if (!isOpen) return null;

  const getAbsoluteApkUrl = () => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/download/apk`;
    }
    return '/download/apk';
  };

  const handleDownloadClick = async () => {
    setDownloadStatus('downloading');

    // Strategy 1: Direct window navigation (most reliable for attachment headers on Android)
    try {
      window.location.assign('/download/apk');
    } catch (e) {
      console.warn('Direct location assign failed:', e);
    }

    // Strategy 2: Blob fetch + programmatic object URL
    try {
      const response = await fetch('/download/apk');
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Gemi-AI.apk';
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
        }, 2000);
      }
    } catch (e) {
      console.warn('Blob download fallback:', e);
    }

    setTimeout(() => {
      setDownloadStatus('success');
      setTimeout(() => setDownloadStatus('idle'), 3500);
    }, 1000);
  };

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setIsPwaInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setActiveTab('pwa');
    }
  };

  const copyAppUrl = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const copyApkDownloadLink = () => {
    navigator.clipboard.writeText(getAbsoluteApkUrl());
    setCopiedApkUrl(true);
    setTimeout(() => setCopiedApkUrl(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden max-h-[92vh] flex flex-col transition-all ${
          theme === 'dark'
            ? 'bg-[#1e1f20] border-[#2e2f30] text-[#e3e3e3]'
            : 'bg-white border-[#e3e3e3] text-[#1f1f1f]'
        }`}
      >
        {/* Header */}
        <div
          className={`px-5 py-4 flex items-center justify-between border-b shrink-0 ${
            theme === 'dark' ? 'border-[#2e2f30] bg-[#18191a]' : 'border-[#e3e3e3] bg-[#f8fafd]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#4A88F7] via-[#8266E5] to-[#E56353] flex items-center justify-center text-white shadow-md">
              <Sparkles className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h2 className="font-semibold text-base tracking-tight flex items-center gap-2">
                Download Gemi AI
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#1a73e8]/20 text-[#1a73e8]">
                  v2.4.0
                </span>
              </h2>
              <p className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-[#444746]'}`}>
                Official Mobile App & APK
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-full transition-colors ${
              theme === 'dark' ? 'hover:bg-white/10 text-gray-400' : 'hover:bg-gray-100 text-gray-600'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="px-5 pt-3 pb-1 flex gap-2">
          <button
            onClick={() => setActiveTab('apk')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'apk'
                ? theme === 'dark'
                  ? 'bg-[#4A88F7] text-white shadow-md'
                  : 'bg-[#1a73e8] text-white shadow-md'
                : theme === 'dark'
                ? 'bg-[#282a2c] text-gray-300 hover:bg-[#323436]'
                : 'bg-gray-100 text-[#444746] hover:bg-gray-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Android APK (.apk)</span>
          </button>
          <button
            onClick={() => setActiveTab('pwa')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'pwa'
                ? theme === 'dark'
                  ? 'bg-[#4A88F7] text-white shadow-md'
                  : 'bg-[#1a73e8] text-white shadow-md'
                : theme === 'dark'
                ? 'bg-[#282a2c] text-gray-300 hover:bg-[#323436]'
                : 'bg-gray-100 text-[#444746] hover:bg-gray-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Install Web App</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 custom-scrollbar">
          {activeTab === 'apk' ? (
            <div className="space-y-4">
              {/* App Summary Card */}
              <div
                className={`p-4 rounded-2xl border ${
                  theme === 'dark'
                    ? 'bg-[#282a2c] border-[#37393b]'
                    : 'bg-[#f0f4f9] border-[#d3e3fd]'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#4A88F7]">
                      Android Package
                    </span>
                    <h3 className="text-base font-bold text-current">Gemi-AI.apk</h3>
                    <p className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-[#444746]'}`}>
                      Package: <span className="font-mono text-[11px]">ai.cas.gemi</span>
                    </p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <span className="text-xs font-bold text-emerald-500 flex items-center justify-end gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" /> Verified
                    </span>
                    <p className={`text-[11px] ${theme === 'dark' ? 'text-gray-400' : 'text-[#444746]'}`}>
                      Size: ~2.6 KB
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-black/10 dark:border-white/10 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Android 8.0 to 15</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>No root required</span>
                  </div>
                </div>
              </div>

              {/* PRIMARY DOWNLOAD LINK/BUTTON (True <a> tag for mobile browser gesture pass-through) */}
              <a
                href="/download/apk"
                download="Gemi-AI.apk"
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleDownloadClick}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#4A88F7] via-[#8266E5] to-[#E56353] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 active:scale-98 transition-all text-center cursor-pointer no-underline select-none"
              >
                {downloadStatus === 'downloading' ? (
                  <>
                    <ArrowDownToLine className="w-4 h-4 animate-bounce" />
                    <span>Starting Download...</span>
                  </>
                ) : downloadStatus === 'success' ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                    <span>Download Initiated!</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Download APK (.apk)</span>
                  </>
                )}
              </a>

              {/* Quick Actions (Copy Link, Direct Mirror) */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={copyApkDownloadLink}
                  className={`py-2 px-3 rounded-xl border text-xs flex items-center justify-center gap-1.5 transition-colors ${
                    theme === 'dark'
                      ? 'bg-[#282a2c] border-[#37393b] text-gray-300 hover:bg-[#323436]'
                      : 'bg-[#f0f4f9] border-[#d3e3fd] text-[#041e49] hover:bg-[#e9eef6]'
                  }`}
                  title="Copy direct APK link to paste into Chrome"
                >
                  {copiedApkUrl ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#4A88F7]" />
                  )}
                  <span>{copiedApkUrl ? 'Link Copied!' : 'Copy Direct Link'}</span>
                </button>

                <a
                  href="/downloads/Gemi-AI.apk"
                  download="Gemi-AI.apk"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`py-2 px-3 rounded-xl border text-xs flex items-center justify-center gap-1.5 transition-colors ${
                    theme === 'dark'
                      ? 'bg-[#282a2c] border-[#37393b] text-gray-300 hover:bg-[#323436]'
                      : 'bg-[#f0f4f9] border-[#d3e3fd] text-[#041e49] hover:bg-[#e9eef6]'
                  }`}
                  title="Backup download mirror"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                  <span>Download Mirror</span>
                </a>
              </div>

              {/* Install Instructions */}
              <div
                className={`p-3.5 rounded-2xl border text-xs space-y-2.5 ${
                  theme === 'dark' ? 'bg-[#18191a] border-[#2e2f30]' : 'bg-[#fafafa] border-[#e3e3e3]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-current">
                  <Info className="w-3.5 h-3.5 text-[#4A88F7]" />
                  <span>How to install on Android:</span>
                </div>
                <ol className="space-y-1.5 list-decimal list-inside pl-1 text-[11.5px] leading-relaxed text-gray-500 dark:text-gray-300">
                  <li>
                    Tap <strong className="text-current font-medium">Download APK</strong> above.
                  </li>
                  <li>
                    If Chrome displays <em className="text-current font-medium">"File might be harmful"</em>, tap <strong className="text-current font-medium">Download anyway</strong> (standard security note for APK downloads outside Google Play).
                  </li>
                  <li>
                    Open your notification bar or Downloads folder, tap <strong className="text-current font-medium">Gemi-AI.apk</strong>, then tap <strong className="text-current font-medium">Install</strong>.
                  </li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* PWA Summary Card */}
              <div
                className={`p-4 rounded-2xl border ${
                  theme === 'dark'
                    ? 'bg-[#282a2c] border-[#37393b]'
                    : 'bg-[#f0f4f9] border-[#d3e3fd]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-current">Install Gemi AI to Phone</h3>
                    <p className={`text-xs ${theme === 'dark' ? 'text-gray-400' : 'text-[#444746]'}`}>
                      Instant home screen app with zero download warnings
                    </p>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>

                <ul className="mt-3 pt-3 border-t border-black/10 dark:border-white/10 space-y-1.5 text-[11px] text-gray-500 dark:text-gray-300">
                  <li className="flex items-center gap-1.5">
                    <Zap className="w-3 h-3 text-[#4A88F7]" />
                    <span>Opens in full screen with no browser address bar</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Zap className="w-3 h-3 text-[#4A88F7]" />
                    <span>Works offline with cached chat sessions</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Zap className="w-3 h-3 text-[#4A88F7]" />
                    <span>Automatic updates whenever new features are added</span>
                  </li>
                </ul>
              </div>

              {/* 1-Tap Install Button */}
              {deferredPrompt && !isPwaInstalled && (
                <button
                  onClick={handleInstallPwa}
                  className="w-full py-3.5 px-4 rounded-2xl bg-[#1a73e8] hover:bg-[#1557b0] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 active:scale-98 transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Gemi AI on Home Screen</span>
                </button>
              )}

              {/* Step by step instructions for both OS */}
              <div className="space-y-2.5">
                {/* Android Chrome */}
                <div
                  className={`p-3 rounded-2xl border text-xs space-y-1.5 ${
                    theme === 'dark' ? 'bg-[#18191a] border-[#2e2f30]' : 'bg-[#fafafa] border-[#e3e3e3]'
                  }`}
                >
                  <span className="font-semibold text-current flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-[#4A88F7]" />
                    Android (Chrome / Samsung Internet):
                  </span>
                  <p className="text-[11px] leading-relaxed text-gray-500 dark:text-gray-300">
                    Tap the <strong>three dots (⋮)</strong> at top-right &gt; Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.
                  </p>
                </div>

                {/* iPhone Safari */}
                <div
                  className={`p-3 rounded-2xl border text-xs space-y-1.5 ${
                    theme === 'dark' ? 'bg-[#18191a] border-[#2e2f30]' : 'bg-[#fafafa] border-[#e3e3e3]'
                  }`}
                >
                  <span className="font-semibold text-current flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-[#B865D6]" />
                    iPhone / iPad (Safari):
                  </span>
                  <p className="text-[11px] leading-relaxed text-gray-500 dark:text-gray-300">
                    Tap the <strong>Share button</strong> at bottom of Safari &gt; Scroll down &gt; Tap <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Share App Link */}
          <div className="pt-2 flex items-center gap-2">
            <button
              onClick={copyAppUrl}
              className={`flex-1 py-2 px-3 rounded-xl border text-xs flex items-center justify-center gap-1.5 transition-colors ${
                theme === 'dark'
                  ? 'bg-[#1e1f20] border-[#2e2f30] text-gray-300 hover:bg-[#282a2c]'
                  : 'bg-white border-[#e3e3e3] text-[#444746] hover:bg-gray-50'
              }`}
            >
              {copiedLink ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Link copied!' : 'Share Web Link'}</span>
            </button>
            <a
              href="/download/apk"
              target="_blank"
              rel="noopener noreferrer"
              className={`py-2 px-3 rounded-xl border text-xs flex items-center justify-center gap-1.5 transition-colors ${
                theme === 'dark'
                  ? 'bg-[#1e1f20] border-[#2e2f30] text-gray-300 hover:bg-[#282a2c]'
                  : 'bg-white border-[#e3e3e3] text-[#444746] hover:bg-gray-50'
              }`}
              title="Open direct file download in new tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Direct Link</span>
            </a>
          </div>
        </div>

        {/* Footer Note */}
        <div
          className={`px-5 py-3 border-t text-center text-[10.5px] ${
            theme === 'dark' ? 'border-[#2e2f30] text-gray-500 bg-[#18191a]' : 'border-[#e3e3e3] text-gray-500 bg-[#f8fafd]'
          }`}
        >
          Gemi AI Mobile Edition • Developed by CAS
        </div>
      </div>
    </div>
  );
};
