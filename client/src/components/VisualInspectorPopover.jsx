import { useEffect, useState } from 'react';
import { Loader2, MousePointerClick, Wand2, X } from 'lucide-react';

const TEXT_COLORS = [
  { label: 'White', value: 'text-white', swatch: '#ffffff' },
  { label: 'Obsidian', value: 'text-slate-900', swatch: '#111113' },
  { label: 'Crimson', value: 'text-rose-600', swatch: '#C8142E' },
  { label: 'Emerald', value: 'text-emerald-600', swatch: '#059669' },
  { label: 'Amber', value: 'text-amber-600', swatch: '#d97706' },
  { label: 'Blue', value: 'text-sky-600', swatch: '#0284c7' },
  { label: 'Orange', value: 'text-orange-600', swatch: '#ea580c' },
];

const BG_COLORS = [
  { label: 'White', value: 'bg-white', swatch: '#ffffff' },
  { label: 'Obsidian', value: 'bg-slate-900', swatch: '#111113' },
  { label: 'Crimson', value: 'bg-rose-600', swatch: '#C8142E' },
  { label: 'Emerald', value: 'bg-emerald-600', swatch: '#059669' },
  { label: 'Amber', value: 'bg-amber-700', swatch: '#b45309' },
  { label: 'Blue', value: 'bg-sky-600', swatch: '#0284c7' },
  { label: 'Orange', value: 'bg-orange-600', swatch: '#ea580c' },
];

const FONT_SIZES = [
  { label: 'Keep', value: '' },
  { label: 'SM', value: 'text-sm' },
  { label: 'Base', value: 'text-base' },
  { label: 'XL', value: 'text-xl' },
  { label: '3XL', value: 'text-3xl' },
  { label: '5XL', value: 'text-5xl' },
];

export default function VisualInspectorPopover({
  elementInfo,
  onClose,
  onApply,
  applying,
}) {
  const [inlineText, setInlineText] = useState('');
  const [textColor, setTextColor] = useState('');
  const [bgColor, setBgColor] = useState('');
  const [fontSize, setFontSize] = useState('');
  const [targetedPrompt, setTargetedPrompt] = useState('');

  useEffect(() => {
    setInlineText(elementInfo?.text || '');
    setTextColor('');
    setBgColor('');
    setFontSize('');
    setTargetedPrompt('');
  }, [elementInfo]);

  if (!elementInfo) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onApply({
      elementInfo,
      inlineText: inlineText.trim(),
      styleTweaks: { textColor, bgColor, fontSize },
      prompt: targetedPrompt.trim() || undefined,
    });
  };

  return (
    <div className="voli-modal-enter fixed bottom-5 right-5 z-[65] w-[348px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white ring-1 ring-black/10 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.35)] overflow-hidden">
      <div className="px-4 py-3 bg-[#0c0b0f] text-white flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <MousePointerClick size={14} className="text-[#ef4460] shrink-0" />
          <span className="voli-heading text-xs text-white">Visual Inspector</span>
          <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300">
            &lt;{elementInfo.tag}&gt;
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
          aria-label="Close visual inspector"
        >
          <X size={14} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-4 text-xs bg-[#FAF9F6]">
        <div>
          <label className="block text-xs font-medium text-zinc-600 mb-1.5">Element copy</label>
          <input
            type="text"
            value={inlineText}
            onChange={(e) => setInlineText(e.target.value)}
            placeholder="Edit text..."
            className="w-full rounded-xl bg-white border border-black/[0.09] px-3 py-2 text-xs text-[#111113] focus:border-[#111113] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-xs font-medium text-zinc-600 mb-1.5">Text color</div>
            <div className="flex flex-wrap gap-1.5">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  onClick={() => setTextColor(textColor === c.value ? '' : c.value)}
                  className={`w-5 h-5 rounded-full border cursor-pointer transition ${
                    textColor === c.value
                      ? 'ring-2 ring-[#C8142E] ring-offset-1 border-[#111113]'
                      : 'border-black/15'
                  }`}
                  style={{ backgroundColor: c.swatch }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-zinc-600 mb-1.5">Background</div>
            <div className="flex flex-wrap gap-1.5">
              {BG_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  onClick={() => setBgColor(bgColor === c.value ? '' : c.value)}
                  className={`w-5 h-5 rounded-full border cursor-pointer transition ${
                    bgColor === c.value
                      ? 'ring-2 ring-[#C8142E] ring-offset-1 border-[#111113]'
                      : 'border-black/15'
                  }`}
                  style={{ backgroundColor: c.swatch }}
                />
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-zinc-600 mb-1.5">Type scale</div>
          <div className="flex flex-wrap gap-1">
            {FONT_SIZES.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setFontSize(s.value)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium border cursor-pointer transition ${
                  fontSize === s.value
                    ? 'border-[#111113] bg-[#111113] text-white'
                    : 'border-black/[0.09] bg-white text-zinc-600 hover:border-black/25'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-black/[0.07]">
          <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 mb-1.5">
            <Wand2 size={12} className="text-[#C8142E]" /> Or describe a change for Voli
          </label>
          <input
            type="text"
            value={targetedPrompt}
            onChange={(e) => setTargetedPrompt(e.target.value)}
            placeholder={`e.g. Give this <${elementInfo.tag}> more breathing room`}
            className="w-full rounded-xl bg-white border border-black/[0.09] px-3 py-2 text-xs text-[#111113] focus:border-[#111113] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={applying}
          className="w-full rounded-full bg-[#111113] hover:bg-[#C8142E] text-white py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
        >
          {applying && <Loader2 size={14} className="animate-spin" />}
          <span>{applying ? 'Applying change...' : 'Apply visual edit'}</span>
        </button>
      </form>
    </div>
  );
}
