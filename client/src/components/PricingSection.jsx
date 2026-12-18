import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const HOME_PLANS = [
  {
    id: 'free',
    name: 'Free Plan',
    price: 0,
    description: 'For solo builders testing ideas.',
    recommended: false,
    cta: 'Start Free',
    perks: [
      { strong: '25', muted: 'credits per month' },
      { strong: 'Up to 3', muted: 'active projects' },
      { strong: 'Visual Inspector', muted: '& live code diffs' },
      { strong: 'Instant Voli', muted: 'publish links' },
    ],
  },
  {
    id: 'pro',
    name: 'Pro Plan',
    price: 19,
    description: 'For builders shipping live products.',
    recommended: true,
    cta: 'See All Plans',
    perks: [
      { strong: '250', muted: 'credits per month' },
      { strong: 'Unlimited', muted: 'active projects' },
      { strong: 'Gemini Voice', muted: 'co-builder & widgets' },
      { strong: '1-Click Vercel', muted: 'deploy & security fix' },
    ],
  },
];

export default function PricingSection({ onSelectFree }) {
  const { user, billing } = useAppContext();
  const currentPlanId = user ? billing?.plan || 'free' : null;

  return (
    <section
      id="pricing"
      aria-labelledby="voli-pricing-heading"
      className="voli-showcase-band w-full border-t border-black/[0.08] py-20 sm:py-28 text-[#141416]"
    >
      <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 sm:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Editorial Summary + Redirect to Full /plans Page */}
          <div className="lg:col-span-4 lg:pt-2">
            <h2
              id="voli-pricing-heading"
              className="voli-heading text-4xl sm:text-[52px] text-[#141416]"
            >
              Start free,
              <br />
              ship bigger.
            </h2>

            <p className="mt-5 text-[15px] leading-[1.6] text-[#4a4a50] max-w-[300px]">
              Launch with 25 free monthly credits. Compare every tier, annual savings, and top-up
              packs on our full plans page.
            </p>

            <Link
              to="/plans"
              className="mt-7 inline-flex items-center gap-2 rounded-lg bg-[#141416] hover:bg-black px-5 py-2.5 text-xs font-semibold tracking-wide text-white transition"
            >
              <span>See all plans</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {/* Right 2-Plan Preview Cards in Top-Tabbed Matrix Style */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
            {HOME_PLANS.map((plan) => {
              const isCurrent = currentPlanId === plan.id;

              return (
                <div
                  key={plan.id}
                  className={`rounded-[20px] flex flex-col overflow-hidden transition ${
                    plan.recommended
                      ? 'bg-gradient-to-r from-[#bb112a] via-[#d91636] to-[#f43f5e] p-[1.5px] shadow-[0_20px_50px_-24px_rgba(187,17,42,0.42)]'
                      : 'bg-[#f6f5f3] border border-black/[0.08]'
                  }`}
                >
                  {/* Top Folder-Tab CTA Strip */}
                  {plan.id === 'free' ? (
                    <button
                      type="button"
                      onClick={onSelectFree}
                      className="h-[44px] w-full flex items-center justify-center gap-1.5 text-[13px] font-semibold tracking-[-0.01em] text-[#141416] hover:bg-black/[0.04] transition cursor-pointer"
                    >
                      <span>{isCurrent ? 'Current Plan · Start Building' : plan.cta}</span>
                      <ArrowRight size={14} strokeWidth={2} />
                    </button>
                  ) : (
                    <Link
                      to="/plans"
                      className="h-[44px] w-full flex items-center justify-center gap-1.5 text-[13px] font-semibold tracking-[-0.01em] text-white hover:bg-black/[0.08] transition"
                    >
                      <span>{isCurrent ? 'Manage Plan' : plan.cta}</span>
                      <ArrowRight size={14} strokeWidth={2} />
                    </Link>
                  )}

                  {/* Pure White Inner Card Body */}
                  <div
                    className={`flex-1 bg-white flex flex-col px-6 pt-6 pb-7 ${
                      plan.recommended ? 'rounded-[18.5px]' : 'rounded-t-[18px]'
                    }`}
                  >
                    <div className="pb-5 border-b border-dashed border-black/[0.12]">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="voli-heading text-[16px] text-[#141416]">
                          {plan.name}
                        </h3>
                        {plan.recommended ? (
                          <span className="rounded-md bg-rose-50 border border-rose-200/80 px-2.5 py-0.5 text-[11px] font-medium text-[#bb112a]">
                            {isCurrent ? 'Active' : 'Recommended'}
                          </span>
                        ) : isCurrent ? (
                          <span className="rounded-md bg-zinc-100 border border-black/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
                            Active
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-4 flex items-baseline gap-2">
                        <span className="voli-heading text-[40px] text-[#141416] tabular-nums">
                          ${plan.price}
                        </span>
                        <span className="text-xs font-medium text-zinc-400">
                          {plan.price === 0 ? 'per month' : 'per month · billed annually'}
                        </span>
                      </div>

                      <p className="mt-3 text-[13px] text-zinc-500 leading-snug">
                        {plan.description}
                      </p>
                    </div>

                    <ul className="pt-5 space-y-3.5 text-[13px] flex-1">
                      {plan.perks.map((perk) => (
                        <li key={perk.strong} className="flex items-center gap-2.5">
                          <span className="w-[18px] h-[18px] rounded-full bg-rose-50 text-[#c8142e] flex items-center justify-center shrink-0">
                            <Check size={11} strokeWidth={2.5} />
                          </span>
                          <span>
                            <strong className="font-semibold text-[#141416]">
                              {perk.strong}
                            </strong>{' '}
                            <span className="text-zinc-500">{perk.muted}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
