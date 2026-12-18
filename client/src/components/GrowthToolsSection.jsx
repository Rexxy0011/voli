import { ArrowUpRight } from 'lucide-react';

const GROWTH_CARDS = [
  {
    index: '01',
    titleLine1: 'Live traffic',
    titleLine2: '& analytics',
    description:
      'See real visits, devices, top referrers, and voice chats across every product you publish. Everything lives inside your workspace with no extra scripts to install.',
    cta: 'Build with analytics',
    prompt:
      'Build a product launch web app with pricing tiers, customer reviews, and a live waitlist signup form',
  },
  {
    index: '02',
    titleLine1: 'Embedded voice',
    titleLine2: 'concierge',
    description:
      'Upload your FAQs or product docs and turn on a live voice and chat assistant inside your published app so visitors get real answers anytime.',
    cta: 'Try voice concierge',
    prompt:
      'Build a SaaS customer hub with help docs, pricing FAQs, and a live voice support widget',
  },
  {
    index: '03',
    titleLine1: 'Security scans',
    titleLine2: '& 1-click ship',
    description:
      'Check for security issues before going live, set up your search titles and share previews, and push straight to GitHub or Vercel in one click.',
    cta: 'Ship with confidence',
    prompt:
      'Build a B2B software storefront with a security overview, product tour, and instant demo booking',
  },
];

export default function GrowthToolsSection({ onSelectGrowthPrompt }) {
  return (
    <section
      id="growth"
      aria-labelledby="voli-growth-heading"
      className="voli-showcase-band w-full border-t border-black/[0.08] pt-20 sm:pt-28 text-[#141416]"
    >
      {/* Top Editorial Headline Block on Warm Paper */}
      <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 sm:px-10 pb-12 sm:pb-14">
        <p className="text-[14px] sm:text-[15px] font-medium text-[#3a3a3e]">
          Built to grow after day one
        </p>

        <h2
          id="voli-growth-heading"
          className="mt-3 voli-heading text-3xl sm:text-[40px] md:text-[44px] !leading-[1.08] text-[#141416] max-w-[780px]"
        >
          Voli keeps working after you hit publish. Track visitors, answer questions, and ship updates from the same workspace.
        </h2>
      </div>

      {/* Full-Bleed Atmospheric 35mm Film-Grain Backdrop with 3 Tall Crisp Architectural Cards */}
      <div className="relative z-10 w-full overflow-hidden">
        <img
          src="/showcase/growth-backdrop.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center scale-105 pointer-events-none select-none"
        />
        {/* Subtle unifying tonal wash so cards always maintain razor-sharp contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/[0.08] via-black/[0.12] to-black/[0.18] pointer-events-none"
        />

        <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 sm:px-10 pt-10 sm:pt-14 pb-12 sm:pb-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 items-stretch">
            {GROWTH_CARDS.map((card) => (
              <button
                key={card.index}
                type="button"
                onClick={() => onSelectGrowthPrompt?.(card)}
                className="group relative bg-[#faf9f7] hover:bg-white text-left p-7 sm:p-8 min-h-[320px] sm:min-h-[370px] flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.45)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8142e]"
              >
                {/* Voli Design Tweak: razor-sharp top crimson accent rule on hover */}
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-0 right-0 h-[3px] bg-[#c8142e] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300 ease-out"
                />

                <div className="flex items-start justify-between gap-4">
                  <h3 className="voli-heading text-[22px] sm:text-[26px] !leading-[1.1] text-[#141416]">
                    {card.titleLine1}
                    <br />
                    {card.titleLine2}
                  </h3>

                  <div className="flex items-center gap-2 shrink-0 pt-0.5">
                    <span className="text-[12px] font-medium tabular-nums text-zinc-400">
                      {card.index}
                    </span>
                    <span className="w-7 h-7 rounded-full border border-black/15 group-hover:border-[#c8142e] group-hover:bg-[#c8142e] group-hover:text-white text-[#141416] flex items-center justify-center transition-colors">
                      <ArrowUpRight size={14} strokeWidth={2} />
                    </span>
                  </div>
                </div>

                <div className="mt-16 sm:mt-24 space-y-4">
                  <p className="text-[13.5px] leading-[1.6] text-[#3a3a3e]">
                    {card.description}
                  </p>

                  <div className="pt-3 border-t border-black/[0.08] flex items-center justify-between text-xs font-semibold text-[#141416] group-hover:text-[#bb112a] transition-colors">
                    <span>{card.cta}</span>
                    <ArrowUpRight
                      size={14}
                      className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
