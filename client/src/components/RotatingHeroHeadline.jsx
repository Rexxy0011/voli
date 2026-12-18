import { useEffect, useState } from 'react';

const PHRASES = [
  'built faster.',
  'brought to life.',
  'ready to launch.',
  'turned into products.',
];

const TYPE_SPEED_MS = 58;
const DELETE_SPEED_MS = 34;
const HOLD_AFTER_TYPE_MS = 1900;
const PAUSE_BEFORE_NEXT_MS = 280;

export default function RotatingHeroHeadline() {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charCount, setCharCount] = useState(PHRASES[0].length);
  const [phase, setPhase] = useState('holding'); // 'typing' | 'holding' | 'deleting' | 'waiting'

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const currentPhrase = PHRASES[phraseIndex];
    let timerId;

    if (phase === 'holding') {
      timerId = window.setTimeout(() => {
        setPhase('deleting');
      }, HOLD_AFTER_TYPE_MS);
    } else if (phase === 'deleting') {
      if (charCount > 0) {
        timerId = window.setTimeout(() => {
          setCharCount((c) => c - 1);
        }, DELETE_SPEED_MS);
      } else {
        setPhase('waiting');
      }
    } else if (phase === 'waiting') {
      timerId = window.setTimeout(() => {
        setPhraseIndex((idx) => (idx + 1) % PHRASES.length);
        setPhase('typing');
      }, PAUSE_BEFORE_NEXT_MS);
    } else if (phase === 'typing') {
      if (charCount < currentPhrase.length) {
        const prevChar = currentPhrase[charCount - 1];
        const delay = prevChar === ' ' ? TYPE_SPEED_MS + 35 : TYPE_SPEED_MS;
        timerId = window.setTimeout(() => {
          setCharCount((c) => c + 1);
        }, delay);
      } else {
        setPhase('holding');
      }
    }

    return () => {
      if (timerId) window.clearTimeout(timerId);
    };
  }, [phraseIndex, charCount, phase]);

  const visibleText = PHRASES[phraseIndex].slice(0, charCount);
  const isActivelyMoving = phase === 'typing' || phase === 'deleting';

  return (
    <h1 className="voli-heading text-center text-[28px] min-[420px]:text-[34px] sm:text-5xl md:text-[58px] text-white w-full max-w-4xl">
      <span className="block">Your ideas,</span>
      <span
        className="mt-1 inline-flex items-center justify-center min-h-[1.2em] max-w-full"
        aria-live="polite"
        aria-atomic="true"
      >
        <span className="whitespace-nowrap">{visibleText}</span>
        <span
          aria-hidden="true"
          className={`inline-block w-[3px] h-[0.86em] ml-[3px] rounded-full bg-[#e11d36] align-middle ${
            isActivelyMoving ? 'opacity-100' : 'voli-caret-blink'
          }`}
        />
      </span>
    </h1>
  );
}
