import React, { useState } from 'react';
import { X, Check, ShieldCheck, Lock, AlertCircle, ChevronDown } from 'lucide-react';

interface GooglePaySheetProps {
  isOpen: boolean;
  onClose: () => void;
  price: number;
  itemName: string;
  userEmail?: string;
  onSuccess: (result: {
    paymentMethod: string;
    token: string;
    cardLast4: string;
    cardNetwork: string;
  }) => void;
}

export const GooglePaySheet: React.FC<GooglePaySheetProps> = ({
  isOpen,
  onClose,
  price,
  itemName,
  userEmail = 'user@gmail.com',
  onSuccess,
}) => {
  const [selectedCard, setSelectedCard] = useState<'visa_4242' | 'mc_8812' | 'gpay_balance'>('visa_4242');
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen) return null;

  const handlePay = () => {
    setIsAuthorizing(true);
    setTimeout(() => {
      setIsAuthorizing(false);
      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        const cardDetails =
          selectedCard === 'visa_4242'
            ? { cardLast4: '4242', cardNetwork: 'Visa' }
            : selectedCard === 'mc_8812'
            ? { cardLast4: '8812', cardNetwork: 'Mastercard' }
            : { cardLast4: '0000', cardNetwork: 'Google Pay Balance' };

        onSuccess({
          paymentMethod: `Google Pay (${cardDetails.cardNetwork} •••• ${cardDetails.cardLast4})`,
          token: 'gpay_auth_' + crypto.randomUUID(),
          cardLast4: cardDetails.cardLast4,
          cardNetwork: cardDetails.cardNetwork,
        });
      }, 1200);
    }, 1400);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div
        className="w-full sm:max-w-md bg-[#1f1f1f] text-white rounded-t-3xl sm:rounded-3xl border border-white/10 shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Google Pay Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#181818]">
          <div className="flex items-center gap-2">
            {/* Official Google G icon */}
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.87c2.26-2.09 3.67-5.17 3.67-9.15z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3.05c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.25v3.15C3.25 21.36 7.33 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.25C.45 8.22 0 10.06 0 12c0 1.94.45 3.78 1.25 5.39l4.02-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.25 2.64 1.25 6.61l4.02 3.15c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span className="font-semibold text-base tracking-tight text-slate-100">Google Pay</span>
          </div>
          <button
            onClick={onClose}
            disabled={isAuthorizing}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          {/* Google Account */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/5 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-xs uppercase shadow-inner">
                {userEmail.slice(0, 1)}
              </div>
              <div>
                <p className="font-semibold text-white leading-tight">{userEmail}</p>
                <p className="text-[11px] text-slate-400">Google Account</p>
              </div>
            </div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              Verified
            </span>
          </div>

          {/* Amount Due Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-white/5 to-white/[0.02] border border-white/10 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block">
                Pay Merchant
              </span>
              <h4 className="text-sm font-bold text-white mt-0.5">{itemName}</h4>
              <p className="text-[11px] text-slate-400">neo bot by CAS</p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-white block">${price.toFixed(2)}</span>
              <span className="text-[10px] text-slate-400">USD</span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-300 block">Select card for Google Pay:</span>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setSelectedCard('visa_4242')}
                className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                  selectedCard === 'visa_4242'
                    ? 'bg-blue-500/15 border-blue-400/80 shadow-md'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-6 rounded bg-[#1a1f71] flex items-center justify-center text-[10px] font-black text-white italic tracking-widest border border-white/20 shadow-sm">
                    VISA
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">Visa •••• 4242</p>
                    <p className="text-[10px] text-slate-400">Expires 12/28 • Default</p>
                  </div>
                </div>
                {selectedCard === 'visa_4242' && <Check className="w-4 h-4 text-blue-400" />}
              </button>

              <button
                type="button"
                onClick={() => setSelectedCard('mc_8812')}
                className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                  selectedCard === 'mc_8812'
                    ? 'bg-blue-500/15 border-blue-400/80 shadow-md'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-6 rounded bg-gradient-to-r from-red-500 to-amber-500 flex items-center justify-center text-[9px] font-black text-white tracking-wider border border-white/20 shadow-sm">
                    MC
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">Mastercard •••• 8812</p>
                    <p className="text-[10px] text-slate-400">Expires 09/27</p>
                  </div>
                </div>
                {selectedCard === 'mc_8812' && <Check className="w-4 h-4 text-blue-400" />}
              </button>

              <button
                type="button"
                onClick={() => setSelectedCard('gpay_balance')}
                className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                  selectedCard === 'gpay_balance'
                    ? 'bg-blue-500/15 border-blue-400/80 shadow-md'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-6 rounded bg-emerald-700 flex items-center justify-center text-[9px] font-black text-white tracking-wider border border-white/20 shadow-sm">
                    GPAY
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">Google Pay Balance</p>
                    <p className="text-[10px] text-emerald-400 font-semibold">$148.50 Available</p>
                  </div>
                </div>
                {selectedCard === 'gpay_balance' && <Check className="w-4 h-4 text-blue-400" />}
              </button>
            </div>
          </div>

          {/* Security & Guarantee Note */}
          <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-1">
            <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Encrypted with Google Pay security & 3-D Secure authorization.</span>
          </div>

          {/* Pay Button / Success Feedback */}
          {isSuccess ? (
            <div className="py-4 rounded-2xl bg-emerald-500/20 border border-emerald-400 text-emerald-300 flex items-center justify-center gap-2 font-bold text-sm animate-in zoom-in-95">
              <div className="w-6 h-6 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center">
                <Check className="w-4 h-4 stroke-[3]" />
              </div>
              <span>Google Pay Approved!</span>
            </div>
          ) : (
            <button
              onClick={handlePay}
              disabled={isAuthorizing}
              className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-950 font-bold text-sm shadow-xl active:scale-98 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isAuthorizing ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-slate-950 border-t-transparent animate-spin" />
                  <span>Authorizing with Google Pay...</span>
                </>
              ) : (
                <>
                  {/* Google G logo */}
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.87c2.26-2.09 3.67-5.17 3.67-9.15z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3.05c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.25v3.15C3.25 21.36 7.33 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.25C.45 8.22 0 10.06 0 12c0 1.94.45 3.78 1.25 5.39l4.02-3.15z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.25 2.64 1.25 6.61l4.02 3.15c.95-2.85 3.6-4.96 6.73-4.96z"
                    />
                  </svg>
                  <span>Pay ${price.toFixed(2)} with Google Pay</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
