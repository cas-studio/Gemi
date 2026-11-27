import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { SUBSCRIPTION_PLANS } from '../types/subscriptionData.js';
import type { SubscriptionTierId, SubscriptionPlan, TransactionRecord } from '../types/index.js';
import {
  X,
  Sparkles,
  Zap,
  Check,
  ShieldCheck,
  Crown,
  RefreshCw,
  FileText,
  AlertCircle,
  Brain,
  Search,
  Mic,
  Image as ImageIcon,
} from 'lucide-react';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'plans' | 'invoices' | 'credits';
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'plans',
}) => {
  const { user, subscription, refreshUsage } = useAuth();
  const [activeTab, setActiveTab] = useState<'plans' | 'invoices'>(
    defaultTab === 'invoices' ? 'invoices' : 'plans'
  );
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');

  // Selected tier (default 'pro' - all tiers are 100% free)
  const [selectedTier, setSelectedTier] = useState<SubscriptionTierId>('pro');

  // Operation states
  const [isProcessing, setIsProcessing] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Access Receipts & History
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [isLoadingTx, setIsLoadingTx] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<TransactionRecord | null>(null);

  useEffect(() => {
    setActiveTab(defaultTab === 'invoices' ? 'invoices' : 'plans');
  }, [defaultTab, isOpen]);

  useEffect(() => {
    if (isOpen && activeTab === 'invoices') {
      loadTransactions();
    }
  }, [isOpen, activeTab]);

  const loadTransactions = async () => {
    setIsLoadingTx(true);
    try {
      const data = await api.getTransactions();
      setTransactions(data.transactions || []);
    } catch {
      // Ignore
    } finally {
      setIsLoadingTx(false);
    }
  };

  if (!isOpen) return null;

  const currentTier: SubscriptionTierId = subscription?.tier || 'free';
  const targetPlan: SubscriptionPlan = SUBSCRIPTION_PLANS[selectedTier] || SUBSCRIPTION_PLANS.pro;
  const currentPlanPrice = billingCycle === 'yearly' ? targetPlan.yearlyPrice : targetPlan.monthlyPrice;

  const handleActivateFreePlan = async () => {
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const res = await api.changeSubscriptionTier(selectedTier, billingCycle, '100% Free for All');
      await refreshUsage();
      setSuccessMessage(res.message || `Activated ${targetPlan.name} (100% Free)!`);
      setTimeout(() => {
        setSuccessMessage(null);
        onClose();
      }, 1400);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(`Activation failed: ${msg}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleCancelSubscription = async () => {
    try {
      if (subscription?.cancelAtPeriodEnd) {
        await api.reactivateSubscription();
      } else {
        await api.cancelSubscription();
      }
      await refreshUsage();
    } catch (err: unknown) {
      alert('Subscription update failed: ' + String(err));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Main Container - Claude & ChatGPT style */}
      <div
        className="relative w-full max-w-4xl bg-[#1c1b18] text-[#f4f2ed] rounded-3xl border border-[#383733] shadow-2xl overflow-hidden flex flex-col max-h-[92vh] z-10 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2e2d2a] bg-[#171614]">
          <div className="flex items-center gap-3">
            {/* Claude-style Terracotta sunburst asterisk logo */}
            <div className="w-8 h-8 rounded-xl bg-[#d97757]/15 border border-[#d97757]/30 flex items-center justify-center shadow-md">
              <svg className="w-4 h-4 text-[#d97757]" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="3" r="1.5" />
                <circle cx="12" cy="21" r="1.5" />
                <circle cx="3" cy="12" r="1.5" />
                <circle cx="21" cy="12" r="1.5" />
                <circle cx="5.6" cy="5.6" r="1.5" />
                <circle cx="18.4" cy="18.4" r="1.5" />
                <circle cx="5.6" cy="18.4" r="1.5" />
                <circle cx="18.4" cy="5.6" r="1.5" />
                <circle cx="12" cy="12" r="2.5" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight text-white font-serif">
                  100% Free for All Access
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Completely Free • $0
                </span>
              </div>
              <p className="text-[11px] text-[#a8a69f]">
                Founded by Chandan Shanbhag — All AI models, voice, and tools are completely free for everyone
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#a8a69f] hover:text-white hover:bg-white/5 transition-colors"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs (Plans & Invoices - Credits removed) */}
        <div className="flex items-center px-6 pt-3 border-b border-[#2e2d2a] bg-[#141311] gap-6 text-xs font-semibold overflow-x-auto">
          <button
            onClick={() => setActiveTab('plans')}
            className={`pb-3 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'plans'
                ? 'border-[#d97757] text-[#e0896c] font-bold'
                : 'border-transparent text-[#8c8a83] hover:text-white'
            }`}
          >
            <Crown className="w-4 h-4" />
            <span>Membership Plans</span>
          </button>

          <button
            onClick={() => setActiveTab('invoices')}
            className={`pb-3 border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'invoices'
                ? 'border-[#d97757] text-[#e0896c] font-bold'
                : 'border-transparent text-[#8c8a83] hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Free Access History</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 bg-[#1a1916]">
          {/* TAB 1: MEMBERSHIP PLANS & CHECKOUT */}
          {activeTab === 'plans' && (
            <div className="space-y-6">
              {/* Plan Switcher Bar */}
              <div className="flex items-center justify-between flex-wrap gap-3 p-3 rounded-2xl bg-[#24231f] border border-[#33322d]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#b5b3ab]">Choose Plan:</span>
                  <div className="inline-flex rounded-xl bg-[#141311] p-1 border border-[#33322d] text-xs">
                    <button
                      onClick={() => setSelectedTier('premium')}
                      className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                        selectedTier === 'premium'
                          ? 'bg-[#d97757]/20 text-[#e0896c] border border-[#d97757]/40 shadow-sm'
                          : 'text-[#8c8a83] hover:text-white'
                      }`}
                    >
                      Plus Plan (Free — $0)
                    </button>
                    <button
                      onClick={() => setSelectedTier('pro')}
                      className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                        selectedTier === 'pro'
                          ? 'bg-[#d97757] text-white shadow-md'
                          : 'text-[#8c8a83] hover:text-white'
                      }`}
                    >
                      Pro Plan (Free — $0)
                    </button>
                  </div>
                </div>

                <div className="inline-flex items-center bg-[#141311] p-1 rounded-xl border border-[#33322d] text-xs">
                  <button
                    onClick={() => setBillingCycle('monthly')}
                    className={`py-1 px-3 rounded-lg font-bold transition-all ${
                      billingCycle === 'monthly'
                        ? 'bg-white/10 text-white'
                        : 'text-[#8c8a83] hover:text-white'
                    }`}
                  >
                    Billed Monthly
                  </button>
                  <button
                    onClick={() => setBillingCycle('yearly')}
                    className={`py-1 px-3 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                      billingCycle === 'yearly'
                        ? 'bg-[#d97757]/20 text-[#e0896c] border border-[#d97757]/40'
                        : 'text-[#8c8a83] hover:text-white'
                    }`}
                  >
                    <span>Annual Billing</span>
                    <span className="text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded-full">
                      Save 17%
                    </span>
                  </button>
                </div>
              </div>

              {/* 2-Column Claude & ChatGPT Split Checkout */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN: Plan Details & Capabilities */}
                <div className="md:col-span-6 space-y-5 p-5 rounded-3xl bg-[#21201d] border border-[#33322d]">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-bold text-white font-serif">{targetPlan.name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#d97757]/20 text-[#e0896c] border border-[#d97757]/40">
                        {targetPlan.badge}
                      </span>
                    </div>
                    <p className="text-xs text-[#a8a69f] leading-relaxed">{targetPlan.tagline}</p>
                  </div>

                  <div className="flex items-baseline gap-2 pt-1 border-b border-[#33322d] pb-4">
                    <span className="text-4xl font-extrabold text-white">${currentPlanPrice}</span>
                    <span className="text-sm font-semibold text-[#a8a69f]">
                      USD / {billingCycle === 'yearly' ? 'year' : 'month'}
                    </span>
                  </div>

                  {/* Feature Checklist (Claude style) */}
                  <div className="space-y-3 text-xs">
                    <span className="text-[11px] font-bold text-[#8c8a83] uppercase tracking-wider block">
                      Everything in {targetPlan.name}:
                    </span>

                    {selectedTier === 'pro' && (
                      <div className="flex items-start gap-2.5 text-[#e5e3dc]">
                        <Brain className="w-4 h-4 text-[#d97757] shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-white block">Deep Think & Reasoning Mode</strong>
                          <span className="text-[11px] text-[#a8a69f]">
                            Extended thinking and complex architectural problem solving.
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-2.5 text-[#e5e3dc]">
                      <Zap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-white block">
                          {selectedTier === 'pro' ? '5x Priority Streaming Speed' : '2x Faster Response Speed'}
                        </strong>
                        <span className="text-[11px] text-[#a8a69f]">
                          Bypass peak-hour waitlists with prioritized compute resources.
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 text-[#e5e3dc]">
                      <Search className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-white block">Real-time Web Search Grounding</strong>
                        <span className="text-[11px] text-[#a8a69f]">
                          Live citations with direct source links and verifiable facts.
                        </span>
                      </div>
                    </div>

                    {selectedTier === 'pro' && (
                      <div className="flex items-start gap-2.5 text-[#e5e3dc]">
                        <ImageIcon className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-white block">Imagen 3 Photorealistic Art Studio</strong>
                          <span className="text-[11px] text-[#a8a69f]">
                            Generate high-resolution visual art and image renders in chat.
                          </span>
                        </div>
                      </div>
                    )}

                    {selectedTier === 'pro' && (
                      <div className="flex items-start gap-2.5 text-[#e5e3dc]">
                        <Mic className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-white block">Conversational Voice Mode</strong>
                          <span className="text-[11px] text-[#a8a69f]">
                            Low-latency real-time voice discussions with audio synthesis.
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-2.5 text-[#e5e3dc]">
                      <Check className="w-4 h-4 text-[#d97757] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-white block">No Credit Meter or Token Deductions</strong>
                        <span className="text-[11px] text-[#a8a69f]">
                          Unlimited everyday chat with continuous automatic saving.
                        </span>
                      </div>
                    </div>
                  </div>

                  {currentTier === selectedTier && (
                    <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 font-semibold flex items-center gap-2">
                      <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>This is your current active plan.</span>
                    </div>
                  )}
                </div>

                {/* RIGHT COLUMN: Instant 100% Free Activation */}
                <div className="md:col-span-6 space-y-4 p-5 rounded-3xl bg-[#171614] border border-[#33322d] shadow-xl">
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider block">
                      Completely Free for Everyone
                    </span>
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-white">{targetPlan.name}</span>
                        <span className="text-lg font-extrabold text-emerald-400">$0.00</span>
                      </div>
                      <p className="text-xs text-[#b5b3ab] leading-relaxed">
                        No credit card or payment required. Every feature is unlocked and completely free for all users.
                      </p>
                    </div>
                  </div>

                  {/* Order Breakdown */}
                  <div className="p-3 rounded-2xl bg-[#24231f] border border-[#33322d] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-[#8c8a83]">
                      <span>{targetPlan.name} Access</span>
                      <span className="font-semibold text-emerald-400">FREE</span>
                    </div>
                    <div className="flex items-center justify-between text-[#8c8a83]">
                      <span>All Models, Voice & Media</span>
                      <span className="font-semibold text-emerald-400">Included</span>
                    </div>
                    <div className="border-t border-[#33322d] pt-1.5 flex items-center justify-between font-bold text-white text-sm">
                      <span>Total Due</span>
                      <span className="text-emerald-400">$0.00 (Free Forever)</span>
                    </div>
                  </div>

                  {errorMessage && (
                    <div className="p-2.5 rounded-xl bg-rose-950/80 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}
                  {successMessage && (
                    <div className="p-2.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{successMessage}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleActivateFreePlan}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-500/20 active:scale-98 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isProcessing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Activating Free Access...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Activate {targetPlan.name} Free ($0)</span>
                      </>
                    )}
                  </button>

                  <div className="space-y-1 pt-1 text-[10px] text-[#8c8a83] text-center leading-tight">
                    <p className="flex items-center justify-center gap-1.5 text-emerald-400 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>100% Free for All • Founded by Chandan Shanbhag</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BILLING & INVOICES */}
          {activeTab === 'invoices' && (
            <div className="space-y-5">
              {/* Active Subscription Summary */}
              <div className="p-5 rounded-3xl bg-[#21201d] border border-[#33322d] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8c8a83]">
                    Active Plan
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#d97757]/15 text-[#e0896c] border border-[#d97757]/30">
                    {subscription?.status === 'active' ? 'Active Status' : 'Canceled'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-lg font-bold text-white font-serif">
                      {subscription?.tierName || 'Neo Free'}
                    </h4>
                    <p className="text-xs text-[#a8a69f]">
                      Next billing renewal:{' '}
                      {new Date(subscription?.currentPeriodEnd || Date.now()).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-black text-white">${subscription?.price || 0}</span>
                    <span className="text-xs text-[#a8a69f] block font-medium capitalize">
                      {subscription?.billingCycle || 'monthly'}
                    </span>
                  </div>
                </div>

                {subscription && subscription.tier !== 'free' && (
                  <div className="pt-2 border-t border-[#33322d] flex items-center justify-between text-xs">
                    <span className="text-[#a8a69f]">Auto-Renewal:</span>
                    <button
                      onClick={handleToggleCancelSubscription}
                      className="text-xs font-semibold text-rose-400 hover:text-rose-300 underline"
                    >
                      {subscription.cancelAtPeriodEnd ? 'Reactivate Auto-Renewal' : 'Cancel Subscription at Period End'}
                    </button>
                  </div>
                )}
              </div>

              {/* Transactions List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#8c8a83] block">
                    Payment Receipts & Invoices
                  </span>
                  <button
                    onClick={loadTransactions}
                    className="text-xs text-[#e0896c] hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Refresh</span>
                  </button>
                </div>

                {isLoadingTx ? (
                  <div className="p-8 text-center text-[#8c8a83] flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-[#d97757]" />
                    <span className="text-xs">Loading transaction receipts...</span>
                  </div>
                ) : transactions.length === 0 ? (
                  <div className="p-6 text-center text-[#8c8a83] text-xs rounded-2xl bg-[#21201d] border border-[#33322d]">
                    No transactions found for this account yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {transactions.map((tx) => (
                      <div
                        key={tx.id}
                        onClick={() => setSelectedReceipt(tx)}
                        className="p-3.5 rounded-2xl bg-[#21201d] border border-[#33322d] flex items-center justify-between text-xs hover:border-[#d97757]/50 transition-all cursor-pointer group"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-white group-hover:text-[#e0896c] transition-colors">
                              {tx.itemTitle}
                            </p>
                            <span className="px-1.5 py-0.2 rounded-md bg-emerald-500/15 text-[9px] font-bold text-emerald-300">
                              Free Access
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-[#8c8a83]">
                            <span>{new Date(tx.timestamp).toLocaleDateString()}</span>
                            <span>•</span>
                            <span className="font-mono text-[#e0896c]">{tx.receiptNumber}</span>
                            <span>•</span>
                            <span>{tx.paymentMethod}</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="font-black text-white text-sm block">
                            ${tx.amount.toFixed(2)}
                          </span>
                          <span className="text-[10px] text-emerald-400 font-semibold uppercase tracking-wider">
                            {tx.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Selected Receipt Modal */}
        {selectedReceipt && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
            <div className="w-full max-w-md bg-[#24231f] text-white rounded-3xl border border-[#383733] p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#33322d] pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#d97757]" />
                  <h3 className="font-bold text-sm">Receipt #{selectedReceipt.receiptNumber}</h3>
                </div>
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="p-1 rounded-full text-[#8c8a83] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#171614] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#8c8a83]">Item:</span>
                  <span className="font-bold text-white text-right">{selectedReceipt.itemTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8c8a83]">Date:</span>
                  <span className="font-mono">{new Date(selectedReceipt.timestamp).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8c8a83]">Payment Method:</span>
                  <span className="font-semibold text-[#e0896c]">{selectedReceipt.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8c8a83]">Status:</span>
                  <span className="text-emerald-400 font-bold uppercase">{selectedReceipt.status}</span>
                </div>
                <div className="border-t border-[#33322d] pt-2 flex justify-between font-bold text-sm">
                  <span>Total Paid:</span>
                  <span className="text-[#e0896c]">${selectedReceipt.amount.toFixed(2)} USD</span>
                </div>
              </div>

              <button
                onClick={() => setSelectedReceipt(null)}
                className="w-full py-2.5 rounded-xl bg-[#d97757] hover:bg-[#c66042] text-white font-bold text-xs"
              >
                Close Receipt
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
