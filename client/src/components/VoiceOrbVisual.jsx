import React from 'react';

// Bespoke organic gradient identities for each Gemini preset voice
export const VOICE_METADATA = {
  Kore: {
    name: 'Kore',
    tone: 'Firm & Clear',
    gender: 'Female',
    useCase: 'Product guide',
    accent: 'Neutral US',
    orb: 'radial-gradient(circle at 30% 30%, #f43f5e 0%, #9f1239 48%, #18181b 100%)',
    pitch: 1.04,
    rate: 0.98,
  },
  Puck: {
    name: 'Puck',
    tone: 'Upbeat & Friendly',
    gender: 'Male',
    useCase: 'Onboarding',
    accent: 'American',
    orb: 'radial-gradient(circle at 30% 30%, #fbbf24 0%, #ea580c 52%, #27272a 100%)',
    pitch: 1.08,
    rate: 1.06,
  },
  Aoede: {
    name: 'Aoede',
    tone: 'Warm & Expressive',
    gender: 'Female',
    useCase: 'Concierge',
    accent: 'Soft US',
    orb: 'radial-gradient(circle at 30% 30%, #fb7185 0%, #be123c 50%, #312e81 100%)',
    pitch: 1.12,
    rate: 0.95,
  },
  Charon: {
    name: 'Charon',
    tone: 'Calm & Steady',
    gender: 'Male',
    useCase: 'Narration',
    accent: 'Deep US',
    orb: 'radial-gradient(circle at 30% 30%, #94a3b8 0%, #334155 52%, #09090b 100%)',
    pitch: 0.84,
    rate: 0.92,
  },
  Fenrir: {
    name: 'Fenrir',
    tone: 'Energetic & Bold',
    gender: 'Male',
    useCase: 'Launch pitch',
    accent: 'Crisp US',
    orb: 'radial-gradient(circle at 30% 30%, #f97316 0%, #b91c1c 52%, #18181b 100%)',
    pitch: 0.92,
    rate: 1.07,
  },
  Leda: {
    name: 'Leda',
    tone: 'Bright & Agile',
    gender: 'Female',
    useCase: 'Support chat',
    accent: 'Light US',
    orb: 'radial-gradient(circle at 30% 30%, #38bdf8 0%, #2563eb 52%, #1e1b4b 100%)',
    pitch: 1.16,
    rate: 1.04,
  },
  Zephyr: {
    name: 'Zephyr',
    tone: 'Breezy & Natural',
    gender: 'Neutral',
    useCase: 'Conversational',
    accent: 'Modern US',
    orb: 'radial-gradient(circle at 30% 30%, #34d399 0%, #0f766e 52%, #111827 100%)',
    pitch: 1.0,
    rate: 1.0,
  },
  Orus: {
    name: 'Orus',
    tone: 'Deep & Grounded',
    gender: 'Male',
    useCase: 'Executive',
    accent: 'Warm Baritone',
    orb: 'radial-gradient(circle at 30% 30%, #a78bfa 0%, #4c1d95 50%, #09090b 100%)',
    pitch: 0.78,
    rate: 0.9,
  },
};

export function getVoiceMeta(name) {
  return VOICE_METADATA[name] || VOICE_METADATA.Kore;
}

export function VoiceSwatch({ voiceName = 'Kore', size = 24, active = false }) {
  const meta = getVoiceMeta(voiceName);
  return (
    <span
      aria-hidden="true"
      className={`inline-block rounded-full shrink-0 transition-transform duration-300 ${
        active ? 'scale-105 ring-2 ring-[#C8142E]/35 ring-offset-1' : ''
      }`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        background: meta.orb,
        boxShadow: 'inset 0 1px 3px rgba(255,255,255,0.4), 0 2px 6px rgba(0,0,0,0.16)',
      }}
    />
  );
}

/**
 * Interactive acoustic orb inspired by modern voice agent studios,
 * rendered with smooth GPU-composited radial layers.
 */
export function InteractiveVoiceOrb({
  voiceName = 'Kore',
  state = 'idle', // 'idle' | 'listening' | 'speaking' | 'thinking'
  size = 112,
  onClick,
  ariaLabel = 'Voice orb',
}) {
  const meta = getVoiceMeta(voiceName);
  const isActive = state === 'listening' || state === 'speaking' || state === 'thinking';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="relative inline-flex items-center justify-center rounded-full focus:outline-none group cursor-pointer"
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      {/* Outer acoustic halo */}
      <span
        aria-hidden="true"
        className={`absolute inset-[-14px] rounded-full transition-all duration-700 ${
          state === 'listening'
            ? 'opacity-100 scale-105 animate-ping'
            : isActive
            ? 'opacity-70 scale-100 animate-pulse'
            : 'opacity-25 scale-95 group-hover:opacity-50 group-hover:scale-100'
        }`}
        style={{
          background:
            state === 'listening'
              ? 'radial-gradient(circle, rgba(200,20,46,0.38) 0%, rgba(200,20,46,0) 70%)'
              : 'radial-gradient(circle, rgba(200,20,46,0.22) 0%, rgba(17,17,19,0) 70%)',
        }}
      />

      {/* Secondary precision ring */}
      <span
        aria-hidden="true"
        className={`absolute inset-[-4px] rounded-full border transition-all duration-500 ${
          isActive
            ? 'border-[#C8142E]/40 scale-100'
            : 'border-white/15 scale-95 group-hover:scale-100'
        }`}
      />

      {/* Core layered orb */}
      <span
        aria-hidden="true"
        className={`relative w-full h-full rounded-full overflow-hidden transition-transform duration-500 ${
          state === 'speaking'
            ? 'scale-[1.06]'
            : state === 'listening'
            ? 'scale-[1.04]'
            : 'group-hover:scale-[1.03]'
        }`}
        style={{
          background: meta.orb,
          boxShadow:
            'inset -10px -14px 28px rgba(0,0,0,0.48), inset 8px 10px 22px rgba(255,255,255,0.32), 0 18px 40px -10px rgba(0,0,0,0.55)',
        }}
      >
        {/* Inner specular sheen */}
        <span
          className="absolute inset-0 rounded-full"
          style={{
            background:
              'radial-gradient(circle at 28% 24%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.08) 38%, transparent 65%)',
          }}
        />
        {/* Rotating internal fluid shimmer */}
        <span
          className={`absolute -inset-4 rounded-full opacity-55 mix-blend-screen ${
            isActive ? 'animate-spin' : ''
          }`}
          style={{
            animationDuration: state === 'thinking' ? '3s' : '7s',
            background:
              'conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.35) 75deg, transparent 170deg, rgba(200,20,46,0.4) 260deg, transparent 360deg)',
          }}
        />
      </span>
    </button>
  );
}
