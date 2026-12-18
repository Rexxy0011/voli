import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Loader2, Lock, ShieldCheck, X } from 'lucide-react';

export default function StripeSandboxModal({
  open,
  item, // { title, subtitle, amount, billingLabel, creditsLabel }
  onClose,
  onComplete,
  onConfirm,
}) {
  const [cardholder, setCardholder] = useState('Demo Builder');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12 / 29');
  const [cvc, setCvc] = useState('424');
  const [processing, setProcessing] = useState(false);
  const [receiptId, setReceiptId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const closeTimerRef = useRef(null);

  const finishSuccess = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (typeof onComplete === 'function') {
      onComplete();
    } else if (typeof onClose === 'function') {
      onClose();
    }
  };

  useEffect(() => {
    if (open) {
      setProcessing(false);
      setReceiptId('');
      setErrorMessage('');
    }
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [open, item?.title]);

  if (!open || !item) return null;

  const handleDismiss = () => {
    if (processing) return;
    if (receiptId) {
      finishSuccess();
      return;
    }
    onClose?.();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (processing || receiptId) return;
    setProcessing(true);
    setErrorMessage('');
    try {
      // Brief realistic test-mode checkout confirmation delay
      await new Promise((r) => setTimeout(r, 350));
      await onConfirm();
      const fakeId = `pi_test_${Math.random().toString(36).slice(2, 12)}`;
      setProcessing(false);
      setReceiptId(fakeId);
      closeTimerRef.current = setTimeout(() => {
        finishSuccess();
      }, 750);
    } catch (err) {
      setProcessing(false);
      setErrorMessage(
        err?.response?.data?.message || err?.message || 'Payment could not be completed. Please try again.'
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stripe-sandbox-title"
      onClick={(e) => {
        e.stopPropagation();
        handleDismiss();
      }}
      className="voli-backdrop-enter fixed inset-0 z-[120] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        data-lenis-prevent
        onClick={(e) => e.stopPropagation()}
        className="voli-modal-enter w-full max-w-md rounded-2xl bg-white text-[#141416] shadow-2xl border border-black/10 overflow-hidden"
      >
        {/* Top Stripe Test Mode Header */}
        <div className="px-6 py-4 bg-[#faf9f7] border-b border-black/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#635bff] text-white font-bold text-sm">
              S
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="stripe-sandbox-title" className="voli-heading text-sm text-[#141416]">
                  Stripe Checkout
                </h3>
                <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-semibold">
                  Test Mode
                </span>
              </div>
              <p className="text-[11px] text-zinc-500">
                Local &amp; Vercel preview sandbox. No real card or Stripe keys needed.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={handleDismiss}
            aria-label="Close Stripe test checkout"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-black/[0.05] transition cursor-pointer disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        {receiptId ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 size={26} />
            </div>
            <h4 className="voli-heading text-lg text-[#141416]">Payment confirmed</h4>
            <p className="text-xs text-zinc-500">
              {item.title} is now active on your workspace ({item.creditsLabel}).
            </p>
            <div className="inline-block rounded-lg bg-zinc-100 px-3 py-1 text-[11px] font-mono text-zinc-600">
              Receipt: {receiptId}
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={finishSuccess}
                className="inline-flex items-center justify-center rounded-xl bg-[#0c0b0f] hover:bg-black text-white px-5 py-2 text-xs font-semibold transition cursor-pointer"
              >
                Continue to workspace
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {errorMessage && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#940d21]">
                <AlertCircle size={14} className="mt-0.5 shrink-0 text-[#C8142E]" />
                <span>{errorMessage}</span>
              </div>
            )}
            {/* Order Summary */}
            <div className="rounded-xl bg-[#f6f5f3] border border-black/[0.07] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#141416] truncate">{item.title}</div>
                <div className="text-xs text-zinc-500 mt-0.5">{item.subtitle}</div>
                {item.creditsLabel && (
                  <div className="text-[11px] font-medium text-[#bb112a] mt-1">
                    {item.creditsLabel}
                  </div>
                )}
              </div>
              <div className="text-right shrink-0">
                <div className="voli-heading text-2xl text-[#141416] tabular-nums">
                  ${item.amount}
                </div>
                <div className="text-[11px] text-zinc-500">{item.billingLabel || 'One-time'}</div>
              </div>
            </div>

            {/* Pre-filled Stripe Test Card Fields */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Cardholder name
                </label>
                <input
                  type="text"
                  required
                  value={cardholder}
                  onChange={(e) => setCardholder(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#635bff] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-zinc-700">Test card number</label>
                  <span className="text-[10px] font-medium text-[#635bff]">
                    Pre-filled Stripe Visa test card
                  </span>
                </div>
                <div className="relative">
                  <CreditCard
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                  />
                  <input
                    type="text"
                    required
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white pl-9 pr-3 py-2 text-xs font-mono text-zinc-900 focus:border-[#635bff] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Expiry</label>
                  <input
                    type="text"
                    required
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs font-mono text-zinc-900 focus:border-[#635bff] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">CVC</label>
                  <input
                    type="text"
                    required
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-2 text-xs font-mono text-zinc-900 focus:border-[#635bff] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={processing}
              className="w-full rounded-xl bg-[#635bff] hover:bg-[#5249f5] text-white py-3 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              {processing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Confirming test payment...</span>
                </>
              ) : (
                <>
                  <Lock size={13} />
                  <span>Pay ${item.amount} with Stripe (Test)</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-400">
              <ShieldCheck size={13} className="text-emerald-600" />
              <span>Sandbox checkout active. No charges are made.</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
