import { useState } from 'react';
import { ArrowRight } from 'lucide-react';

const CAPABILITIES = [
  {
    id: 'visual-inspector',
    title: 'Visual click-to-edit inspector',
    detail:
      'Click any heading, card, or section right on the preview to rewrite text, adjust spacing or colors, or ask Voli to change just that piece without digging through files.',
    prompt:
      'Build a clean SaaS product site with clear feature cards, a monthly/annual pricing toggle, and strong typography',
  },
  {
    id: 'voice-widgets',
    title: 'Live voice co-builder & widgets',
    detail:
      'Talk through changes hands-free while you build, or drop a voice and chat helper trained on your own FAQs right into your published app.',
    prompt:
      'Build a customer support hub with searchable help docs, an interactive FAQ section, and a simple onboarding flow',
  },
  {
    id: 'version-diffs',
    title: 'Instant version history & diffs',
    detail:
      'Every edit saves a checkpoint. Open the React code, see what changed line by line, and roll back to an earlier version whenever you want.',
    prompt:
      'Build a developer docs and changelog site with a version switcher, readable code examples, and clean sidebar navigation',
  },
  {
    id: 'multipage-themes',
    title: 'Multi-page routing & themes',
    detail:
      'Add new pages and switch color palettes, fonts, and light or dark mode across the whole project in one click.',
    prompt:
      'Build a multi-page design studio site with Home, Work, About, and Contact pages plus a working light and dark mode switch',
  },
  {
    id: 'live-analytics',
    title: 'Built-in live analytics',
    detail:
      'See real visits, devices, top referrers, and voice chats right inside your Voli workspace without installing third-party tracking scripts.',
    prompt:
      'Build a product launch page with customer stories, clear pricing, and a live waitlist signup form',
  },
  {
    id: 'security-ship',
    title: 'Security scan & 1-click ship',
    detail:
      'Check your code for common security issues before launch, push your repo straight to GitHub, or put it live on Vercel in seconds.',
    prompt:
      'Build a B2B software site with a security overview, product walkthrough, and an interactive demo booking form',
  },
];

/**
 * Overlapping mashup of 6 real human-designed UI crops.
 * Hovering or clicking any capability row brings its corresponding design forward.
 */
const COLLAGE_TILES = [
  {
    id: 'version-diffs',
    src: '/showcase/collage/collage-diff.webp',
    alt: 'Code diff and activity log UI',
    pos: 'top-0 left-0 w-[61%] h-[50%] z-10',
    imgClass: 'object-cover object-left-top',
  },
  {
    id: 'live-analytics',
    src: '/showcase/collage/collage-route.webp',
    alt: 'Dark map telemetry UI',
    pos: 'top-[4%] right-0 w-[43%] h-[49%] z-[12]',
    imgClass: 'object-cover object-center',
  },
  {
    id: 'visual-inspector',
    src: '/showcase/collage/collage-crimson.jpg',
    alt: 'Bold crimson product landing page',
    pos: 'bottom-[4%] left-0 w-[45%] h-[47%] z-[15]',
    imgClass: 'object-cover object-center',
  },
  {
    id: 'multipage-themes',
    src: '/showcase/collage/collage-linear.webp',
    alt: 'Dark multi-page navigation workspace',
    pos: 'bottom-0 left-[34%] w-[31%] h-[54%] z-[20]',
    imgClass: 'object-cover object-top',
  },
  {
    id: 'voice-widgets',
    src: '/showcase/collage/collage-voice.webp',
    alt: 'Live audio transcription card UI',
    pos: 'top-[32%] right-[11%] w-[40%] h-[44%] z-[22]',
    imgClass: 'object-cover object-bottom',
  },
  {
    id: 'security-ship',
    src: '/showcase/collage/collage-cursor.webp',
    alt: 'Passed checks and merge status UI',
    pos: 'bottom-0 right-0 w-[30%] h-[48%] z-[16]',
    imgClass: 'object-cover object-top',
  },
];

function CapabilitiesCollage({ activeId, onSelect }) {
  return (
    <div
      aria-label="Collage of real human-crafted product designs"
      className="mt-10 lg:mt-12 relative w-full max-w-[445px] aspect-[445/290] select-none"
    >
      {/* Subtle top-left & bottom-right architectural corner marks */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-[7px] -left-[7px] w-[7px] h-[7px] bg-[#252525] z-30"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[7px] -right-[7px] w-[7px] h-[7px] bg-[#252525] z-30"
      />

      {COLLAGE_TILES.map((tile) => {
        const isActive = activeId === tile.id;
        const isDimmed = Boolean(activeId) && !isActive;

        return (
          <button
            key={tile.id}
            type="button"
            onClick={() => onSelect(tile.id)}
            aria-label={tile.alt}
            className={`absolute overflow-hidden bg-white transition-all duration-200 cursor-pointer focus-visible:outline-none ${
              tile.pos
            } ${
              isActive
                ? '!z-40 scale-[1.04] ring-2 ring-[#bb112a] shadow-[0_22px_45px_-14px_rgba(0,0,0,0.5)]'
                : isDimmed
                ? 'opacity-65 ring-1 ring-black/10 shadow-sm'
                : 'ring-1 ring-black/12 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.38)] hover:!z-40 hover:scale-[1.03] hover:ring-black/35'
            }`}
          >
            <img
              src={tile.src}
              alt={tile.alt}
              loading="lazy"
              decoding="async"
              draggable={false}
              className={`w-full h-full block ${tile.imgClass}`}
            />
          </button>
        );
      })}
    </div>
  );
}

export default function CapabilitiesSection({ onTryPrompt }) {
  const [expandedId, setExpandedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);

  const activeLayerId = hoveredId || expandedId;

  const toggleRow = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="capabilities"
      aria-labelledby="voli-capabilities-heading"
      className="voli-showcase-band w-full border-t border-black/[0.08] py-20 sm:py-28 text-[#141416]"
    >
      <div className="relative z-10 w-full max-w-[1200px] mx-auto px-6 sm:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
          {/* Left Column: Editorial Headline + Copy + Real Human Design Mashup */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <h2
                id="voli-capabilities-heading"
                className="voli-heading text-4xl sm:text-[46px] text-[#141416]"
              >
                Every layer built in.
                <br />
                Nothing in your way.
              </h2>

              <p className="mt-5 text-[14px] leading-[1.65] text-[#3a3a3e] max-w-[355px]">
                Go from first prompt to live product without wiring servers, hunting for plugins,
                or wrestling with deploy configs. Voli ships the whole workflow ready to run.
              </p>
            </div>

            <CapabilitiesCollage
              activeId={activeLayerId}
              onSelect={(id) => toggleRow(id)}
            />
          </div>

          {/* Right Column: 6 Crisp Architectural Hairline Rows */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="divide-y divide-[#1e1e22]">
              {CAPABILITIES.map((item) => {
                const isOpen = expandedId === item.id;
                return (
                  <div
                    key={item.id}
                    className="first:pt-0"
                    onMouseEnter={() => setHoveredId(item.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleRow(item.id)}
                      className="group w-full py-5 sm:py-[22px] flex items-center justify-between gap-6 text-left cursor-pointer focus-visible:outline-none"
                    >
                      <span className="font-display text-[21px] sm:text-[26px] font-medium tracking-[-0.025em] leading-[1.2] text-[#141416] group-hover:text-[#bb112a] transition-colors">
                        {item.title}
                      </span>

                      <span
                        className={`w-8 h-8 rounded-full border-[1.75px] flex items-center justify-center shrink-0 transition-all duration-150 ${
                          isOpen
                            ? 'bg-[#bb112a] border-[#bb112a] text-white rotate-90'
                            : 'border-[#141416] text-[#141416] group-hover:bg-[#141416] group-hover:text-white'
                        }`}
                      >
                        <ArrowRight size={15} strokeWidth={2} />
                      </span>
                    </button>

                    <div className="voli-accordion-panel" data-open={isOpen ? 'true' : 'false'}>
                      <div>
                        <div className="pb-5 pr-12 -mt-1">
                          <p className="text-[14px] leading-relaxed text-[#3a3a3e]">
                            {item.detail}
                          </p>
                          <button
                            type="button"
                            onClick={() => onTryPrompt?.(item)}
                            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#bb112a] hover:text-[#940d21] transition cursor-pointer"
                          >
                            <span>Try this in Voli</span>
                            <ArrowRight size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
