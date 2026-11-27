import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../services/api.js';
import { SUBSCRIPTION_PLANS, CREDIT_PACKS } from '../types/subscriptionData.js';
import type { SubscriptionTierId, SubscriptionPlan, CreditPack, TransactionRecord } from '../types/index.js';
import {
  Crown,
  Coins,
  HardDrive,
  Check,
  Zap,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  FileText,
  AlertCircle,
} from 'lucide-react';

export const SubscriptionPlansView: React.FC = () => {
  const { userUsage, subscription, refreshUsage } = useAuth();
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [subTab, setSubTab] = useState<'tiers' | 'packs' | 'billing'>('tiers');

  // Activation modal within the view
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [selectedPack, setSelectedPack] = useState<CreditPack | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Free Access History
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [isLoadingTx, setIsLoadingTx] = useState(false);

  useEffect(() => {
    refreshUsage();
    if (subTab === 'billing') {
      loadTransactions();
    }
  }, [subTab]);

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

  const currentTier: SubscriptionTierId = subscription?.tier || 'free';
  const storage = userUsage?.storage;
  const credits = userUsage?.credits;

  const handleConfirmPlanChange = async () => {
    if (!selectedPlan) return;
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const res = await api.changeSubscriptionTier(selectedPlan.id, billingCycle, '100% Free for All');
      await refreshUsage();
      setSuccessMessage(res.message || `Successfully activated ${selectedPlan.name} (Free)!`);
      setTimeout(() => {
        setSelectedPlan(null);
        setSuccessMessage(null);
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(`Activation failed: ${msg}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmPackPurchase = async () => {
    if (!selectedPack) return;
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const res = await api.buyCreditPack(selectedPack.id, '100% Free for All');
      await refreshUsage();
      setSuccessMessage(res.message || `Successfully claimed +${selectedPack.credits.toLocaleString()} free credits!`);
      setTimeout(() => {
        setSelectedPack(null);
        setSuccessMessage(null);
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(`Claim failed: ${msg}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* Top Live Account Meter Card */}
      <div className="p-4 rounded-2xl glass-panel border border-white/10 bg-gradient-to-r from-slate-900/90 via-[#0e141f] to-slate-900/90 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
                <Crown className="w-3 h-3" />
                {subscription?.tierName || 'Free Starter'}
              </span>
              <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Verified Quota
              </span>
            </div>
            <h2 className="text-xl font-black text-white">CAS Studio Free Unlimited Access</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Founded by Chandan Shanbhag • 100% Free for All — no charges, full AI & storage access.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setSelectedPack(null);
                setSelectedPlan(null);
                setSubTab('packs');
              }}
              className="py-2 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 active:scale-95 transition-all"
            >
              <Coins className="w-3.5 h-3.5 fill-slate-950" />
              <span>Free Credits</span>
            </button>
            <button
              onClick={() => {
                setSelectedPack(null);
                setSelectedPlan(null);
                setSubTab('tiers');
              }}
              className="py-2 px-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-cyan-500/20 active:scale-95 transition-all"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Switch Plan (Free)</span>
            </button>
          </div>
        </div>

        {/* Live Gauges Row */}
        <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-white/5 text-xs">
          {/* Credit Gauge */}
          <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium flex items-center gap-1">
                <Coins className="w-3 h-3 text-cyan-400" />
                Remaining Credits
              </span>
              <span className="text-white font-black text-sm">
                {(credits?.remaining ?? 1000).toLocaleString()}
              </span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-cyan-400 to-indigo-500 h-1.5 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.round(((credits?.remaining ?? 1000) / (credits?.totalMax ?? 1000)) * 100))}%`,
                }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-500 pt-0.5">
              <span>Quota: {(credits?.totalMax ?? 1000).toLocaleString()}</span>
              <span>Reset: {new Date(credits?.resetDate || Date.now()).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </div>
          </div>

          {/* Storage Gauge */}
          <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium flex items-center gap-1">
                <HardDrive className="w-3 h-3 text-purple-400" />
                Studio Storage
              </span>
              <span className="text-white font-black text-sm">
                {storage?.formattedUsed || '0 Bytes'}
              </span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-purple-400 to-pink-500 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${Math.max(2, storage?.percentUsed || 1)}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-500 pt-0.5">
              <span>Used: {storage?.percentUsed || 0}%</span>
              <span>Max: {storage?.formattedMax || '500 MB'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Tabs: Tiers vs Credit Packs vs Invoices */}
      <div className="flex rounded-2xl bg-slate-900/90 p-1 border border-white/10 text-xs">
        <button
          onClick={() => {
            setSubTab('tiers');
            setSelectedPlan(null);
            setSelectedPack(null);
          }}
          className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors ${
            subTab === 'tiers'
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Crown className="w-3.5 h-3.5" />
          <span>Tiers & Plans</span>
        </button>

        <button
          onClick={() => {
            setSubTab('packs');
            setSelectedPlan(null);
            setSelectedPack(null);
          }}
          className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors ${
            subTab === 'packs'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Coins className="w-3.5 h-3.5 text-amber-400" />
          <span>Credit Packs</span>
        </button>

        <button
          onClick={() => {
            setSubTab('billing');
            setSelectedPlan(null);
            setSelectedPack(null);
          }}
          className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors ${
            subTab === 'billing'
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Billing & History</span>
        </button>
      </div>

      {/* SUB-TAB 1: TIERS */}
      {subTab === 'tiers' && !selectedPlan && (
        <div className="space-y-4">
          {/* Monthly / Annual toggle */}
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center bg-slate-900/90 p-1 rounded-2xl border border-white/10 text-xs">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`py-1.5 px-4 rounded-xl font-bold transition-all ${
                  billingCycle === 'monthly'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingCycle('yearly')}
                className={`py-1.5 px-4 rounded-xl font-bold flex items-center gap-1.5 transition-all ${
                  billingCycle === 'yearly'
                    ? 'bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span>Annual</span>
                <span className="text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded-full border border-emerald-500/30">
                  Save ~17%
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(['free', 'premium', 'pro'] as SubscriptionTierId[]).map((tierKey) => {
              const plan = SUBSCRIPTION_PLANS[tierKey];
              const isCurrent = currentTier === tierKey;
              const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
              const periodText = billingCycle === 'yearly' ? '/yr' : '/mo';

              return (
                <div
                  key={tierKey}
                  className={`relative rounded-2xl p-4 flex flex-col justify-between transition-all ${
                    plan.isPopular
                      ? 'bg-gradient-to-b from-[#111927] to-[#0c121d] border-2 border-cyan-500/50 shadow-xl shadow-cyan-500/10'
                      : 'bg-[#0d111a] border border-white/10 hover:border-white/20'
                  }`}
                >
                  {plan.badge && (
                    <div className="absolute -top-3 right-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-md">
                        {plan.badge}
                      </span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <h3 className="text-base font-extrabold text-white">{plan.name}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug min-h-[30px]">
                        {plan.tagline}
                      </p>
                    </div>

                    <div className="pt-1">
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-black text-white">${price}</span>
                        <span className="text-xs text-slate-400 font-medium">{periodText}</span>
                      </div>
                    </div>

                    {/* Highlights */}
                    <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Monthly Credits:</span>
                        <span className="font-bold text-white">{plan.monthlyCredits.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Studio Storage:</span>
                        <span className="font-bold text-white">{plan.formattedStorage}</span>
                      </div>
                    </div>

                    {/* Limits summary */}
                    <div className="text-[10px] space-y-1 text-slate-300 py-1">
                      <div className="flex justify-between py-0.5 border-b border-white/5">
                        <span className="text-slate-400">Chats:</span>
                        <span className="font-semibold text-slate-200">{plan.generationLimits.chats}</span>
                      </div>
                      <div className="flex justify-between py-0.5 border-b border-white/5">
                        <span className="text-slate-400">Images:</span>
                        <span className="font-semibold text-slate-200">{plan.generationLimits.images}</span>
                      </div>
                      <div className="flex justify-between py-0.5 border-b border-white/5">
                        <span className="text-slate-400">Video:</span>
                        <span className="font-semibold text-slate-200">{plan.generationLimits.video}</span>
                      </div>
                      <div className="flex justify-between py-0.5">
                        <span className="text-slate-400">Music & Voice:</span>
                        <span className="font-semibold text-slate-200">{plan.generationLimits.voiceMinutes}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-2 border-t border-white/5">
                    {isCurrent ? (
                      <div className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-400 font-bold text-xs text-center border border-white/10">
                        Current Active Plan
                      </div>
                    ) : (
                      <button
                        onClick={() => setSelectedPlan(plan)}
                        className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 active:scale-95 ${
                          plan.isPopular
                            ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 text-white shadow-lg shadow-cyan-500/20'
                            : 'bg-white/10 hover:bg-white/15 text-white'
                        }`}
                      >
                        <span>{tierKey === 'free' ? 'Switch to Starter' : `Activate ${plan.name} (Free)`}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 1 FREE ACTIVATION */}
      {subTab === 'tiers' && selectedPlan && (
        <div className="p-4 rounded-2xl bg-[#0e141f] border border-cyan-500/30 space-y-4 animate-in fade-in">
          <button
            onClick={() => setSelectedPlan(null)}
            className="text-xs text-cyan-400 hover:underline flex items-center gap-1"
          >
            ← Back to all plans
          </button>

          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-white">{selectedPlan.name}</h3>
              <p className="text-xs text-slate-400">
                Founded by Chandan Shanbhag • Completely Free for All
              </p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-emerald-400">$0</span>
              <span className="text-xs text-emerald-300 block font-semibold">FREE FOREVER</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>No payment or credit card needed. All features are unlocked free for everyone.</span>
          </div>

          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/40 text-xs font-semibold text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            onClick={handleConfirmPlanChange}
            disabled={isProcessing}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 via-cyan-600 to-indigo-600 text-white font-extrabold text-xs shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isProcessing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-white" />
            )}
            <span>Activate {selectedPlan.name} Free ($0)</span>
          </button>
        </div>
      )}

      {/* SUB-TAB 2: FREE CREDIT REFILL PACKS */}
      {subTab === 'packs' && !selectedPack && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-xs">
            <div>
              <span className="font-extrabold text-emerald-300 uppercase tracking-wider block text-[10px]">
                100% Free Compute Refills • Founded by Chandan Shanbhag
              </span>
              <p className="text-slate-300 text-[11px] mt-0.5">
                Refill credits anytime for $0. Completely free for everyone, no payment required.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CREDIT_PACKS.map((pack) => (
              <div
                key={pack.id}
                className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${
                  pack.popular
                    ? 'bg-gradient-to-b from-[#131924] to-[#0c121d] border-emerald-500/50 shadow-lg shadow-emerald-500/5'
                    : 'bg-[#0d111a] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-white">{pack.name}</span>
                    {pack.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        {pack.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-amber-400">
                      +{pack.credits.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">credits</span>
                  </div>

                  <p className="text-[11px] text-slate-400 leading-snug">{pack.description}</p>
                </div>

                <div className="pt-3 mt-3 border-t border-white/5 flex items-center justify-between">
                  <span className="text-base font-bold text-emerald-400">$0 (Free)</span>
                  <button
                    onClick={() => setSelectedPack(pack)}
                    className="py-1.5 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-md shadow-emerald-500/20 active:scale-95 transition-all"
                  >
                    Claim Free
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 2 FREE REFILL CONFIRMATION */}
      {subTab === 'packs' && selectedPack && (
        <div className="p-4 rounded-2xl bg-[#0e141f] border border-emerald-500/30 space-y-4 animate-in fade-in">
          <button
            onClick={() => setSelectedPack(null)}
            className="text-xs text-emerald-400 hover:underline flex items-center gap-1"
          >
            ← Back to free credit refills
          </button>

          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-white">{selectedPack.name}</h3>
              <p className="text-xs text-amber-300 font-bold">
                +{selectedPack.credits.toLocaleString()} AI Credits
              </p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-emerald-400">$0</span>
              <span className="text-xs text-emerald-300 block font-semibold">100% Free for All</span>
            </div>
          </div>

          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/40 text-xs font-semibold text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            onClick={handleConfirmPackPurchase}
            disabled={isProcessing}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold text-xs shadow-xl active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isProcessing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Zap className="w-4 h-4 fill-slate-950" />
            )}
            <span>Claim +{selectedPack.credits.toLocaleString()} Free Credits ($0)</span>
          </button>
        </div>
      )}

      {/* SUB-TAB 3: BILLING & INVOICES */}
      {subTab === 'billing' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Current Membership Details
            </span>
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-base font-extrabold text-white">
                  {subscription?.tierName || 'Free Starter'}
                </h4>
                <p className="text-xs text-slate-400">
                  Billing: {subscription?.billingCycle || 'monthly'} • Renewal: {new Date(subscription?.currentPeriodEnd || Date.now()).toLocaleDateString()}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                ${subscription?.price || 0}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
              Recent Invoices & Purchase Receipts
            </span>

            {isLoadingTx ? (
              <div className="p-6 text-center text-slate-500 flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />
                <span className="text-xs">Loading transaction receipts...</span>
              </div>
            ) : transactions.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-xs rounded-xl bg-white/5">
                No transactions recorded yet.
              </div>
            ) : (
              <div className="space-y-2">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">{tx.itemTitle}</p>
                      <span className="text-[10px] text-slate-400">
                        {new Date(tx.timestamp).toLocaleDateString()} • {tx.receiptNumber}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-white block">${tx.amount.toFixed(2)}</span>
                      <span className="text-[10px] text-emerald-400 font-semibold">{tx.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
