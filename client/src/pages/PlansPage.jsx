import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Loader2, Plus, Zap } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import CreditBadge from '../components/CreditBadge';
import VoliFooter from '../components/VoliFooter';
import StripeSandboxModal from '../components/StripeSandboxModal';
import { useAppContext } from '../context/AppContext';

const PLAN_COLUMNS = [
  {
    id: 'free',
    name: 'Free Plan',
    annualPrice: 0,
    monthlyPrice: 0,
    description: 'For solo builders testing ideas.',
    recommended: false,
    values: {
      credits: { ok: true, strong: '25', muted: 'per month' },
      projects: { ok: true, strong: 'Up to 3' },
      topups: { ok: true, strong: 'Included', muted: '(+$7 / 50 cr)' },
      inspector: { ok: true, strong: 'Included' },
      diffs: { ok: true, strong: 'Included' },
      multipage: { ok: true, strong: 'Included' },
      voice: { ok: false },
      securityFix: { ok: false },
      publish: { ok: true, strong: 'Included' },
      vercel: { ok: false },
      analytics: { ok: true, strong: 'Included' },
    },
  },
  {
    id: 'pro',
    name: 'Pro Plan',
    annualPrice: 19,
    monthlyPrice: 24,
    description: 'For builders shipping live products.',
    recommended: true,
    values: {
      credits: { ok: true, strong: '250', muted: 'per month' },
      projects: { ok: true, strong: 'Unlimited' },
      topups: { ok: true, strong: 'Included', muted: '(+$7 / 50 cr)' },
      inspector: { ok: true, strong: 'Included' },
      diffs: { ok: true, strong: 'Included' },
      multipage: { ok: true, strong: 'Included' },
      voice: { ok: true, strong: 'Included' },
      securityFix: { ok: true, strong: 'Included' },
      publish: { ok: true, strong: 'Included' },
      vercel: { ok: true, strong: 'Included' },
      analytics: { ok: true, strong: 'Included' },
    },
  },
  {
    id: 'scale',
    name: 'Scale Plan',
    annualPrice: 49,
    monthlyPrice: 59,
    description: 'For high-volume teams & agencies.',
    recommended: false,
    values: {
      credits: { ok: true, strong: '800', muted: 'per month' },
      projects: { ok: true, strong: 'Unlimited' },
      topups: { ok: true, strong: 'Included', muted: '(+$7 / 50 cr)' },
      inspector: { ok: true, strong: 'Included' },
      diffs: { ok: true, strong: 'Included' },
      multipage: { ok: true, strong: 'Included' },
      voice: { ok: true, strong: 'Included' },
      securityFix: { ok: true, strong: 'Included' },
      publish: { ok: true, strong: 'Included' },
      vercel: { ok: true, strong: 'Included' },
      analytics: { ok: true, strong: 'Included' },
    },
  },
];

const FEATURE_GROUPS = [
  {
    heading: 'KEY FEATURES',
    rows: [
      { key: 'credits', label: 'Monthly Credits' },
      { key: 'projects', label: 'Active Projects' },
      { key: 'topups', label: 'Credit Top-Ups' },
    ],
  },
  {
    heading: 'CORE CAPABILITIES',
    rows: [
      { key: 'inspector', label: 'Visual Inspector' },
      { key: 'diffs', label: 'Version History & Diffs' },
      { key: 'multipage', label: 'Multi-Page Routing' },
      { key: 'voice', label: 'Gemini Voice & Widgets' },
      { key: 'securityFix', label: 'AI Security Auto-Fix' },
    ],
  },
  {
    heading: 'DEPLOY & INSIGHTS',
    rows: [
      { key: 'publish', label: 'Live Voli Links' },
      { key: 'vercel', label: '1-Click Vercel Deploy' },
      { key: 'analytics', label: 'Built-in Analytics' },
    ],
  },
];

const TOPUP_PACKS = [
  {
    id: 'pack_50',
    name: 'Starter Pack',
    credits: 50,
    price: 7,
    description: '10 fresh product builds or 25 AI iterations',
  },
  {
    id: 'pack_200',
    name: 'Builder Pack',
    credits: 200,
    price: 22,
    description: 'Best value top-up. Unused credits roll over every month.',
  },
];

const CREDIT_COSTS = [
  { label: 'New product build', cost: '5 credits' },
  { label: 'Chat edit or new page', cost: '2 credits' },
  { label: 'Security auto-fix', cost: '2 credits' },
  { label: 'Refine, Plan, or 1-Click Fix', cost: '1 credit' },
  { label: 'Visual inspector prompt', cost: '1 credit' },
  { label: 'Manual code edits, themes & ZIP export', cost: 'Free (0 cr)' },
];

const FAQ_ITEMS = [
  {
    q: 'What happens if a build or edit fails?',
    a: 'If a request fails or you stop a build mid-run, your credits go straight back into your balance and show up in your history.',
  },
  {
    q: 'Can I switch plans or cancel anytime?',
    a: 'Yes. Upgrades kick in right away with your new monthly credits. Downgrades apply on your next billing cycle so you keep the credits you already paid for.',
  },
  {
    q: 'Do manual edits or theme changes use credits?',
    a: 'No. Editing code directly, tweaking text, changing themes, restoring versions, running security scans, and exporting ZIPs are always free.',
  },
  {
    q: 'How do extra credit top-ups work?',
    a: 'Top-up packs add straight onto your balance and never expire when your monthly credits reset.',
  },
];

export default function PlansPage() {
  const navigate = useNavigate();
  const { user, billing, logout, subscribePlan, topupCredits, openBillingModal } =
    useAppContext();

  const [cycle, setCycle] = useState(billing?.billingCycle || 'annual');
  const [busyPlan, setBusyPlan] = useState(null);
  const [busyPack, setBusyPack] = useState(null);
  const [checkoutItem, setCheckoutItem] = useState(null);

  useEffect(() => {
    if (billing?.billingCycle === 'monthly' || billing?.billingCycle === 'annual') {
      setCycle(billing.billingCycle);
    }
  }, [billing?.billingCycle]);

  const currentPlanId = user ? billing?.plan || 'free' : null;
  const currentCycle = billing?.billingCycle === 'monthly' ? 'monthly' : 'annual';

  const handlePlanClick = async (plan) => {
    if (!user) {
      navigate('/register');
      return;
    }
    const isSamePlanAndCycle =
      currentPlanId === plan.id && (plan.id === 'free' || currentCycle === cycle);
    if (isSamePlanAndCycle) {
      openBillingModal({ initialTab: 'history' });
      return;
    }
    if (plan.id === 'free') {
      setBusyPlan(plan.id);
      try {
        await subscribePlan(plan.id, cycle);
      } finally {
        setBusyPlan(null);
      }
      return;
    }
    const price = cycle === 'monthly' ? plan.monthlyPrice : plan.annualPrice;
    setCheckoutItem({
      kind: 'plan',
      planId: plan.id,
      billingCycle: cycle,
      title: `Voli ${plan.name}`,
      subtitle: cycle === 'monthly' ? 'Monthly subscription' : 'Annual subscription (20% off)',
      amount: price,
      billingLabel: cycle === 'monthly' ? 'per month' : 'per mo · billed annually',
      creditsLabel: `${plan.values.credits.strong} credits / month included`,
    });
  };

  const handleTopupClick = async (packId) => {
    if (!user) {
      navigate('/register');
      return;
    }
    const pack = TOPUP_PACKS.find((p) => p.id === packId);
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

  return (
    <div className="min-h-screen voli-hero-bg text-white flex flex-col">
      {/* Static 3-Zone Top Navbar (scrolls away naturally) */}
      <header className="relative z-20 w-full py-5">
        <div className="w-full max-w-7xl mx-auto px-6 sm:px-10 flex items-center justify-between gap-4">
          <BrandLogo light to={user ? '/workspace' : '/'} />

          <nav
            aria-label="Plans navigation"
            className="hidden md:flex items-center gap-8 text-[13px] font-medium text-zinc-400"
          >
            <Link to={user ? '/workspace' : '/'} className="voli-nav-link hover:text-white">
              {user ? 'Workspace' : 'Home'}
            </Link>
            <Link to="/templates" className="voli-nav-link hover:text-white">
              Templates
            </Link>
            <span className="voli-nav-link text-white" data-active="true">
              Pricing
            </span>
          </nav>

          <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <CreditBadge variant="dark" />
              <div className="hidden sm:inline-flex h-8 items-center gap-2 rounded-lg bg-white/[0.06] border border-white/12 px-2.5 text-xs text-white/90">
                <span className="w-5 h-5 rounded-full bg-[#bb112a] text-[10px] font-semibold flex items-center justify-center text-white">
                  {(user.name || 'U').charAt(0).toUpperCase()}
                </span>
                <span className="font-medium max-w-[110px] truncate">{user.name}</span>
              </div>
              <button
                type="button"
                onClick={logout}
                className="h-8 inline-flex items-center rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 px-3 text-xs font-medium text-zinc-200 hover:text-white transition cursor-pointer"
              >
                Sign out
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              <Link
                to="/login"
                className="h-9 inline-flex items-center rounded-lg px-3.5 text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.07] transition"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="h-9 inline-flex items-center rounded-lg voli-btn-primary px-4 text-xs font-semibold text-white transition"
              >
                Get started
              </Link>
            </div>
          )}
          </div>
        </div>
      </header>

      {/* Dark Hero Title Band */}
      <section className="w-full max-w-[1200px] mx-auto px-6 sm:px-10 pt-8 pb-12 text-center flex flex-col items-center">
        <div className="inline-flex items-center gap-2.5 rounded-full bg-white/[0.06] border border-white/12 px-2.5 py-1.5 backdrop-blur-md mb-5">
          <span className="rounded-full bg-[#C8142E] px-2.5 py-0.5 text-[11px] font-semibold text-white">
            PLANS &amp; CREDITS
          </span>
          <span className="text-xs text-zinc-200 pr-1.5">
            Transparent usage across every build
          </span>
        </div>

        <h1 className="voli-heading text-4xl sm:text-5xl md:text-[56px] text-white max-w-2xl">
          Simple plans for every stage of your build.
        </h1>

        <p className="mt-4 text-[15px] sm:text-base text-zinc-400 max-w-lg leading-relaxed">
          Start free with 25 monthly credits. Upgrade for 10× capacity, custom deploys, and voice
          widgets whenever you need them.
        </p>

        {/* Annual / Monthly Toggle */}
        <div className="mt-8 inline-flex items-center rounded-xl bg-white/[0.06] border border-white/12 p-1 text-xs backdrop-blur-md">
          <button
            type="button"
            onClick={() => setCycle('annual')}
            className={`rounded-lg px-4 py-2 font-semibold transition cursor-pointer ${
              cycle === 'annual'
                ? 'bg-white text-[#141416]'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            Annual{' '}
            <span className={cycle === 'annual' ? 'text-[#bb112a] ml-1' : 'text-rose-300 ml-1'}>
              -20%
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCycle('monthly')}
            className={`rounded-lg px-4 py-2 font-semibold transition cursor-pointer ${
              cycle === 'monthly'
                ? 'bg-white text-[#141416]'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            Monthly
          </button>
        </div>
      </section>

      {/* Full 3-Plan Comparison Matrix on Warm Paper Canvas */}
      <main className="voli-showcase-band w-full border-t border-black/[0.08] py-16 sm:py-20 text-[#141416]">
        <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 sm:px-10 space-y-16">
          {/* 4-Column Comparison Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-[205px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-5 items-stretch">
            {/* Desktop Left Feature Labels Column */}
            <div className="hidden lg:flex flex-col">
              <div className="h-[213px] flex flex-col justify-end">
                <div className="border-b border-dashed border-black/[0.12]" />
              </div>

              <div className="pt-5 pb-6 flex-1 flex flex-col">
                {FEATURE_GROUPS.map((group, gIdx) => (
                  <div key={group.heading} className={gIdx > 0 ? 'mt-7' : ''}>
                    <div className="h-7 flex items-center text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-400">
                      {group.heading}
                    </div>
                    <div>
                      {group.rows.map((row) => (
                        <div
                          key={row.key}
                          className="h-10 flex items-center text-[13px] font-medium text-[#222226]"
                        >
                          {row.label}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3 Top-Tabbed Plan Cards */}
            {PLAN_COLUMNS.map((plan) => {
              const isSameTier = currentPlanId === plan.id;
              const isCurrent = isSameTier && (plan.id === 'free' || currentCycle === cycle);
              const isBusy = busyPlan === plan.id;
              const price = cycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
              const ctaLabel = isCurrent
                ? 'Current Plan · View Ledger'
                : isSameTier
                ? cycle === 'annual'
                  ? 'Switch to Annual'
                  : 'Switch to Monthly'
                : 'Select Plan';

              return (
                <div
                  key={plan.id}
                  className={`rounded-[20px] flex flex-col overflow-hidden transition ${
                    plan.recommended
                      ? 'bg-gradient-to-r from-[#bb112a] via-[#d91636] to-[#f43f5e] p-[1.5px] shadow-[0_20px_50px_-24px_rgba(187,17,42,0.42)]'
                      : 'bg-[#f6f5f3] border border-black/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={Boolean(busyPlan)}
                    onClick={() => handlePlanClick(plan)}
                    className={`h-[44px] w-full flex items-center justify-center gap-1.5 text-[13px] font-semibold tracking-[-0.01em] transition cursor-pointer disabled:opacity-60 ${
                      plan.recommended
                        ? 'text-white hover:bg-black/[0.08]'
                        : 'text-[#141416] hover:bg-black/[0.04]'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <>
                        <span>{ctaLabel}</span>
                        <ArrowRight size={14} strokeWidth={2} />
                      </>
                    )}
                  </button>

                  <div
                    className={`flex-1 bg-white flex flex-col px-6 pt-6 pb-7 ${
                      plan.recommended ? 'rounded-[18.5px]' : 'rounded-t-[18px]'
                    }`}
                  >
                    <div className="lg:h-[144px] flex flex-col justify-between pb-5 border-b border-dashed border-black/[0.12]">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="voli-heading text-[16px] text-[#141416]">
                            {plan.name}
                          </h2>
                          {plan.recommended ? (
                            <span className="rounded-md bg-rose-50 border border-rose-200/80 px-2.5 py-0.5 text-[11px] font-medium text-[#bb112a]">
                              {isSameTier ? 'Active' : 'Recommended'}
                            </span>
                          ) : isSameTier ? (
                            <span className="rounded-md bg-zinc-100 border border-black/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
                              Active
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-4 flex items-baseline gap-2">
                          <span className="voli-heading text-[38px] text-[#141416] tabular-nums">
                            ${price}
                          </span>
                          <span className="text-xs font-medium text-zinc-400">
                            per month
                          </span>
                        </div>
                      </div>

                      <p className="mt-3 text-[13px] text-zinc-500 leading-snug">
                        {plan.description}
                      </p>
                    </div>

                    <div className="pt-5 flex-1 flex flex-col">
                      {FEATURE_GROUPS.map((group, gIdx) => (
                        <div key={group.heading} className={gIdx > 0 ? 'mt-7' : ''}>
                          <div className="h-7 flex items-center text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-400 lg:invisible">
                            {group.heading}
                          </div>

                          <div>
                            {group.rows.map((row) => {
                              const cell = plan.values[row.key];
                              return (
                                <div
                                  key={row.key}
                                  className="h-10 flex items-center justify-between lg:justify-start gap-2.5 text-[13px]"
                                >
                                  <span className="lg:hidden text-zinc-500 text-xs">
                                    {row.label}
                                  </span>

                                  {cell.ok ? (
                                    <span className="inline-flex items-center gap-2.5 min-w-0">
                                      <span className="w-[18px] h-[18px] rounded-full bg-rose-50 text-[#c8142e] flex items-center justify-center shrink-0">
                                        <Check size={11} strokeWidth={2.5} />
                                      </span>
                                      <span className="truncate">
                                        <strong className="font-semibold text-[#141416]">
                                          {cell.strong}
                                        </strong>
                                        {cell.muted && (
                                          <span className="text-zinc-500 ml-1">
                                            {cell.muted}
                                          </span>
                                        )}
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="text-zinc-300 font-medium pl-1">-</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Credit Top-Up Packs + Transparent Usage Guide */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-4 border-t border-black/[0.08]">
            <div className="lg:col-span-6 space-y-4">
              <h2 className="voli-heading text-2xl text-[#141416]">
                Instant credit top-ups
              </h2>
              <p className="text-sm text-zinc-600">
                Add extra credits anytime without changing your monthly tier. Top-up credits carry
                forward across billing cycles.
              </p>

              <div className="space-y-3 pt-1">
                {TOPUP_PACKS.map((pack) => {
                  const loadingThis = busyPack === pack.id;
                  return (
                    <div
                      key={pack.id}
                      className="rounded-xl bg-white border border-black/[0.08] p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#141416]">
                          <Zap size={14} className="text-[#bb112a]" />
                          <span>
                            +{pack.credits} Credits · {pack.name}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-zinc-500">{pack.description}</p>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(busyPack)}
                        onClick={() => handleTopupClick(pack.id)}
                        className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#141416] hover:bg-black text-white px-4 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        {loadingThis ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Plus size={13} />
                        )}
                        <span>Add for ${pack.price}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <h2 className="voli-heading text-2xl text-[#141416]">
                How credits are used
              </h2>
              <p className="text-sm text-zinc-600">
                You only spend credits on AI generation steps. Editing code, switching themes, and
                exporting projects are always free.
              </p>

              <div className="rounded-xl bg-white border border-black/[0.08] divide-y divide-black/[0.06] overflow-hidden">
                {CREDIT_COSTS.map((row) => (
                  <div
                    key={row.label}
                    className="px-4 py-3 flex items-center justify-between text-xs"
                  >
                    <span className="text-zinc-700 font-medium">{row.label}</span>
                    <span className="font-mono font-semibold text-[#141416]">{row.cost}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Concise Billing FAQ */}
          <div className="pt-8 border-t border-black/[0.08]">
            <h2 className="voli-heading text-2xl sm:text-3xl text-[#141416] mb-6">
              Common questions
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {FAQ_ITEMS.map((item) => (
                <div
                  key={item.q}
                  className="rounded-xl bg-white border border-black/[0.08] p-5"
                >
                  <h3 className="voli-heading text-[15px] text-[#141416]">{item.q}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-600">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <VoliFooter
        onSelectStarter={(tag) => {
          sessionStorage.setItem('builder_ai_pending_prompt', tag.prompt);
          navigate(user ? '/workspace' : '/');
        }}
      />

      <StripeSandboxModal
        open={Boolean(checkoutItem)}
        item={checkoutItem}
        onClose={() => setCheckoutItem(null)}
        onComplete={() => setCheckoutItem(null)}
        onConfirm={handleConfirmCheckout}
      />
    </div>
  );
}
