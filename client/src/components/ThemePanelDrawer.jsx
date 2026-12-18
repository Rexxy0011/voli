import { useEffect, useState } from 'react';
import { Check, Loader2, Moon, Sun, X } from 'lucide-react';

const PALETTES = [
  { id: 'rose', label: 'Crimson', hex: '#C8142E' },
  { id: 'indigo', label: 'Indigo', hex: '#4f46e5' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'amber', label: 'Amber', hex: '#b45309' },
  { id: 'orange', label: 'Burnt Orange', hex: '#ea580c' },
  { id: 'violet', label: 'Violet', hex: '#7c3aed' },
  { id: 'sky', label: 'Sky Blue', hex: '#0284c7' },
  { id: 'teal', label: 'Teal', hex: '#0d9488' },
];

const FONTS = [
  { id: 'Plus Jakarta Sans', sample: 'Modern geometric sans' },
  { id: 'Inter', sample: 'Crisp interface body' },
  { id: 'Space Grotesk', sample: 'Architectural tech display' },
  { id: 'Playfair Display', sample: 'Editorial serif headlines' },
  { id: 'DM Sans', sample: 'Clean studio minimalist' },
  { id: 'Outfit', sample: 'Warm brand display' },
];

const RADII = [
  { id: 'sharp', label: 'Sharp (4px)' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'pill', label: 'Pill' },
];

export default function ThemePanelDrawer({ open, onClose, project, onApplyTheme, applying }) {
  const [primaryColor, setPrimaryColor] = useState('rose');
  const [font, setFont] = useState('Plus Jakarta Sans');
  const [darkMode, setDarkMode] = useState(false);
  const [radius, setRadius] = useState('rounded');

  useEffect(() => {
    if (project?.theme) {
      setPrimaryColor(project.theme.primaryColor || 'rose');
      setFont(project.theme.font || 'Plus Jakarta Sans');
      setDarkMode(Boolean(project.theme.darkMode));
      setRadius(project.theme.radius || 'rounded');
    }
  }, [project?.theme, open]);

  if (!open) return null;

  const handleApply = async () => {
    await onApplyTheme({ primaryColor, font, darkMode, radius });
  };

  return (
    <div
      className="voli-backdrop-enter fixed inset-0 z-[70] flex justify-end bg-black/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="voli-drawer-enter w-full max-w-[400px] bg-[#FAF9F6] h-full shadow-2xl border-l border-black/10 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Obsidian Header */}
        <div className="px-5 py-4 bg-[#0c0b0f] text-white flex items-start justify-between gap-3 shrink-0">
          <div>
            <h3 className="voli-heading text-[15px] text-white">Theme &amp; Styling</h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              Update palette, typography, surface mode, and corners across your app
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
            aria-label="Close theme drawer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6 thin-scrollbar">
          {/* Accent Palette */}
          <div>
            <div className="text-xs font-medium text-zinc-600 mb-2.5">Brand accent</div>
            <div className="grid grid-cols-2 gap-2">
              {PALETTES.map((p) => {
                const active = primaryColor === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPrimaryColor(p.id)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'border-[#111113] bg-white text-[#111113] shadow-2xs'
                        : 'border-black/[0.08] bg-white text-zinc-700 hover:border-black/20'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: p.hex }}
                      />
                      <span>{p.label}</span>
                    </span>
                    {active && <Check size={13} className="text-[#111113]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Surface Appearance */}
          <div>
            <div className="text-xs font-medium text-zinc-600 mb-2.5">Surface mode</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDarkMode(false)}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition cursor-pointer ${
                  !darkMode
                    ? 'border-[#111113] bg-[#111113] text-white'
                    : 'border-black/[0.08] bg-white text-zinc-700 hover:border-black/20'
                }`}
              >
                <Sun size={13} /> Light
              </button>
              <button
                type="button"
                onClick={() => setDarkMode(true)}
                className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition cursor-pointer ${
                  darkMode
                    ? 'border-[#111113] bg-[#111113] text-white'
                    : 'border-black/[0.08] bg-white text-zinc-700 hover:border-black/20'
                }`}
              >
                <Moon size={13} /> Dark
              </button>
            </div>
          </div>

          {/* Typography */}
          <div>
            <div className="text-xs font-medium text-zinc-600 mb-2.5">Typography</div>
            <div className="rounded-xl bg-white border border-black/[0.08] divide-y divide-black/[0.06] overflow-hidden">
              {FONTS.map((f) => {
                const active = font === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFont(f.id)}
                    className={`w-full text-left px-3.5 py-2.5 transition cursor-pointer flex items-center justify-between ${
                      active ? 'bg-[#FAF9F6]' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#111113]">{f.id}</div>
                      <div className="text-[11px] text-zinc-500">{f.sample}</div>
                    </div>
                    {active && <Check size={14} className="text-[#C8142E]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Geometry */}
          <div>
            <div className="text-xs font-medium text-zinc-600 mb-2.5">Corner style</div>
            <div className="grid grid-cols-3 gap-2">
              {RADII.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRadius(r.id)}
                  className={`rounded-xl border py-2 px-2 text-xs font-medium transition cursor-pointer ${
                    radius === r.id
                      ? 'border-[#111113] bg-[#111113] text-white'
                      : 'border-black/[0.08] bg-white text-zinc-700 hover:border-black/20'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-black/[0.08] bg-white">
          <button
            type="button"
            disabled={applying}
            onClick={handleApply}
            className="w-full rounded-full bg-[#111113] hover:bg-[#C8142E] text-white py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            {applying && <Loader2 size={14} className="animate-spin" />}
            <span>{applying ? 'Applying theme...' : 'Apply theme across site'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
