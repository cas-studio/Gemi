import React, { useState } from 'react';
import { X, Play, Maximize2, Minimize2, Copy, Check, ExternalLink, RefreshCw } from 'lucide-react';

interface LiveHtmlPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  htmlCode: string;
  title?: string;
}

export const LiveHtmlPreviewModal: React.FC<LiveHtmlPreviewModalProps> = ({
  isOpen,
  onClose,
  htmlCode,
  title = 'Live Website & Code Preview',
}) => {
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(htmlCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Ensure HTML has basic structure if snippet is partial
  const processedCode = htmlCode.includes('<html')
    ? htmlCode
    : `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; }
  </style>
</head>
<body class="bg-slate-50 text-slate-900 p-4 min-h-screen">
  ${htmlCode}
</body>
</html>`;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div
        className={`w-full bg-[#18191e] border border-white/10 rounded-3xl shadow-2xl overflow-hidden flex flex-col transition-all ${
          isFullscreen ? 'h-full max-w-full' : 'max-w-5xl h-[88vh]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#121316]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
              <Play className="w-3.5 h-3.5 fill-current" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">{title}</h3>
              <p className="text-[11px] text-slate-400">Interactive live sandbox execution</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setRefreshKey((k) => k + 1)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              title="Reload preview"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              onClick={handleCopy}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-1 text-xs"
              title="Copy code"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setIsFullscreen((prev) => !prev)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors ml-1"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Sandbox Iframe */}
        <div className="flex-1 w-full bg-white relative">
          <iframe
            key={refreshKey}
            srcDoc={processedCode}
            sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
            title="Code Preview"
            className="w-full h-full border-none"
          />
        </div>
      </div>
    </div>
  );
};
