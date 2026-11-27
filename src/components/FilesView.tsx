import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import type { UserDocument } from '../types/index.js';
import {
  FileCode2,
  Upload,
  FileText,
  Trash2,
  Sparkles,
  Search,
  CheckCircle2,
  RefreshCw,
  HelpCircle,
  Send,
  Lock,
} from 'lucide-react';

export const FilesView: React.FC = () => {
  const { user, openLoginModal } = useAuth();
  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<UserDocument | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [question, setQuestion] = useState('');
  const [qaHistory, setQaHistory] = useState<{ q: string; a: string }[]>([]);
  const [isAnswering, setIsAnswering] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadDocuments = async () => {
    if (!user) return;
    try {
      const data = await api.getFiles();
      setDocuments(data);
      if (data.length > 0 && !selectedDoc) {
        setSelectedDoc(data[0]);
      }
    } catch (err) {
      console.error('Failed to load documents:', err);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [user]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user) {
      openLoginModal();
      return;
    }

    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const textSnippet = (reader.result as string).slice(0, 10000);
        const newDoc = await api.uploadFile({
          name: file.name,
          size: file.size,
          type: file.type || 'text/plain',
          contentSnippet: textSnippet,
        });

        setDocuments((prev) => [newDoc, ...prev]);
        setSelectedDoc(newDoc);
        setQaHistory([]);
      } catch (err: unknown) {
        console.error('Upload error:', err);
        alert('File upload and analysis failed. Please try again.');
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsText(file);
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !selectedDoc) return;

    const userQ = question.trim();
    setQuestion('');
    setIsAnswering(true);

    try {
      // Create chat interaction for document Q&A
      const chat = await api.createChat(`Doc Q&A: ${selectedDoc.name}`);
      if (chat && chat.id) {
        const res = await api.sendMessage(chat.id, {
          content: `Regarding the document "${selectedDoc.name}" with summary: ${selectedDoc.summary || ''}, answer this question:\n${userQ}`,
        });

        setQaHistory((prev) => [...prev, { q: userQ, a: res.message.content }]);
      }
    } catch (err: unknown) {
      console.error('Doc Q&A error:', err);
      setQaHistory((prev) => [
        ...prev,
        { q: userQ, a: 'Error processing question against document contents.' },
      ]);
    } finally {
      setIsAnswering(false);
    }
  };

  const handleDelete = async (docId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteFile(docId);
      setDocuments((prev) => (prev || []).filter((d) => Boolean(d && d.id !== docId)));
      if (selectedDoc?.id === docId) {
        setSelectedDoc(documents.length > 1 ? documents[1] : null);
      }
    } catch (err) {
      console.error('Failed to delete file:', err);
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            Private Storage
          </span>
          <span className="text-xs text-slate-400 flex items-center gap-1">
            <Lock className="w-3 h-3 text-emerald-400" />
            Row-Level Access Controlled
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <FileCode2 className="w-6 h-6 text-emerald-400" />
          File & Document AI
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Upload documents (PDF, DOCX, TXT, JSON) for instant executive extraction, summaries, and deep Q&A.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Files List (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
            accept=".txt,.md,.json,.csv,.doc,.pdf"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 text-white font-bold text-xs shadow-lg shadow-emerald-500/20 active:scale-95 transition-all disabled:opacity-50"
          >
            {isUploading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Analyzing & Vectorizing...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Upload New Document</span>
              </>
            )}
          </button>

          <div className="p-4 glass-panel rounded-2xl border border-white/10 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Your Private Files ({documents.length})
            </h3>

            {documents.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No documents uploaded yet. Upload a file above to begin.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
                {(documents || []).filter(Boolean).map((doc, dIdx) => {
                  const isSelected = Boolean(doc && selectedDoc?.id === doc.id);
                  const docKey = doc?.id || `doc_${dIdx}`;
                  return (
                    <div
                      key={docKey}
                      onClick={() => {
                        setSelectedDoc(doc);
                        setQaHistory([]);
                      }}
                      className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer text-xs transition-all ${
                        isSelected
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'text-slate-300 hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden mr-2">
                        <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="truncate font-semibold">{doc?.name || 'Untitled Document'}</span>
                      </div>

                      <button
                        onClick={(e) => doc?.id && handleDelete(doc.id, e)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-400 transition-opacity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Analysis & Q&A (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {selectedDoc ? (
            <div className="glass-panel p-6 rounded-2xl border border-white/10 space-y-6">
              {/* Document Overview */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-white/5 gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-emerald-400" />
                    {selectedDoc.name}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Uploaded on {new Date(selectedDoc.createdAt).toLocaleDateString()} • {(selectedDoc.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>

              {/* AI Summary Card */}
              <div className="p-4 rounded-xl bg-slate-900/80 border border-white/5 space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Executive AI Summary
                </span>
                <p className="text-xs text-slate-200 leading-relaxed font-normal">
                  {selectedDoc.summary || 'Summary generated during initial document ingestion.'}
                </p>
              </div>

              {/* Key Insights Extraction */}
              {selectedDoc.keyInsights && (
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Extracted Structural Insights:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedDoc.keyInsights.map((ins, i) => (
                      <div key={i} className="p-2.5 rounded-lg bg-white/5 border border-white/5 text-xs text-slate-300 flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{ins}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Q&A Chat Section */}
              <div className="pt-4 border-t border-white/5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-cyan-400" />
                  Ask Questions About this Document
                </h3>

                {qaHistory.length > 0 && (
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                    {qaHistory.map((item, i) => (
                      <div key={i} className="space-y-1 text-xs">
                        <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-200 border border-cyan-500/20 font-medium">
                          Q: {item.q}
                        </div>
                        <div className="p-3 rounded-xl bg-white/5 text-slate-200 leading-relaxed">
                          {item.a}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAskQuestion} className="flex gap-2">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={`Ask questions about "${selectedDoc.name}"...`}
                    className="flex-1 bg-slate-900 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    disabled={isAnswering || !question.trim()}
                    className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-xs shadow-md shadow-emerald-500/20 active:scale-95 disabled:opacity-40 transition-all"
                  >
                    {isAnswering ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="glass-panel p-12 rounded-2xl border border-white/10 text-center flex flex-col items-center justify-center min-h-[400px]">
              <FileText className="w-12 h-12 text-slate-600 mb-3" />
              <p className="text-sm font-semibold text-slate-300">Select or upload a document</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                CAS AI will parse tables, structure, and text for grounded multi-turn Q&A.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
