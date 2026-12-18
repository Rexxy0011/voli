import { ArrowRight } from 'lucide-react';

const SENDOFF_SLOTS = [
  {
    id: 'ui-dashboard',
    kind: 'image',
    src: '/showcase/sendoff/sendoff-ui.webp',
    alt: 'Real software workspace and code diff interface',
    left: 1.1,
    width: 29.8,
    height: '80%',
    imgClass: 'object-cover object-left-top',
  },
  {
    id: 'voli-mark',
    kind: 'mark',
    alt: 'Voli emblem',
    left: 32.0,
    width: 11.9,
    square: true,
  },
  {
    id: 'editorial-portrait',
    kind: 'image',
    src: '/showcase/sendoff/sendoff-portrait.jpg',
    alt: 'Editorial studio portrait of a product builder',
    left: 45.0,
    width: 22.3,
    height: '98%',
    imgClass: 'object-cover object-top',
  },
  {
    id: 'audio-ui',
    kind: 'image',
    src: '/showcase/sendoff/sendoff-audio.webp',
    alt: 'Real chartreuse live voice and notes mobile app',
    left: 68.4,
    width: 10.2,
    height: '82%',
    imgClass: 'object-cover object-center',
  },
  {
    id: 'candid-makers',
    kind: 'image',
    src: '/showcase/sendoff/sendoff-candid.jpg',
    alt: 'Builders collaborating around laptops in sunlit loft',
    left: 79.7,
    width: 19.2,
    height: '98%',
    imgClass: 'object-cover object-center',
  },
];

const PIN_POSITIONS = [0.0, 30.9, 43.9, 67.3, 78.6, 98.9];

export default function ClosingCtaSection({ onStartBuilding }) {
  return (
    <section
      aria-labelledby="voli-closing-cta-heading"
      className="voli-sendoff-canvas w-full overflow-hidden py-16 sm:py-20 md:py-24 px-5 select-none"
    >
      <div className="relative z-10 w-full max-w-[660px] mx-auto flex flex-col items-center gap-9 sm:gap-11">
        {/* Monumental Two-Line Centered Poster Headline */}
        <h2
          id="voli-closing-cta-heading"
          className="voli-heading text-center text-[#eeeceb] text-[42px] sm:text-[66px] md:text-[82px] !leading-[0.94] !tracking-[-0.04em]"
        >
          Your turn.
          <br />
          Build it with Voli.
        </h2>

        {/* 5-Item Flush-Top Real UI & Editorial Photography Strip with 6 Corner Registration Pins */}
        <div
          role="img"
          aria-label="Collage of real product interfaces and editorial studio photography"
          className="relative w-full aspect-[906/242] mt-1"
        >
          {PIN_POSITIONS.map((leftPct, idx) => (
            <span
              key={`sendoff-pin-${idx}`}
              aria-hidden="true"
              className="pointer-events-none absolute top-0 block aspect-square bg-[#1e1e24] -translate-y-full"
              style={{ left: `${leftPct}%`, width: '1.1%' }}
            />
          ))}

          {SENDOFF_SLOTS.map((slot) => (
            <div
              key={slot.id}
              className={`absolute top-0 overflow-hidden bg-[#eeeceb] ${
                slot.square ? 'aspect-square flex items-center justify-center p-2.5 sm:p-3' : ''
              }`}
              style={{
                left: `${slot.left}%`,
                width: `${slot.width}%`,
                height: slot.square ? undefined : slot.height,
              }}
            >
              {slot.kind === 'mark' ? (
                <img
                  src="/voli-mark-dark.png"
                  alt={slot.alt}
                  draggable={false}
                  className="w-[74%] h-[74%] object-contain"
                />
              ) : (
                <img
                  src={slot.src}
                  alt={slot.alt}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className={`w-full h-full block ${slot.imgClass}`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Oversized Typographic CTA with Protruding Circular Slide-Through Arrow & Underline Sweep */}
        <button
          type="button"
          onClick={onStartBuilding}
          className="group relative inline-flex items-center text-[#eeeceb] ml-7 sm:ml-10 pb-2 cursor-pointer focus-visible:outline-none"
        >
          <span
            aria-hidden="true"
            className="absolute right-full mr-3 sm:mr-5 w-9 h-9 sm:w-12 sm:h-12 md:w-[54px] md:h-[54px] rounded-full border-[2px] sm:border-[2.5px] border-[#eeeceb] overflow-hidden flex items-center justify-center"
          >
            <ArrowRight
              strokeWidth={2.2}
              className="w-4 h-4 sm:w-6 sm:h-6 transition-transform duration-300 ease-out group-hover:translate-x-[150%]"
            />
            <ArrowRight
              strokeWidth={2.2}
              className="w-4 h-4 sm:w-6 sm:h-6 absolute -translate-x-[150%] transition-transform duration-300 ease-out group-hover:translate-x-0"
            />
          </span>

          <span className="voli-heading voli-sendoff-underline text-[38px] sm:text-[62px] md:text-[78px] !leading-[0.94] !tracking-[-0.04em]">
            Start building
          </span>
        </button>
      </div>
    </section>
  );
}
