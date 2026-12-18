import { Zap } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export default function CreditBadge({ variant = 'dark' }) {
  const { user, billing, openBillingModal } = useAppContext();

  if (!user || !billing) return null;

  const credits = billing.credits ?? 0;
  const planName = billing.planName || 'Free';
  const isPro = billing.plan === 'pro' || billing.plan === 'scale';
  const isEmpty = credits === 0;
  const isLow = credits > 0 && credits <= 5;

  if (variant === 'light') {
    return (
      <button
        type="button"
        onClick={() => openBillingModal()}
        data-credit-badge="true"
        title={`Voli ${planName} plan, ${credits} credits left. Click to manage plan or top up.`}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer shrink-0 ${
          isEmpty
            ? 'border-rose-300 bg-rose-50 text-[#940d21] hover:bg-rose-100'
            : isLow
            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
            : 'border-black/[0.08] bg-white text-[#141416] hover:border-black/20'
        }`}
      >
        <Zap
          size={12}
          className={
            isEmpty
              ? 'text-[#bb112a]'
              : isLow
              ? 'text-amber-600'
              : isPro
              ? 'text-[#bb112a]'
              : 'text-slate-600'
          }
        />
        <span className="font-semibold tabular-nums">{credits} cr</span>
        <span className="h-3 w-px bg-slate-300 hidden md:inline-block" aria-hidden="true" />
        <span
          className={`hidden md:inline text-[11px] font-medium ${
            isPro ? 'text-[#bb112a]' : 'text-slate-500'
          }`}
        >
          {planName}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => openBillingModal()}
      data-credit-badge="true"
      title={`Voli ${planName} plan, ${credits} credits left. Click to manage plan or top up.`}
      className={`h-8 inline-flex items-center gap-2 rounded-lg border px-3 text-xs backdrop-blur-md transition cursor-pointer ${
        isEmpty
          ? 'bg-[#bb112a]/25 border-[#d91636]/70 text-rose-100 hover:bg-[#bb112a]/35'
          : isLow
          ? 'bg-amber-500/15 border-amber-400/40 text-amber-100 hover:bg-amber-500/25'
          : 'bg-white/[0.06] border-white/12 text-zinc-100 hover:bg-white/[0.12]'
      }`}
    >
      <Zap
        size={12}
        className={
          isEmpty
            ? 'text-rose-300'
            : isLow
            ? 'text-amber-300'
            : isPro
            ? 'text-[#ef4460]'
            : 'text-zinc-300'
        }
      />
      <span className="font-semibold tabular-nums">{credits} cr</span>
      <span className="h-3 w-px bg-white/15" aria-hidden="true" />
      <span className="text-[11px] font-medium text-zinc-300">{planName}</span>
    </button>
  );
}
