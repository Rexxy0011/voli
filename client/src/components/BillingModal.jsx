import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import moment from 'moment';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Loader2,
  Plus,
  X,
  Zap,
} from 'lucide-react';
import { billingAPI } from '../api/api';
import { useAppContext } from '../context/AppContext';
import StripeSandboxModal from './StripeSandboxModal';

const DEFAULT_PLANS = [
  {
    id: 'free',
    name: 'Free Plan',
    monthlyPrice: 0,
    annualPrice: 0,
    monthlyCredits: 25,
    maxProjects: 3,
    description: 'For solo builders testing ideas.',
    perks: [
      '25 credits per month',
      'Up to 3 active projects',
      'Visual inspector & code diffs',
      'Instant Voli publish links',
    ],
  },
  {
    id: 'pro',
    name: 'Pro Plan',
    monthlyPrice: 24,
    annualPrice: 19,
    monthlyCredits: 250,
    maxProjects: null,
    recommended: true,
    description: 'For builders shipping live products.',
    perks: [
      '250 credits per month',
      'Unlimited active projects',
      'Gemini voice & FAQ widgets',
      '1-Click Vercel deploy & security fix',
    ],
  },
  {
    id: 'scale',
    name: 'Scale Plan',
    monthlyPrice: 59,
    annualPrice: 49,
    monthlyCredits: 800,
    maxProjects: null,
    description: 'For high-volume teams & agencies.',
    perks: [
      '800 credits per month',
      'Unlimited active projects',
      'Priority multi-provider AI speed',
      'All Pro deploy, voice & security tools',
    ],
  },
];

const DEFAULT_PACKS = [
  {
    id: 'pack_50',
    name: 'Starter Pack',
    credits: 50,
    price: 7,
    description: '10 fresh product builds or 25 AI iterations.',
  },
  {
    id: 'pack_200',
    name: 'Builder Pack',
    credits: 200,
    price: 22,
    description: 'Best value top-up. Unused credits roll over every month.',
  },
];

const COST_GUIDE = [
  { label: 'New AI product build', cost: '5 credits' },
  { label: 'AI builder update or new page', cost: '2 credits' },
  { label: 'AI security auto-fix', cost: '2 credits' },
  { label: 'Refine, Discuss, or 1-Click Fix', cost: '1 credit' },
  { label: 'Visual inspector AI prompt', cost: '1 credit' },
  { label: 'Manual code edits, themes & ZIP export', cost: 'Free' },
];

export default function BillingModal() {
  const {
    user,
    billing,
    projects,
    billingModal,
    closeBillingModal,
    refreshBilling,
    subscribePlan,
    topupCredits,
  } = useAppContext();

  const [tab, setTab] = useState('plans'); // 'plans' | 'topups' | 'history'
  const [cycle, setCycle] = useState('annual'); // 'annual' | 'monthly'
  const [packs, setPacks] = useState(DEFAULT_PACKS);
  const [projectCount, setProjectCount] = useState(projects?.length || 0);
  const [busyPlan, setBusyPlan] = useState(null);
  const [busyPack, setBusyPack] = useState(null);
  const [checkoutItem, setCheckoutItem] = useState(null);

  const userId = user?._id || null;

  useEffect(() => {
    if (!billingModal.open) {
      setCheckoutItem(null);
      return;
    }
    const requested = billingModal.initialTab;
    setTab(requested === 'history' || requested === 'topups' ? requested : 'plans');
    setCycle(billing?.billingCycle === 'monthly' ? 'monthly' : 'annual');

    let cancelled = false;
    (async () => {
      try {
        const data = userId ? await billingAPI.getMe() : await billingAPI.getPlans();
        if (cancelled) return;
        if (Array.isArray(data?.topupPacks) && data.topupPacks.length) {
          setPacks(data.topupPacks);
        }
        if (typeof data?.projectCount === 'number') {
          setProjectCount(data.projectCount);
        }
      } catch {
        // defaults already populated
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billingModal.open, billingModal.initialTab, userId]);

  useEffect(() => {
    if (!billingModal.open) return;
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (checkoutItem) {
        setCheckoutItem(null);
      } else {
        closeBillingModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [billingModal.open, checkoutItem, closeBillingModal]);

  if (!billingModal.open) return null;

  const PLAN_RANK = { free: 0, pro: 1, scale: 2 };
  const currentPlanId = billing?.plan || 'free';
  const currentPlanName = billing?.planName || 'Free';
  const currentBillingCycle = billing?.billingCycle === 'monthly' ? 'monthly' : 'annual';
  const currentCredits = billing?.credits ?? 0;
  const allowance = billing?.monthlyAllowance || 25;
  const maxProjects = billing?.maxProjects;
  const pct = Math.min(100, Math.round((currentCredits / Math.max(1, allowance)) * 100));
  const transactions = billing?.transactions || [];

  const handleSelectPlan = async (planId) => {
    const isSamePlanAndCycle =
      currentPlanId === planId && (planId === 'free' || currentBillingCycle === cycle);
    if (!user || busyPlan || isSamePlanAndCycle) return;
    if (planId === 'free') {
      setBusyPlan(planId);
      try {
        await subscribePlan(planId, cycle);
        closeBillingModal();
      } finally {
        setBusyPlan(null);
      }
      return;
    }

    const plan = DEFAULT_PLANS.find((p) => p.id === planId);
    const price = cycle === 'monthly' ? plan?.monthlyPrice : plan?.annualPrice;
    setCheckoutItem({
      kind: 'plan',
      planId,
      billingCycle: cycle,
      title: `Voli ${plan?.name || planId}`,
      subtitle: cycle === 'monthly' ? 'Monthly subscription' : 'Annual subscription (20% off)',
      amount: price ?? 19,
      billingLabel: cycle === 'monthly' ? 'per month' : 'per mo · billed annually',
      creditsLabel: `${plan?.monthlyCredits || 250} credits / month included`,
    });
  };

  const handleTopup = async (packId) => {
    if (!user || busyPack) return;
    const pack = packs.find((p) => p.id === packId) || DEFAULT_PACKS.find((p) => p.id === packId);
    setCheckoutItem({
      kind: 'topup',
      packId,
      title: pack?.name || 'Credit Top-Up Pack',
      subtitle: 'One-time workspace credit pack',
      amount: pack?.price ?? 7,
      billingLabel: 'One-time',
      creditsLabel: `+${pack?.credits || 50} extra credits`,
    });
  };

  const handleConfirmCheckout = async () => {
    if (!checkoutItem) return;
    if (checkoutItem.kind === 'plan') {
      setBusyPlan(checkoutItem.planId);
      try {
        await subscribePlan(checkoutItem.planId, checkoutItem.billingCycle || cycle);
      } finally {
        setBusyPlan(null);
      }
    } else if (checkoutItem.kind === 'topup') {
      setBusyPack(checkoutItem.packId);
      try {
        await topupCredits(checkoutItem.packId);
      } finally {
        setBusyPack(null);
      }
    }
  };

  const handleCheckoutComplete = () => {
    setCheckoutItem(null);
    closeBillingModal();
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="voli-billing-modal-title"
        className="voli-backdrop-enter fixed inset-0 z-[90] flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
        onClick={closeBillingModal}
      >
        <div
          data-lenis-prevent
          className="voli-modal-enter w-full max-w-[860px] max-h-[90vh] flex flex-col rounded-2xl bg-[#f6f5f3] text-[#141416] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.5)] overflow-hidden border border-black/10"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Clean Light Editorial Header (matches Workspace canvas, zero heavy black slab) */}
          <div className="px-6 sm:px-7 pt-6 pb-5 border-b border-black/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 bg-[#f6f5f3]">
            <div>
              <div className="flex items-center gap-2.5">
                <h2
                  id="voli-billing-modal-title"
                  className="voli-heading text-[22px] text-[#141416]"
                >
                  Credits &amp; Billing
                </h2>
                <span
                  data-modal-active-plan={currentPlanId}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    currentPlanId === 'free'
                      ? 'bg-black/[0.06] text-zinc-700'
                      : 'bg-[#0c0b0f] text-white'
                  }`}
                >
                  {currentPlanName} Plan
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Manage your plan tier, extra credit packs, and real-time usage ledger.
              </p>
            </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            {/* Clean 3-Tab Switcher */}
            <div className="inline-flex rounded-xl bg-black/[0.05] p-1 text-xs">
              {[
                { id: 'plans', label: 'Plans' },
                { id: 'topups', label: 'Top-Ups' },
                { id: 'history', label: 'History' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-lg px-3.5 py-1.5 font-medium transition cursor-pointer ${
                    tab === t.id
                      ? 'bg-white text-[#141416] shadow-xs font-semibold'
                      : 'text-zinc-600 hover:text-[#141416]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={closeBillingModal}
              aria-label="Close billing modal"
              className="w-8 h-8 rounded-full bg-white border border-black/[0.08] hover:border-black/20 text-zinc-500 hover:text-[#141416] flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Inline 402 Limit / Upgrade Banner when triggered automatically */}
        {billingModal.reason && (
          <div className="bg-rose-50 border-b border-rose-200/80 px-6 sm:px-7 py-3 flex items-start gap-2.5 text-xs text-[#940d21] shrink-0">
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-[#bb112a]" />
            <span className="font-medium leading-relaxed">{billingModal.reason}</span>
          </div>
        )}

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-7 py-6">
          {tab === 'plans' && (
            <div className="space-y-5">
              {/* Compact Status Bar + Billing Cycle Switch */}
              <div className="rounded-xl bg-white border border-black/[0.07] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
                  <span className="inline-flex items-baseline gap-1.5">
                    <strong
                      data-modal-credits={currentCredits}
                      className="voli-heading text-lg text-[#141416] tabular-nums"
                    >
                      {currentCredits}
                    </strong>
                    <span>/ {allowance} credits left</span>
                  </span>
                  <span className="text-zinc-300 hidden sm:inline">|</span>
                  <span>
                    Projects:{' '}
                    <strong className="font-semibold text-[#141416] tabular-nums">
                      {projectCount}
                      {typeof maxProjects === 'number' ? ` / ${maxProjects}` : ' (Unlimited)'}
                    </strong>
                  </span>
                  {billing?.cycleResetAt && (
                    <>
                      <span className="text-zinc-300 hidden sm:inline">|</span>
                      <span>
                        Refills{' '}
                        <strong className="font-semibold text-[#141416]">
                          {moment(billing.cycleResetAt).format('MMM D')}
                        </strong>
                      </span>
                    </>
                  )}
                </div>

                <div className="inline-flex items-center self-start sm:self-auto rounded-lg bg-[#f6f5f3] border border-black/[0.07] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setCycle('annual')}
                    className={`rounded-md px-3 py-1 font-semibold transition cursor-pointer ${
                      cycle === 'annual'
                        ? 'bg-[#141416] text-white'
                        : 'text-zinc-600 hover:text-[#141416]'
                    }`}
                  >
                    Annual{' '}
                    <span className={cycle === 'annual' ? 'text-rose-300 ml-0.5' : 'text-[#bb112a] ml-0.5'}>
                      -20%
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCycle('monthly')}
                    className={`rounded-md px-3 py-1 font-semibold transition cursor-pointer ${
                      cycle === 'monthly'
                        ? 'bg-[#141416] text-white'
                        : 'text-zinc-600 hover:text-[#141416]'
                    }`}
                  >
                    Monthly
                  </button>
                </div>
              </div>

              {/* 3 Top-Tabbed Plan Cards (exact unified Voli pricing card language) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                {DEFAULT_PLANS.map((plan) => {
                  const isSameTier = currentPlanId === plan.id;
                  const isCurrent = isSameTier && (plan.id === 'free' || currentBillingCycle === cycle);
                  const isBusy = busyPlan === plan.id;
                  const price = cycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
                  const shortName = plan.name.replace(' Plan', '');
                  const isDowngrade =
                    (PLAN_RANK[plan.id] ?? 0) < (PLAN_RANK[currentPlanId] ?? 0);

                  const ctaText = isCurrent
                    ? 'Current Plan'
                    : isSameTier
                    ? cycle === 'annual'
                      ? 'Switch to Annual'
                      : 'Switch to Monthly'
                    : price === 0
                    ? 'Switch to Free'
                    : isDowngrade
                    ? `Switch to ${shortName}`
                    : `Upgrade to ${shortName}`;

                  return (
                    <div
                      key={plan.id}
                      className={`rounded-[18px] flex flex-col overflow-hidden transition ${
                        plan.recommended
                          ? 'bg-gradient-to-r from-[#bb112a] via-[#d91636] to-[#f43f5e] p-[1.5px] shadow-[0_16px_40px_-20px_rgba(187,17,42,0.45)]'
                          : 'bg-[#efede9] border border-black/[0.08]'
                      }`}
                    >
                      {/* Top Folder-Tab Action Strip */}
                      <button
                        type="button"
                        disabled={isCurrent || Boolean(busyPlan)}
                        onClick={() => handleSelectPlan(plan.id)}
                        className={`h-[40px] w-full flex items-center justify-center gap-1.5 text-xs font-semibold transition ${
                          isCurrent
                            ? plan.recommended
                              ? 'text-white/90 cursor-default'
                              : 'text-zinc-500 cursor-default'
                            : plan.recommended
                            ? 'text-white hover:bg-black/[0.08] cursor-pointer'
                            : 'text-[#141416] hover:bg-black/[0.04] cursor-pointer'
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <>
                            <span>{ctaText}</span>
                            {!isCurrent && <ArrowRight size={13} />}
                          </>
                        )}
                      </button>

                      {/* Pure White Inner Card Body */}
                      <div
                        className={`flex-1 bg-white p-5 flex flex-col ${
                          plan.recommended ? 'rounded-[16.5px]' : 'rounded-t-[16px]'
                        }`}
                      >
                        <div className="pb-4 border-b border-dashed border-black/[0.11]">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="voli-heading text-[15px] text-[#141416]">
                              {plan.name}
                            </h3>
                            {plan.recommended ? (
                              <span className="rounded-md bg-rose-50 border border-rose-200/80 px-2 py-0.5 text-[10px] font-medium text-[#bb112a]">
                                {isSameTier ? 'Active' : 'Recommended'}
                              </span>
                            ) : isSameTier ? (
                              <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                                Active
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-3 flex items-baseline gap-1.5">
                            <span className="voli-heading text-[34px] text-[#141416] tabular-nums">
                              ${price}
                            </span>
                            <span className="text-xs text-zinc-400">per month</span>
                          </div>

                          <p className="mt-2 text-xs text-zinc-500 leading-snug">
                            {plan.description}
                          </p>
                        </div>

                        <ul className="pt-4 space-y-2.5 text-xs text-[#222226] flex-1">
                          {plan.perks.map((perk) => (
                            <li key={perk} className="flex items-start gap-2">
                              <span className="mt-0.5 w-4 h-4 rounded-full bg-rose-50 text-[#c8142e] flex items-center justify-center shrink-0">
                                <Check size={10} strokeWidth={2.5} />
                              </span>
                              <span className="leading-snug">{perk}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'topups' && (
            <div className="space-y-5">
              {/* Live Balance Progress Card */}
              <div className="rounded-xl bg-white border border-black/[0.07] p-5">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-zinc-500">Available balance</p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span
                        data-modal-credits={currentCredits}
                        className="voli-heading text-3xl text-[#141416] tabular-nums"
                      >
                        {currentCredits}
                      </span>
                      <span className="text-xs text-zinc-500">
                        / {allowance} monthly credits ({billing?.planName || 'Free'} Plan)
                      </span>
                    </div>
                  </div>
                  {billing?.cycleResetAt && (
                    <span className="text-xs text-zinc-500">
                      Refills {moment(billing.cycleResetAt).format('MMM D, YYYY')}
                    </span>
                  )}
                </div>

                <div className="mt-3.5 h-1.5 w-full rounded-full bg-black/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#c8142e] transition-all"
                    style={{ width: `${Math.max(pct, currentCredits > 0 ? 5 : 0)}%` }}
                  />
                </div>
              </div>

              {/* Credit Pack Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {packs.map((pack) => {
                  const loadingPack = busyPack === pack.id;
                  return (
                    <div
                      key={pack.id}
                      className="rounded-xl bg-white border border-black/[0.08] p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#141416]">
                            <Zap size={14} className="text-[#c8142e]" />
                            <span>{pack.name}</span>
                          </span>
                          <span className="voli-heading text-xl text-[#141416] tabular-nums">
                            ${pack.price}
                          </span>
                        </div>
                        <p className="mt-2 voli-heading text-2xl text-[#bb112a] tabular-nums">
                          +{pack.credits} credits
                        </p>
                        <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed">
                          {pack.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(busyPack)}
                        onClick={() => handleTopup(pack.id)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#141416] hover:bg-black text-white py-2.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        {loadingPack ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Plus size={13} />
                        )}
                        <span>Add {pack.credits} credits</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Clean Usage Cost Schedule */}
              <div className="rounded-xl bg-white border border-black/[0.07] overflow-hidden">
                <div className="px-5 py-3 border-b border-black/[0.06] text-xs font-semibold text-[#141416]">
                  How credits are spent
                </div>
                <div className="divide-y divide-black/[0.05]">
                  {COST_GUIDE.map((row) => (
                    <div
                      key={row.label}
                      className="px-5 py-2.5 flex items-center justify-between text-xs"
                    >
                      <span className="text-zinc-600">{row.label}</span>
                      <span className="font-semibold text-[#141416] tabular-nums">
                        {row.cost}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="rounded-xl bg-white border border-black/[0.07] overflow-hidden">
              {transactions.length === 0 ? (
                <div className="py-14 text-center text-xs text-zinc-500">
                  No credit activity recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-black/[0.06]">
                  {transactions.map((tx) => {
                    const isCredit = tx.amount > 0;
                    return (
                      <div
                        key={tx.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                              isCredit
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-[#bb112a]'
                            }`}
                          >
                            {isCredit ? (
                              <ArrowDownLeft size={14} />
                            ) : (
                              <ArrowUpRight size={14} />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="font-medium text-[#141416] truncate">
                              {tx.label}
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              {moment(tx.createdAt).format('MMM D, h:mm A')} ·{' '}
                              {moment(tx.createdAt).fromNow()}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 tabular-nums">
                          <div
                            className={`font-semibold ${
                              isCredit
                                ? 'text-emerald-700'
                                : tx.amount < 0
                                ? 'text-[#bb112a]'
                                : 'text-zinc-500'
                            }`}
                          >
                            {tx.amount > 0 ? `+${tx.amount}` : tx.amount} cr
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            Balance: {tx.balanceAfter}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Clean Uncluttered Footer Bar */}
        <div className="px-6 sm:px-7 py-3.5 border-t border-black/[0.07] bg-[#f6f5f3] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 shrink-0">
          <div className="flex items-center gap-4">
            {tab !== 'topups' && (
              <button
                type="button"
                onClick={() => setTab('topups')}
                className="font-semibold text-[#141416] hover:text-[#bb112a] transition cursor-pointer"
              >
                Need one-time credits? Top up →
              </button>
            )}
            <Link
              to="/plans"
              onClick={closeBillingModal}
              className="inline-flex items-center gap-1 hover:text-[#141416] transition"
            >
              <span>Full plan comparison</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>

          <span className="text-[11px] text-zinc-400">
            Stripe Test Mode · No keys required
          </span>
        </div>
        </div>
      </div>

      <StripeSandboxModal
        open={Boolean(checkoutItem)}
        item={checkoutItem}
        onClose={() => setCheckoutItem(null)}
        onComplete={handleCheckoutComplete}
        onConfirm={handleConfirmCheckout}
      />
    </>
  );
}
