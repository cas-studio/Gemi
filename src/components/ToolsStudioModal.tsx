import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Youtube,
  Search,
  Code2,
  FileCode,
  Languages,
  Calculator,
  BarChart3,
  Video,
  Image as ImageIcon,
  BookOpen,
  ArrowRight,
  Copy,
  Check,
  Play,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { api } from '../services/api.js';

interface ToolsStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendToChat: (promptText: string) => void;
  onPreviewHtml?: (htmlCode: string, title?: string) => void;
  defaultCategory?: string;
}

export const ToolsStudioModal: React.FC<ToolsStudioModalProps> = ({
  isOpen,
  onClose,
  onSendToChat,
  onPreviewHtml,
  defaultCategory = 'youtube_titles',
}) => {
  const [selectedTool, setSelectedTool] = useState<string>(defaultCategory);
  const [inputText, setInputText] = useState('');
  const [inputSecondary, setInputSecondary] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('Spanish');
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultText, setResultText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    if (!resultText) return;
    navigator.clipboard.writeText(resultText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRunTool = async () => {
    if (!inputText.trim()) return;
    setIsGenerating(true);
    setResultText(null);

    let generatedPrompt = '';

    if (selectedTool === 'youtube_titles') {
      generatedPrompt = `You are a world-class YouTube strategist. Generate 8 high-CTR, viral YouTube video titles for the topic: "${inputText}". Category/Niche: "${inputSecondary || 'General'}". Include click-worthy hooks, curiosity gaps, and emotional triggers. Format as a clean numbered list with explanation of why each title works.`;
    } else if (selectedTool === 'youtube_desc') {
      generatedPrompt = `Write a high-converting, SEO-optimized YouTube video description for a video titled/about: "${inputText}". Keywords to include: "${inputSecondary}". Include: 1) Catchy 2-sentence hook above the fold, 2) Comprehensive video overview, 3) Timestamps placeholder, 4) Relevant social links/disclaimers, 5) 15 high-ranking hashtags.`;
    } else if (selectedTool === 'seo_tags') {
      generatedPrompt = `Generate a master SEO keyword and tag bundle for: "${inputText}". Target audience/location: "${inputSecondary || 'Global'}". Output: 1) Primary target keywords (high volume), 2) Secondary long-tail keywords, 3) 30 comma-separated YouTube/Meta tags ready to copy-paste, 4) 5 meta title and description variations under 160 characters.`;
    } else if (selectedTool === 'story_script') {
      generatedPrompt = `Write an engaging narrative script or creative story based on this premise: "${inputText}". Tone/Genre: "${inputSecondary || 'Cinematic Drama'}". Structure with vivid sensory details, compelling dialogue, rising tension, climax, and emotional resonance.`;
    } else if (selectedTool === 'website_gen') {
      generatedPrompt = `Write a complete, single-file interactive website in HTML with Tailwind CSS and JavaScript for: "${inputText}". Features needed: "${inputSecondary || 'Responsive navbar, hero section, interactive components, dark mode, smooth buttons'}". Return strictly valid, modern, executable HTML inside a \`\`\`html code block so it can be previewed immediately.`;
    } else if (selectedTool === 'math_solver') {
      generatedPrompt = `Solve this mathematical problem step-by-step with clear logic, formulas, and verified calculations:\n"${inputText}"\nShow: 1) Problem breakdown, 2) Step-by-step derivation, 3) Final exact and decimal answer highlighted clearly.`;
    } else if (selectedTool === 'data_analysis') {
      generatedPrompt = `You are an expert Data Analyst. Analyze the following data/table/CSV and produce executive insights, summary statistics, anomalies, and recommended business actions:\n"${inputText}"\nKey questions to answer: "${inputSecondary || 'Trends, anomalies, and actionable takeaways'}".`;
    } else if (selectedTool === 'translator') {
      generatedPrompt = `Translate the following text into ${targetLanguage} with native fluency, cultural nuance, and idiomatic accuracy:\n\n"${inputText}"\n\nAlso provide phonetic pronunciation and grammatical notes if applicable.`;
    } else if (selectedTool === 'code_debugger') {
      generatedPrompt = `You are a Principal Software Engineer. Debug, refactor, and optimize this code:\n\`\`\`\n${inputText}\n\`\`\`\nIssues reported/Goal: "${inputSecondary || 'Fix bugs, improve time complexity, add types'}".\nOutput: 1) Root cause analysis of bugs, 2) Clean, refactored production code, 3) Unit test suggestions.`;
    }

    try {
      // Stream response or call chat
      const res = await api.sendMessage('temp', {
        content: generatedPrompt,
        model: 'gemini-3.1-flash-lite',
        fastMode: true,
      });
      setResultText(res.message.content);
    } catch {
      // Fallback: send directly into active conversation
      onSendToChat(generatedPrompt);
      onClose();
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenInChat = () => {
    if (resultText) {
      onSendToChat(resultText);
    } else if (inputText) {
      onSendToChat(inputText);
    }
    onClose();
  };

  const toolsList = [
    {
      id: 'youtube_titles',
      name: 'YouTube Title Generator',
      category: 'Marketing',
      icon: <Youtube className="w-4 h-4 text-red-500" />,
      inputPlaceholder: 'e.g. How I Built a SaaS in 7 Days with Zero Funding',
      secondaryPlaceholder: 'e.g. Tech, Business, Solo Entrepreneur',
    },
    {
      id: 'youtube_desc',
      name: 'YouTube Description Generator',
      category: 'Marketing',
      icon: <Youtube className="w-4 h-4 text-orange-500" />,
      inputPlaceholder: 'Video topic or script summary',
      secondaryPlaceholder: 'Target SEO keywords (comma-separated)',
    },
    {
      id: 'seo_tags',
      name: 'SEO & Tag Generator',
      category: 'SEO',
      icon: <Search className="w-4 h-4 text-blue-400" />,
      inputPlaceholder: 'Article, product, or video topic',
      secondaryPlaceholder: 'Target audience, niche, or location',
    },
    {
      id: 'website_gen',
      name: 'Website Builder Generator',
      category: 'Coding',
      icon: <FileCode className="w-4 h-4 text-emerald-400" />,
      inputPlaceholder: 'e.g. Minimalist portfolio website for an architectural photographer',
      secondaryPlaceholder: 'e.g. Image gallery, lightbox, contact form, dark mode',
    },
    {
      id: 'code_debugger',
      name: 'Code Debugger & Refactor',
      category: 'Coding',
      icon: <Code2 className="w-4 h-4 text-cyan-400" />,
      inputPlaceholder: 'Paste buggy or messy code here...',
      secondaryPlaceholder: 'Error message or optimization target',
    },
    {
      id: 'story_script',
      name: 'Story & Script Generator',
      category: 'Creative',
      icon: <BookOpen className="w-4 h-4 text-purple-400" />,
      inputPlaceholder: 'Core premise or character journey...',
      secondaryPlaceholder: 'Genre/Tone (Sci-Fi, Noir, Comedy, Drama)',
    },
    {
      id: 'math_solver',
      name: 'Math Problem Solver',
      category: 'Math',
      icon: <Calculator className="w-4 h-4 text-amber-400" />,
      inputPlaceholder: 'Enter equation, calculus, or word problem...',
      secondaryPlaceholder: 'Specific constraint or variable to solve for',
    },
    {
      id: 'data_analysis',
      name: 'Excel & CSV Data Analyzer',
      category: 'Data',
      icon: <BarChart3 className="w-4 h-4 text-teal-400" />,
      inputPlaceholder: 'Paste CSV rows, tabular data, or financial numbers...',
      secondaryPlaceholder: 'Specific metric or hypothesis to evaluate',
    },
    {
      id: 'translator',
      name: 'Multilingual Translator',
      category: 'Language',
      icon: <Languages className="w-4 h-4 text-indigo-400" />,
      inputPlaceholder: 'Paste text to translate...',
      secondaryPlaceholder: '',
    },
  ];

  const activeToolObj = toolsList.find((t) => t.id === selectedTool) || toolsList[0];

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div
        className="relative w-full max-w-4xl bg-[#17181c] text-white rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#121316]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#d97757]/20 border border-[#d97757]/40 flex items-center justify-center text-[#d97757]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">AI Tools & Studio</h2>
              <p className="text-[11px] text-slate-400">
                Point-and-click generators for coding, YouTube, SEO, translation, and data
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content: Sidebar of Tools + Tool Workspace */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Tools List Nav */}
          <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-white/10 bg-[#131418] p-3 overflow-y-auto space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 block mb-1">
              Select Tool
            </span>
            {toolsList.map((tool) => (
              <button
                key={tool.id}
                onClick={() => {
                  setSelectedTool(tool.id);
                  setResultText(null);
                }}
                className={`w-full p-2.5 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 transition-all ${
                  selectedTool === tool.id
                    ? 'bg-[#d97757]/15 text-[#e0896c] border border-[#d97757]/30 shadow-sm'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                {tool.icon}
                <span className="truncate">{tool.name}</span>
              </button>
            ))}
          </div>

          {/* Tool Execution Panel */}
          <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-[#191a20]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {activeToolObj.icon}
                <h3 className="text-base font-bold text-white">{activeToolObj.name}</h3>
              </div>
              <span className="text-[10px] uppercase font-bold text-[#d97757] bg-[#d97757]/15 px-2 py-0.5 rounded-full border border-[#d97757]/30">
                {activeToolObj.category}
              </span>
            </div>

            {/* Input Form */}
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Primary Input / Topic / Code:
                </label>
                <textarea
                  rows={4}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={activeToolObj.inputPlaceholder}
                  className="w-full p-3 rounded-2xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#d97757] transition-colors resize-none"
                />
              </div>

              {selectedTool === 'translator' ? (
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Target Language:
                  </label>
                  <select
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-[#22242c] border border-white/10 text-xs text-white focus:outline-none focus:border-[#d97757]"
                  >
                    {[
                      'Spanish',
                      'French',
                      'German',
                      'Hindi',
                      'Japanese',
                      'Chinese (Mandarin)',
                      'Arabic',
                      'Portuguese',
                      'Russian',
                      'Italian',
                      'Korean',
                      'Dutch',
                      'Bengali',
                      'Turkish',
                    ].map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Optional Details, Tone, or Keywords:
                  </label>
                  <input
                    type="text"
                    value={inputSecondary}
                    onChange={(e) => setInputSecondary(e.target.value)}
                    placeholder={activeToolObj.secondaryPlaceholder}
                    className="w-full p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#d97757] transition-colors"
                  />
                </div>
              )}

              {/* Generate Button */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleRunTool}
                  disabled={isGenerating || !inputText.trim()}
                  className="py-2.5 px-5 rounded-xl bg-[#d97757] hover:bg-[#c66042] text-white font-bold text-xs shadow-md shadow-[#d97757]/20 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {isGenerating ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                      <span>Generating with neo bot...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-3.5 h-3.5 fill-current" />
                      <span>Generate Now</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Generated Output Preview */}
            {resultText && (
              <div className="mt-4 p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    Generated Result
                  </span>
                  <div className="flex items-center gap-2">
                    {selectedTool === 'website_gen' && onPreviewHtml && (
                      <button
                        onClick={() => onPreviewHtml(resultText, 'Website Sandbox Preview')}
                        className="py-1 px-2.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-500/30 transition-all"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Live Sandbox Preview</span>
                      </button>
                    )}
                    <button
                      onClick={handleCopy}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs flex items-center gap-1 transition-all"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      onClick={handleOpenInChat}
                      className="py-1 px-3 rounded-lg bg-[#d97757]/20 text-[#e0896c] border border-[#d97757]/40 text-xs font-bold flex items-center gap-1 hover:bg-[#d97757]/30 transition-all"
                    >
                      <span>Open in Chat</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto text-xs text-slate-200 whitespace-pre-wrap leading-relaxed font-mono selection:bg-[#d97757]/30">
                  {resultText}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
