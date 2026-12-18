import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const GAP = 0.6;

/**
 * Two precision Swiss layouts that alternate across scenes so the
 * top-edge registration squares (#252525) shift and snap just like Base44.
 * All 6 slots + 5 gaps (0.6% each) sum to exactly 100.0%.
 */
const LAYOUT_A = [
  { left: 0.0, width: 7.8, height: '75%' },
  { left: 8.4, width: 24.1, height: '100%' },
  { left: 33.1, width: 7.4, height: '87%' },
  { left: 41.1, width: 24.1, height: '100%' },
  { left: 65.8, width: 9.5, square: true },
  { left: 75.9, width: 24.1, height: '100%' },
];

const LAYOUT_B = [
  { left: 0.0, width: 7.8, height: '86%' },
  { left: 8.4, width: 24.1, height: '100%' },
  { left: 33.1, width: 9.5, square: true },
  { left: 43.2, width: 24.1, height: '100%' },
  { left: 67.9, width: 7.4, height: '76%' },
  { left: 75.9, width: 24.1, height: '100%' },
];

const SCENES = [
  {
    id: 'scene-0',
    layout: LAYOUT_A,
    items: [
      {
        id: 'cursor-mobile',
        kind: 'image',
        name: 'Cursor Mobile',
        src: '/showcase/tall-cursor.webp',
        alt: 'Cursor minimalist mobile workspace UI',
        prompt:
          'Build a clean minimalist developer workspace app with a crisp off-white canvas, high-legibility monochrome typography, live task status indicators, and a calm command bar',
      },
      {
        id: 'hot-lunch',
        kind: 'image',
        name: 'Hot Lunch',
        src: '/showcase/wide-hotlunch.jpg',
        alt: 'Hot Lunch industrial product landing page',
        prompt:
          'Build an industrial design product storefront featuring oversized off-white display typography over a metallic silver gradient backdrop with a bold crimson hero object and minimal corner navigation',
      },
      {
        id: 'linear-mobile',
        kind: 'image',
        name: 'Linear Mobile',
        src: '/showcase/tall-linear.webp',
        alt: 'Linear dark mobile issue tracker UI',
        prompt:
          'Build a precision dark-mode product engineering tracker on deep matte obsidian with crisp icon-led sidebar lists, keyboard-first hierarchy, and a floating glass bottom navigation dock',
      },
      {
        id: 'stripe-press',
        kind: 'image',
        name: 'Stripe Press',
        src: '/showcase/wide-stripe.jpg',
        alt: 'Stripe Press interactive hardcover book catalog',
        prompt:
          'Build an editorial publishing storefront with an interactive horizontal bookshelf of hardcover book titles, refined serif headlines, thin hairline dividers, and book detail drawers',
      },
      {
        id: 'tile-cobalt-globe',
        kind: 'graphic',
        name: 'Global Network',
        bg: '#3B51E5',
        glyph: 'globe',
        prompt:
          'Build a bold Swiss-style global technology landing page pairing electric cobalt accent blocks, clean geometric iconography, and sharp modernist typography on warm off-white paper',
      },
      {
        id: 'offball-25',
        kind: 'image',
        name: 'OffBall 25',
        src: '/showcase/wide-offball.jpg',
        alt: 'OffBall 25 fashion and sports editorial magazine',
        prompt:
          'Build a high-impact digital editorial magazine for sports and culture with oversized condensed display headlines, color-coded category tabs, and a modular asymmetric portrait grid',
      },
    ],
  },
  {
    id: 'scene-1',
    layout: LAYOUT_B,
    items: [
      {
        id: 'granola-notes',
        kind: 'image',
        name: 'Granola Notes',
        src: '/showcase/tall-granola.webp',
        alt: 'Granola chartreuse and cream notes mobile app',
        prompt:
          'Build an AI meeting notes web app with a fresh chartreuse-olive hero band, warm cream paper cards, classic editorial serif headlines, and live audio waveform controls',
      },
      {
        id: 'interfere-saas',
        kind: 'image',
        name: 'Interfere',
        src: '/showcase/wide-interfere.webp',
        alt: 'Interfere software reliability SaaS landing page',
        prompt:
          'Build a refined developer SaaS landing page with an airy white layout, crisp editorial serif-italic hero emphasis, interactive incident timeline preview, and live syntax-highlighted code diffs',
      },
      {
        id: 'tile-voli-crimson',
        kind: 'graphic',
        name: 'Voli Editorial',
        bg: '#BB112A',
        glyph: 'voli',
        prompt:
          'Build a sharp dark SaaS landing page built around obsidian black, crimson red focal accents, hairline borders, and Swiss editorial typography',
      },
      {
        id: 'fellowship-color',
        kind: 'image',
        name: 'Fellowship Studio',
        src: '/showcase/wide-fellowship.jpg',
        alt: 'Fellowship independent film color grading studio',
        prompt:
          'Build an independent film and color grading studio showcase with a split scrolling gallery, bold punk-editorial logotype, broadcast color-bar accents, and rich cinematic frame previews',
      },
      {
        id: 'eightsleep-mobile',
        kind: 'image',
        name: 'Eight Sleep',
        src: '/showcase/tall-eightsleep.webp',
        alt: 'Eight Sleep deep midnight hardware mobile UI',
        prompt:
          'Build a luxury connected sleep hardware showcase bathed in deep midnight navy photography, crisp geometric sans-serif headings, and interactive thermal performance telemetry',
      },
      {
        id: 'alma-suarez',
        kind: 'image',
        name: 'Alma Suarez',
        src: '/showcase/wide-alma.jpg',
        alt: 'Alma Cecilia Suarez vermilion editorial portfolio',
        prompt:
          'Build a Swiss editorial picture-editor portfolio featuring bold vermilion red display typography on stark white space, horizontal category filters, and an airy print archive grid',
      },
    ],
  },
  {
    id: 'scene-2',
    layout: LAYOUT_A,
    items: [
      {
        id: 'perplexity-mobile',
        kind: 'image',
        name: 'Perplexity',
        src: '/showcase/tall-perplexity.webp',
        alt: 'Perplexity warm dark editorial AI mobile hero',
        prompt:
          'Build an editorial AI knowledge platform combining dramatic low-key photography, warm cream serif display headlines, subtle gold highlights, and an instant cited answer bar',
      },
      {
        id: 'byob-magazine',
        kind: 'image',
        name: 'B.Y.O.B.',
        src: '/showcase/wide-byob.jpg',
        alt: 'B.Y.O.B. independent print magazine',
        prompt:
          'Build an independent print magazine website with an full-width custom wordmark in warm olive-bronze on crisp cream paper, hairline rules, and magazine issue spreads',
      },
      {
        id: 'joi-planner',
        kind: 'image',
        name: 'Joi Planner',
        src: '/showcase/tall-joi.webp',
        alt: 'Joi minimalist pastel daily planner app',
        prompt:
          'Build a joyful minimalist daily planner web app on pure white with oversized soft-pastel pill blocks, playful micro-icons, streak counters, and distraction-free timeline scheduling',
      },
      {
        id: 'lost-memories',
        kind: 'image',
        name: 'Lost Memories',
        src: '/showcase/wide-lost.jpg',
        alt: 'Lost Memories archival vintage photography gallery',
        prompt:
          'Build an archival photography museum gallery with an interactive zoom-scale slider, catalog numbers, sepia-toned deckle-edge photo prints, and location/date filter controls',
      },
      {
        id: 'tile-forest-grid',
        kind: 'graphic',
        name: 'Modular Systems',
        bg: '#134F25',
        glyph: 'modular',
        prompt:
          'Build a technical hardware engineering platform in deep forest green and stark white featuring crisp schematic line drawings, tabular specification matrices, and modular system cards',
      },
      {
        id: 'gregor-collienne',
        kind: 'image',
        name: 'Gregor Collienne',
        src: '/showcase/wide-gregor.webp',
        alt: 'Gregor Collienne art direction portfolio',
        prompt:
          'Build a luxury art-direction and photography portfolio with centered bold grotesque wordmark typography surrounded by floating asymmetric editorial photography on warm gallery white',
      },
    ],
  },
  {
    id: 'scene-3',
    layout: LAYOUT_B,
    items: [
      {
        id: 'flighty-mobile',
        kind: 'image',
        name: 'Flighty',
        src: '/showcase/tall-flighty.webp',
        alt: 'Flighty obsidian and violet live flight tracker',
        prompt:
          'Build a real-time aviation and travel dashboard on dark obsidian with topographic route contours, electric violet accents, live gate telemetry cards, and Apple-grade spatial clarity',
      },
      {
        id: 'berry-reader',
        kind: 'image',
        name: 'Berry Reader',
        src: '/showcase/wide-berry.jpg',
        alt: 'Berry calm sage minimalist hardware landing page',
        prompt:
          'Build a serene minimalist consumer hardware website featuring soft dappled sunlight shadows over warm sage-grey paper, delicate editorial serif headlines, and a floating pill navbar',
      },
      {
        id: 'tile-obsidian-voli',
        kind: 'graphic',
        name: 'Obsidian Studio',
        bg: '#111114',
        glyph: 'voli',
        prompt:
          'Build a monochrome obsidian design studio portfolio with clean light grids, stark white editorial typography, generous negative space, and surgical hover states',
      },
      {
        id: 'meech-editorial',
        kind: 'image',
        name: 'Meech213',
        src: '/showcase/wide-meech.webp',
        alt: 'Meech213 fashion magazine cover collage',
        prompt:
          'Build a contemporary fashion photography and editorial showcase with angled magazine cover spreads, airy off-white canvas, and an interactive radial dial navigation at the bottom',
      },
      {
        id: 'orb-social',
        kind: 'image',
        name: 'Orb Social',
        src: '/showcase/tall-orb.webp',
        alt: 'Orb photography and cobalt circles app',
        prompt:
          'Build an creative community app layering monochrome landscape grain photography with glowing cobalt circular focal accents and stark Swiss micro-typography',
      },
      {
        id: 'harry-atkins',
        kind: 'image',
        name: 'Harry Atkins',
        src: '/showcase/wide-harry.webp',
        alt: 'Harry Atkins Swiss-grid developer portfolio index',
        prompt:
          'Build a Swiss-grid independent creative developer portfolio with oversized grotesque initials, clean four-column numbered project index cards, and light/dark/monochrome mode toggles',
      },
    ],
  },
];

// Guaranteed non-overlapping left-to-right stagger wave timings (ms)
const WAVE_TIMINGS = [
  { gone: 0, enter: 80, settle: 250 },
  { gone: 85, enter: 165, settle: 335 },
  { gone: 170, enter: 255, settle: 425 },
  { gone: 245, enter: 335, settle: 505 },
  { gone: 320, enter: 410, settle: 580 },
  { gone: 400, enter: 485, settle: 655 },
];

const HOLD_INTERVAL_MS = 2400;

function GraphicTile({ item }) {
  return (
    <div
      className="voli-tile-grain relative w-full h-full flex items-center justify-center overflow-hidden"
      style={{ backgroundColor: item.bg }}
    >
      {item.glyph === 'globe' && (
        <svg
          viewBox="0 0 64 64"
          className="w-[54%] h-[54%] text-white/75"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
          aria-hidden="true"
        >
          <circle cx="32" cy="32" r="24" />
          <ellipse cx="32" cy="32" rx="11.5" ry="24" />
          <line x1="8" y1="32" x2="56" y2="32" />
          <line x1="32" y1="8" x2="32" y2="56" />
        </svg>
      )}

      {item.glyph === 'voli' && (
        <img
          src="/voli-mark-light.png"
          alt="Voli emblem"
          draggable={false}
          className="w-[52%] h-[52%] object-contain opacity-95"
        />
      )}

      {item.glyph === 'modular' && (
        <svg
          viewBox="0 0 64 64"
          className="w-[52%] h-[52%] text-white/80"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.8"
          aria-hidden="true"
        >
          <rect x="10" y="10" width="19" height="19" />
          <rect x="35" y="10" width="19" height="19" />
          <rect x="10" y="35" width="19" height="19" />
          <circle cx="44.5" cy="44.5" r="9.5" />
        </svg>
      )}
    </div>
  );
}

export default function DesignTemplatesShowcase({ onSelectTemplate }) {
  const [slotStates, setSlotStates] = useState(() =>
    Array.from({ length: 6 }, () => ({ sceneIdx: 0, phase: 'hold', flipKey: 0 }))
  );
  const [activeScene, setActiveScene] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const activeSceneRef = useRef(0);
  const isPausedRef = useRef(false);
  const isTransitioningRef = useRef(false);
  const timersRef = useRef([]);

  // Preload all 20 local human design screenshots once so scene cuts never flash or stall
  useEffect(() => {
    SCENES.forEach((scene) => {
      scene.items.forEach((item) => {
        if (item.kind === 'image' && item.src) {
          const img = new window.Image();
          img.src = item.src;
        }
      });
    });
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const triggerWave = () => {
      if (isPausedRef.current || isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      const nextScene = (activeSceneRef.current + 1) % SCENES.length;
      activeSceneRef.current = nextScene;
      setActiveScene(nextScene);

      WAVE_TIMINGS.forEach((timing, slotIndex) => {
        const tGone = window.setTimeout(() => {
          setSlotStates((prev) =>
            prev.map((s, idx) => (idx === slotIndex ? { ...s, phase: 'gone' } : s))
          );
        }, timing.gone);

        const tEnter = window.setTimeout(() => {
          setSlotStates((prev) =>
            prev.map((s, idx) =>
              idx === slotIndex
                ? { sceneIdx: nextScene, phase: 'enter', flipKey: s.flipKey + 1 }
                : s
            )
          );
        }, timing.enter);

        const tSettle = window.setTimeout(() => {
          setSlotStates((prev) =>
            prev.map((s, idx) => (idx === slotIndex ? { ...s, phase: 'hold' } : s))
          );
          if (slotIndex === WAVE_TIMINGS.length - 1) {
            isTransitioningRef.current = false;
          }
        }, timing.settle);

        timersRef.current.push(tGone, tEnter, tSettle);
      });
    };

    const intervalId = window.setInterval(triggerWave, HOLD_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      isTransitioningRef.current = false;
    };
  }, []);

  const handleMouseEnter = () => {
    isPausedRef.current = true;
    setIsPaused(true);
  };

  const handleMouseLeave = () => {
    isPausedRef.current = false;
    setIsPaused(false);
  };

  // Derive the 7 crisp #252525 top-edge registration squares from current per-slot geometry
  const pins = [
    { id: 'pin-start', left: -GAP, phase: 'hold', flipKey: 0 },
    ...slotStates.slice(0, 5).map((slotState, idx) => {
      const box = SCENES[slotState.sceneIdx].layout[idx];
      return {
        id: `pin-gap-${idx}`,
        left: box.left + box.width,
        phase: slotState.phase,
        flipKey: slotState.flipKey,
      };
    }),
    { id: 'pin-end', left: 100, phase: 'hold', flipKey: 0 },
  ];

  return (
    <section
      id="showcase"
      aria-label="Design showcase"
      data-showcase-strip="base44-flip"
      data-scene={activeScene}
      data-paused={isPaused ? 'true' : 'false'}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="voli-showcase-band w-full border-t border-black/[0.08] py-8 sm:py-11 overflow-x-auto no-scrollbar select-none"
    >
      <div className="relative z-10 w-full min-w-[1040px] max-w-[1860px] mx-auto px-5 sm:px-7">
        {/* Aspect-locked architectural stage matching 16:10 desktop screenshots */}
        <div className="relative w-full aspect-[1920/292]">
          {/* 7 crisp #252525 top-edge registration squares kissing each slot gap */}
          {pins.map((pin) => (
            <span
              key={pin.id}
              aria-hidden="true"
              className={`pointer-events-none absolute top-0 block aspect-square bg-[#252525] -translate-y-full ${
                pin.phase === 'gone'
                  ? 'opacity-0'
                  : pin.phase === 'enter'
                  ? 'voli-cut-marker-enter'
                  : ''
              }`}
              style={{
                left: `${pin.left}%`,
                width: `${GAP}%`,
              }}
            />
          ))}

          {/* 6 flush-top real human design slots with ragged bottom heights */}
          {slotStates.map((slotState, idx) => {
            const scene = SCENES[slotState.sceneIdx];
            const box = scene.layout[idx];
            const item = scene.items[idx];
            const isGone = slotState.phase === 'gone';
            const isEntering = slotState.phase === 'enter';

            return (
              <button
                key={`slot-${idx}`}
                type="button"
                aria-label={`Use ${item.name} design inspiration`}
                onClick={() => onSelectTemplate?.(item)}
                className={`group absolute top-0 overflow-hidden bg-white ring-1 ring-black/[0.07] hover:ring-black/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#bb112a] cursor-pointer text-left ${
                  isGone ? 'opacity-0' : isEntering ? 'voli-cut-enter' : ''
                } ${box.square ? 'aspect-square' : ''}`}
                style={{
                  left: `${box.left}%`,
                  width: `${box.width}%`,
                  height: box.square ? undefined : box.height,
                }}
              >
                {item.kind === 'image' ? (
                  <img
                    src={item.src}
                    alt={item.alt}
                    loading="eager"
                    decoding="async"
                    draggable={false}
                    className="w-full h-full object-cover object-top block"
                  />
                ) : (
                  <GraphicTile item={item} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimal centered action pill to browse the full reusable templates directory */}
      <div className="relative z-10 mt-7 flex justify-center px-5">
        <Link
          to="/templates"
          className="inline-flex items-center gap-2 rounded-full bg-[#141416] hover:bg-[#c8142e] text-white px-5 py-2 text-xs font-semibold tracking-wide shadow-sm transition-colors"
        >
          <span>View templates</span>
          <ArrowRight size={13} />
        </Link>
      </div>
    </section>
  );
}
