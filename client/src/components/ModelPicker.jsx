import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const PROVIDER_META = {
  openai: {
    name: 'OpenAI',
    tint: 'bg-[#111113] text-white',
    dot: 'bg-emerald-500',
  },
  gemini: {
    name: 'Google Gemini',
    tint: 'bg-[#EEF4FF] text-[#1D4ED8]',
    dot: 'bg-blue-500',
  },
  openrouter: {
    name: 'OpenRouter',
    tint: 'bg-[#FAF2F4] text-[#940D21]',
    dot: 'bg-[#C8142E]',
  },
  auto: {
    name: 'Auto',
    tint: 'bg-[#F5F4F0] text-[#141416]',
    dot: 'bg-emerald-500',
  },
};

const MODEL_DESCRIPTIONS = {
  'gpt-4o': 'Best for full apps, complex state, and layout polish',
  'gpt-4o-mini': 'Quick everyday edits and copy refinements',
  'gemini-3.5-flash-lite': 'Fast free-tier builds and quick iterations',
  'gemini-4-hydrogen': 'Deeper reasoning on Google free tier',
  'gemini-4-neon': 'High-craft code generation on Gemini paid tier',
  'gemini-4-carbon': 'Extended architecture and multi-step refactors',
  'anthropic/claude-sonnet-4': 'Strong UI craft and clean React architecture',
  'google/gemini-2.5-pro': 'Deep multi-file reasoning via OpenRouter',
  'google/gemini-2.5-flash': 'Balanced speed and cost via OpenRouter',
  'openai/gpt-4o': 'Balanced code and visual reasoning via OpenRouter',
  'deepseek/deepseek-chat-v3-0324': 'High-value coding model via OpenRouter',
};

function ProviderMark({ provider, size = 13 }) {
  if (provider === 'openai') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="8" cy="8" r="2" fill="currentColor" />
      </svg>
    );
  }
  if (provider === 'gemini') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M8 1.5C8.55 5.1 10.9 7.45 14.5 8C10.9 8.55 8.55 10.9 8 14.5C7.45 10.9 5.1 8.55 1.5 8C5.1 7.45 7.45 5.1 8 1.5Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (provider === 'openrouter') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M2.5 8H6.2L9.4 4.2H13.5M13.5 4.2L11.5 2.5M13.5 4.2L11.5 5.9M6.2 8L9.4 11.8H13.5M13.5 11.8L11.5 10.1M13.5 11.8L11.5 13.5"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return <SlidersHorizontal size={size - 1} className="shrink-0" />;
}

export default function ModelPicker({
  direction = 'up', // 'up' | 'down'
  align = 'right', // 'left' | 'right'
  variant = 'studio', // 'studio' | 'workspace'
}) {
  const {
    systemStatus,
    selectedProvider,
    setSelectedProvider,
    selectedModel,
    setSelectedModel,
  } = useAppContext();

  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const MENU_WIDTH = 312;

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const estHeight = 360;

    let left = align === 'left' ? rect.left : rect.right - MENU_WIDTH;
    left = Math.max(12, Math.min(left, vw - MENU_WIDTH - 12));

    const openUp =
      direction === 'up'
        ? rect.top > estHeight || rect.top > vh - rect.bottom
        : vh - rect.bottom < 220 && rect.top > estHeight;

    if (openUp) {
      setCoords({
        left,
        bottom: Math.max(12, vh - rect.top + 8),
        top: undefined,
        openUp: true,
      });
    } else {
      setCoords({
        left,
        top: Math.min(vh - 120, rect.bottom + 8),
        bottom: undefined,
        openUp: false,
      });
    }
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, direction, align]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const availableModels = systemStatus?.ai?.availableModels || [];
  const defaultProvider = systemStatus?.ai?.provider || 'demo';
  const defaultModelId = systemStatus?.ai?.model || '';

  const activeInfo = useMemo(() => {
    if (selectedModel !== 'auto') {
      const found = availableModels.find((m) => m.id === selectedModel);
      if (found) {
        return {
          label: found.label,
          provider: found.provider,
          isAuto: false,
        };
      }
      return {
        label: selectedModel.split('/').pop(),
        provider: selectedProvider !== 'auto' ? selectedProvider : defaultProvider,
        isAuto: false,
      };
    }

    if (systemStatus?.ai?.isDemo) {
      return { label: 'Demo Engine', provider: 'auto', isAuto: true };
    }
    const defaultMatch = availableModels.find((m) => m.id === defaultModelId);
    return {
      label: defaultMatch ? defaultMatch.label : defaultModelId.split('/').pop() || 'Auto',
      provider: defaultMatch?.provider || defaultProvider,
      isAuto: true,
    };
  }, [
    selectedModel,
    selectedProvider,
    availableModels,
    systemStatus,
    defaultProvider,
    defaultModelId,
  ]);

  const groupedProviders = useMemo(() => {
    const groups = [];
    const map = new Map();
    for (const m of availableModels) {
      if (!map.has(m.provider)) {
        const entry = { provider: m.provider, models: [] };
        map.set(m.provider, entry);
        groups.push(entry);
      }
      map.get(m.provider).models.push(m);
    }
    return groups;
  }, [availableModels]);

  const connectedCount = groupedProviders.length;

  const handleChooseAuto = () => {
    setSelectedProvider('auto');
    setSelectedModel('auto');
    setOpen(false);
  };

  const handleChooseModel = (m) => {
    setSelectedProvider(m.provider);
    setSelectedModel(m.id);
    setOpen(false);
    toast.success(`Model set to ${m.label}`);
  };

  const triggerClasses =
    variant === 'workspace'
      ? `inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
          open
            ? 'border-black/20 bg-[#F5F4F0] text-[#111113]'
            : 'border-black/[0.09] bg-white hover:bg-[#FAF9F7] text-[#141416]'
        }`
      : `inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] font-medium transition cursor-pointer max-w-[132px] ${
          open
            ? 'bg-black/[0.06] text-[#111113]'
            : 'text-zinc-600 hover:text-[#111113] hover:bg-black/[0.05]'
        }`;

  const activeMeta = PROVIDER_META[activeInfo.provider] || PROVIDER_META.auto;

  const menuPortal =
    open && coords
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            data-model-picker-menu="true"
            data-lenis-prevent
            style={{
              position: 'fixed',
              left: coords.left,
              top: coords.top,
              bottom: coords.bottom,
              width: MENU_WIDTH,
            }}
            className={`${
              coords.openUp ? 'voli-menu-up-enter' : 'voli-menu-enter'
            } rounded-2xl bg-white border border-black/[0.09] shadow-[0_22px_60px_-16px_rgba(0,0,0,0.22)] overflow-hidden z-[130] text-left`}
          >
            {availableModels.length === 0 ? (
              <div className="p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#111113]">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span>Built-in Demo Engine</span>
                </div>
                <p className="text-[11.5px] text-zinc-500 leading-relaxed">
                  Add an OpenAI or Gemini API key in server/.env to pick live models here.
                </p>
              </div>
            ) : (
              <>
                <div className="p-1.5 max-h-[340px] overflow-y-auto thin-scrollbar space-y-1.5">
                  {/* Auto Default Option */}
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedModel === 'auto'}
                    onClick={handleChooseAuto}
                    className={`w-full text-left rounded-xl px-2.5 py-2 flex items-center justify-between gap-2.5 transition cursor-pointer ${
                      selectedModel === 'auto' ? 'bg-[#F5F4F0]' : 'hover:bg-[#FAF9F7]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-[#F5F4F0] border border-black/[0.06] text-[#141416] flex items-center justify-center shrink-0">
                        <ProviderMark provider="auto" size={13} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-semibold text-[#111113] flex items-center gap-1.5">
                          <span>Auto</span>
                          <span className="rounded-md bg-black/[0.05] px-1.5 py-0.2 text-[10px] font-medium text-zinc-500">
                            {activeInfo.isAuto ? activeInfo.label : 'Default'}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          Uses your configured primary engine
                        </div>
                      </div>
                    </div>
                    {selectedModel === 'auto' && (
                      <span className="w-4 h-4 rounded-full bg-[#111113] text-white flex items-center justify-center shrink-0">
                        <Check size={10} strokeWidth={2.75} />
                      </span>
                    )}
                  </button>

                  {/* Grouped Providers */}
                  {groupedProviders.map((group) => {
                    const meta = PROVIDER_META[group.provider] || PROVIDER_META.auto;
                    return (
                      <div key={group.provider} className="pt-1">
                        <div className="px-2.5 pb-1 flex items-center justify-between text-[10.5px] font-medium text-zinc-400">
                          <span className="inline-flex items-center gap-1.5">
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            <span>{meta.name}</span>
                          </span>
                          <span>Connected</span>
                        </div>

                        <div className="space-y-0.5">
                          {group.models.map((m) => {
                            const isSelected = selectedModel === m.id;
                            const desc =
                              MODEL_DESCRIPTIONS[m.id] || 'Live code & product generation';

                            return (
                              <button
                                key={`${m.provider}-${m.id}`}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => handleChooseModel(m)}
                                className={`w-full text-left rounded-xl px-2.5 py-2 flex items-center justify-between gap-2.5 transition cursor-pointer ${
                                  isSelected ? 'bg-[#F5F4F0]' : 'hover:bg-[#FAF9F7]'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${meta.tint}`}
                                  >
                                    <ProviderMark provider={m.provider} size={13} />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[12.5px] font-semibold text-[#111113] truncate">
                                        {m.label}
                                      </span>
                                      <span className="rounded-md bg-black/[0.05] px-1.5 py-0.2 text-[10px] font-medium text-zinc-500 shrink-0">
                                        {m.badge}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                                      {desc}
                                    </div>
                                  </div>
                                </div>

                                {isSelected && (
                                  <span className="w-4 h-4 rounded-full bg-[#111113] text-white flex items-center justify-center shrink-0">
                                    <Check size={10} strokeWidth={2.75} />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quiet Connected Footer */}
                <div className="px-3.5 py-2 border-t border-black/[0.06] bg-[#FAF9F7] flex items-center justify-between text-[11px] text-zinc-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>
                      {connectedCount}{' '}
                      {connectedCount === 1 ? 'provider' : 'providers'} live
                    </span>
                  </span>
                  <span className="text-zinc-400">Switch anytime</span>
                </div>
              </>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        data-model-picker-trigger="true"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title="Choose AI model"
        className={triggerClasses}
      >
        <span
          className={`w-4 h-4 rounded-[5px] flex items-center justify-center shrink-0 ${activeMeta.tint}`}
        >
          <ProviderMark provider={activeInfo.provider} size={10} />
        </span>
        <span className="truncate">{activeInfo.label}</span>
        <ChevronDown
          size={11}
          className={`text-zinc-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#111113]' : ''
          }`}
        />
      </button>

      {menuPortal}
    </div>
  );
}
