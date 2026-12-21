import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Check,
  Code2,
  Copy,
  Loader2,
  Moon,
  Palette,
  RotateCcw,
  Shuffle,
  Sliders,
  Sun,
  X,
} from 'lucide-react';

const STUDIO_PRESETS = [
  {
    id: 'voli-editorial',
    name: 'Voli Editorial',
    note: 'Warm paper, obsidian ink, crimson accent',
    primaryColor: 'rose',
    accentHex: '#C8142E',
    canvasHex: '#FAF9F6',
    surfaceHex: '#FFFFFF',
    inkHex: '#111113',
    mutedHex: '#52525B',
    darkMode: false,
    headingFont: 'Plus Jakarta Sans',
    bodyFont: 'Inter',
    radiusPx: 14,
    surfaceStyle: 'hairline',
    density: 'balanced',
  },
  {
    id: 'espresso-atelier',
    name: 'Espresso Atelier',
    note: 'Warm dark canvas with italic serif contrast',
    primaryColor: 'rose',
    accentHex: '#D43B3B',
    canvasHex: '#141210',
    surfaceHex: '#1C1917',
    inkHex: '#F4F1EC',
    mutedHex: '#A69F97',
    darkMode: true,
    headingFont: 'Instrument Serif',
    bodyFont: 'Plus Jakarta Sans',
    radiusPx: 16,
    surfaceStyle: 'hairline',
    density: 'editorial',
  },
  {
    id: 'linear-carbon',
    name: 'Carbon Ops',
    note: 'High-contrast dark SaaS surfaces and crisp grid',
    primaryColor: 'indigo',
    accentHex: '#6366F1',
    canvasHex: '#0B0C0F',
    surfaceHex: '#14161D',
    inkHex: '#F4F4F6',
    mutedHex: '#94A3B8',
    darkMode: true,
    headingFont: 'Inter',
    bodyFont: 'Inter',
    radiusPx: 10,
    surfaceStyle: 'glass',
    density: 'compact',
  },
  {
    id: 'swiss-archive',
    name: 'Swiss Archive',
    note: 'Gallery white, sharp corners, vermilion pop',
    primaryColor: 'orange',
    accentHex: '#EA580C',
    canvasHex: '#FFFFFF',
    surfaceHex: '#F4F4F5',
    inkHex: '#09090B',
    mutedHex: '#52525B',
    darkMode: false,
    headingFont: 'Space Grotesk',
    bodyFont: 'Inter',
    radiusPx: 4,
    surfaceStyle: 'hairline',
    density: 'compact',
  },
  {
    id: 'botanical-studio',
    name: 'Botanical Serif',
    note: 'Soft alabaster, deep pine ink, emerald accent',
    primaryColor: 'emerald',
    accentHex: '#059669',
    canvasHex: '#F6F7F4',
    surfaceHex: '#FFFFFF',
    inkHex: '#14261C',
    mutedHex: '#4B5E53',
    darkMode: false,
    headingFont: 'Playfair Display',
    bodyFont: 'DM Sans',
    radiusPx: 16,
    surfaceStyle: 'elevated',
    density: 'editorial',
  },
  {
    id: 'sandstone-luxury',
    name: 'Sandstone Calm',
    note: 'Cream stone paper, warm umber, ochre accent',
    primaryColor: 'amber',
    accentHex: '#B45309',
    canvasHex: '#FBF8F3',
    surfaceHex: '#FFFFFF',
    inkHex: '#231F1B',
    mutedHex: '#6B6258',
    darkMode: false,
    headingFont: 'Instrument Serif',
    bodyFont: 'DM Sans',
    radiusPx: 18,
    surfaceStyle: 'elevated',
    density: 'balanced',
  },
];

const ACCENT_SWATCHES = [
  { id: 'rose', label: 'Crimson', hex: '#C8142E' },
  { id: 'indigo', label: 'Indigo', hex: '#4F46E5' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'amber', label: 'Ochre', hex: '#B45309' },
  { id: 'orange', label: 'Vermilion', hex: '#EA580C' },
  { id: 'violet', label: 'Violet', hex: '#7C3AED' },
  { id: 'sky', label: 'Cobalt', hex: '#0284C7' },
  { id: 'teal', label: 'Teal', hex: '#0D9488' },
];

const HEADING_FONTS = [
  { id: 'Plus Jakarta Sans', category: 'Geometric Sans' },
  { id: 'Instrument Serif', category: 'Editorial Serif' },
  { id: 'Space Grotesk', category: 'Technical Display' },
  { id: 'Playfair Display', category: 'Classic Serif' },
  { id: 'Syne', category: 'Studio Display' },
  { id: 'DM Sans', category: 'Minimal Sans' },
  { id: 'Outfit', category: 'Warm Sans' },
  { id: 'Inter', category: 'Swiss Neo-Grotesque' },
];

const BODY_FONTS = [
  { id: 'Inter', category: 'UI Standard' },
  { id: 'Plus Jakarta Sans', category: 'Clean Geometric' },
  { id: 'DM Sans', category: 'Editorial Sans' },
  { id: 'IBM Plex Sans', category: 'Technical Crisp' },
  { id: 'Outfit', category: 'Soft Modern' },
];

const SURFACE_STYLES = [
  { id: 'hairline', label: 'Hairline', hint: '1px crisp borders' },
  { id: 'elevated', label: 'Elevated', hint: 'Soft ambient depth' },
  { id: 'glass', label: 'Glass', hint: 'Translucent blur' },
];

const DENSITIES = [
  { id: 'compact', label: 'Compact' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'editorial', label: 'Editorial' },
];

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (clean.length !== 6) return { r: 17, g: 17, b: 19 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const chan = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

function nearestTailwindAccent(hex) {
  const target = hexToRgb(hex);
  let best = ACCENT_SWATCHES[0];
  let minDist = Infinity;
  for (const sw of ACCENT_SWATCHES) {
    const c = hexToRgb(sw.hex);
    const dist = (c.r - target.r) ** 2 + (c.g - target.g) ** 2 + (c.b - target.b) ** 2;
    if (dist < minDist) {
      minDist = dist;
      best = sw;
    }
  }
  return best.id;
}

function getThemeFromProject(project) {
  const t = project?.theme || {};
  const isDark = Boolean(t.darkMode);
  const primaryColor = t.primaryColor || 'rose';
  const matchedSwatch = ACCENT_SWATCHES.find((s) => s.id === primaryColor);
  const radiusPx =
    typeof t.radiusPx === 'number'
      ? t.radiusPx
      : t.radius === 'sharp'
      ? 4
      : t.radius === 'pill'
      ? 24
      : 14;
  return {
    preset: t.preset || '',
    presetName: t.presetName || '',
    primaryColor,
    accentHex: t.accentHex || matchedSwatch?.hex || '#C8142E',
    canvasHex: t.canvasHex || (isDark ? '#141210' : '#FAF9F6'),
    surfaceHex: t.surfaceHex || (isDark ? '#1C1917' : '#FFFFFF'),
    inkHex: t.inkHex || (isDark ? '#F4F1EC' : '#111113'),
    mutedHex: t.mutedHex || (isDark ? '#A69F97' : '#52525B'),
    darkMode: isDark,
    headingFont: t.headingFont || t.font || 'Plus Jakarta Sans',
    bodyFont: t.bodyFont || 'Inter',
    radiusPx,
    surfaceStyle: t.surfaceStyle || 'hairline',
    density: t.density || 'balanced',
  };
}

export default function ThemePanelDrawer({ open, onClose, project, onApplyTheme, applying }) {
  const [tab, setTab] = useState('presets'); // 'presets' | 'tokens' | 'css'
  const [draft, setDraft] = useState(() => getThemeFromProject(project));
  const [copiedCss, setCopiedCss] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(getThemeFromProject(project));
    }
  }, [project?.theme, open]);

  // Lazy-load Google Fonts only when the Theme Studio opens so font previews render accurately
  useEffect(() => {
    if (!open) return;
    if (document.getElementById('voli-theme-studio-fonts')) return;
    const link = document.createElement('link');
    link.id = 'voli-theme-studio-fonts';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=Outfit:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;1,400&family=Space+Grotesk:wght@500;600;700&family=Syne:wght@600;700&display=swap';
    document.head.appendChild(link);
  }, [open]);

  const ratio = useMemo(
    () => contrastRatio(draft.inkHex, draft.canvasHex),
    [draft.inkHex, draft.canvasHex]
  );

  const contrastGrade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'Low';
  const accentTextOnBtn = useMemo(
    () => (contrastRatio('#FFFFFF', draft.accentHex) >= 4.2 ? '#FFFFFF' : '#111113'),
    [draft.accentHex]
  );

  const cssTokensText = useMemo(() => {
    const headingFallback =
      draft.headingFont === 'Instrument Serif' || draft.headingFont === 'Playfair Display'
        ? 'Georgia, serif'
        : 'sans-serif';
    return `:root {
  --voli-canvas: ${draft.canvasHex};
  --voli-surface: ${draft.surfaceHex};
  --voli-ink: ${draft.inkHex};
  --voli-muted: ${draft.mutedHex};
  --voli-accent: ${draft.accentHex};
  --voli-radius: ${draft.radiusPx}px;
  --voli-surface-style: ${draft.surfaceStyle};
  --voli-density: ${draft.density};
  --voli-font-heading: '${draft.headingFont}', ${headingFallback};
  --voli-font-body: '${draft.bodyFont}', sans-serif;
}`;
  }, [draft]);

  if (!open) return null;

  const updateDraft = (patch) => {
    setDraft((prev) => ({
      ...prev,
      ...patch,
      preset: patch.preset !== undefined ? patch.preset : '',
      presetName: patch.presetName !== undefined ? patch.presetName : '',
    }));
  };

  const handleSelectPreset = (p) => {
    setDraft({
      preset: p.id,
      presetName: p.name,
      primaryColor: p.primaryColor,
      accentHex: p.accentHex,
      canvasHex: p.canvasHex,
      surfaceHex: p.surfaceHex,
      inkHex: p.inkHex,
      mutedHex: p.mutedHex,
      darkMode: p.darkMode,
      headingFont: p.headingFont,
      bodyFont: p.bodyFont,
      radiusPx: p.radiusPx,
      surfaceStyle: p.surfaceStyle,
      density: p.density,
    });
  };

  const handleSurfaceToggle = (nextDark) => {
    if (nextDark === draft.darkMode) return;
    updateDraft({
      darkMode: nextDark,
      canvasHex: nextDark ? '#141210' : '#FAF9F6',
      surfaceHex: nextDark ? '#1C1917' : '#FFFFFF',
      inkHex: nextDark ? '#F4F1EC' : '#111113',
      mutedHex: nextDark ? '#A69F97' : '#52525B',
    });
  };

  const handleShuffle = () => {
    const others = STUDIO_PRESETS.filter((p) => p.id !== draft.preset);
    const pick = others[Math.floor(Math.random() * others.length)] || STUDIO_PRESETS[0];
    handleSelectPreset(pick);
  };

  const handleCopyTokens = async () => {
    try {
      await navigator.clipboard.writeText(cssTokensText);
      setCopiedCss(true);
      toast.success('CSS design tokens copied.');
      setTimeout(() => setCopiedCss(false), 1800);
    } catch {
      toast.error('Could not copy CSS tokens.');
    }
  };

  const handleApply = async () => {
    const radiusMode = draft.radiusPx <= 5 ? 'sharp' : draft.radiusPx >= 20 ? 'pill' : 'rounded';
    await onApplyTheme({
      ...draft,
      font: draft.headingFont,
      radius: radiusMode,
    });
  };

  const previewHeadingStyle = {
    fontFamily: `'${draft.headingFont}', ${
      draft.headingFont === 'Instrument Serif' || draft.headingFont === 'Playfair Display'
        ? 'Georgia, serif'
        : 'sans-serif'
    }`,
    color: draft.inkHex,
  };

  const previewBodyStyle = {
    fontFamily: `'${draft.bodyFont}', sans-serif`,
  };

  const previewCardShadow =
    draft.surfaceStyle === 'elevated'
      ? draft.darkMode
        ? '0 14px 32px -12px rgba(0,0,0,0.75)'
        : '0 14px 30px -14px rgba(15,23,42,0.16)'
      : 'none';

  return (
    <div
      className="voli-backdrop-enter fixed inset-0 z-[70] flex justify-end bg-black/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="voli-drawer-enter w-full max-w-[440px] bg-[#F5F4F0] h-full shadow-2xl border-l border-black/10 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Obsidian Studio Header */}
        <div className="px-5 py-4 bg-[#0c0b0f] text-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="voli-heading text-[15px] text-white">Design System</h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Curated presets, typography pairing, surface tokens, and live preview
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
              aria-label="Close design system drawer"
            >
              <X size={16} />
            </button>
          </div>

          {/* 3-Tab Studio Rail */}
          <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-white/[0.06] p-1 border border-white/[0.08]">
            {[
              { id: 'presets', label: 'Presets', icon: Palette },
              { id: 'tokens', label: 'Tokens', icon: Sliders },
              { id: 'css', label: 'CSS', icon: Code2 },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition cursor-pointer ${
                  tab === id
                    ? 'bg-white text-[#0c0b0f] shadow-xs'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon size={13} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Live Mini Specimen Card (always visible at top of scroll body) */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 thin-scrollbar">
          <div
            className="rounded-2xl border p-4 transition-all duration-200"
            style={{
              backgroundColor: draft.canvasHex,
              borderColor: draft.darkMode ? 'rgba(255,255,255,0.12)' : 'rgba(17,17,19,0.1)',
              ...previewBodyStyle,
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: draft.accentHex }}
                />
                <span className="text-[11px] font-medium" style={{ color: draft.mutedHex }}>
                  {draft.presetName || 'Custom system'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums"
                  style={{
                    backgroundColor: draft.darkMode
                      ? 'rgba(255,255,255,0.08)'
                      : 'rgba(17,17,19,0.06)',
                    color: draft.inkHex,
                  }}
                >
                  {ratio.toFixed(1)}:1 {contrastGrade}
                </span>
                <button
                  type="button"
                  onClick={() => handleSurfaceToggle(!draft.darkMode)}
                  title={draft.darkMode ? 'Switch to light canvas' : 'Switch to dark canvas'}
                  className="p-1 rounded-full transition cursor-pointer"
                  style={{
                    backgroundColor: draft.darkMode
                      ? 'rgba(255,255,255,0.08)'
                      : 'rgba(17,17,19,0.06)',
                    color: draft.inkHex,
                  }}
                >
                  {draft.darkMode ? <Sun size={12} /> : <Moon size={12} />}
                </button>
                <button
                  type="button"
                  onClick={handleShuffle}
                  title="Shuffle studio direction"
                  className="p-1 rounded-full transition cursor-pointer"
                  style={{
                    backgroundColor: draft.darkMode
                      ? 'rgba(255,255,255,0.08)'
                      : 'rgba(17,17,19,0.06)',
                    color: draft.inkHex,
                  }}
                >
                  <Shuffle size={12} />
                </button>
              </div>
            </div>

            <div
              className="border p-3.5 transition-all duration-200"
              style={{
                backgroundColor:
                  draft.surfaceStyle === 'glass'
                    ? draft.darkMode
                      ? 'rgba(255,255,255,0.06)'
                      : 'rgba(255,255,255,0.75)'
                    : draft.surfaceHex,
                borderColor: draft.darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(17,17,19,0.08)',
                borderRadius: `${draft.radiusPx}px`,
                boxShadow: previewCardShadow,
              }}
            >
              <div
                className="text-[19px] leading-tight font-semibold tracking-tight"
                style={previewHeadingStyle}
              >
                {project?.title || 'Editorial Workspace'}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed" style={{ color: draft.mutedHex }}>
                {draft.headingFont} paired with {draft.bodyFont} · {draft.radiusPx}px corners
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span
                  className="inline-flex items-center px-3 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: draft.accentHex,
                    color: accentTextOnBtn,
                    borderRadius: `${draft.radiusPx >= 20 ? 9999 : Math.max(4, Math.round(draft.radiusPx * 0.85))}px`,
                  }}
                >
                  Primary action
                </span>
                <span
                  className="inline-flex items-center px-3 py-1 text-[11px] font-medium border"
                  style={{
                    color: draft.inkHex,
                    borderColor: draft.darkMode ? 'rgba(255,255,255,0.16)' : 'rgba(17,17,19,0.14)',
                    borderRadius: `${draft.radiusPx >= 20 ? 9999 : Math.max(4, Math.round(draft.radiusPx * 0.85))}px`,
                  }}
                >
                  Secondary
                </span>
              </div>
            </div>
          </div>

          {/* TAB 1: CURATED STUDIO PRESETS */}
          {tab === 'presets' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#111113]">Studio directions</span>
                <span className="text-[11px] text-zinc-500">1-click palette + typography</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {STUDIO_PRESETS.map((p) => {
                  const active = draft.preset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPreset(p)}
                      className={`group text-left rounded-2xl border p-3 transition cursor-pointer ${
                        active
                          ? 'border-[#111113] bg-white shadow-sm ring-1 ring-[#111113]/10'
                          : 'border-black/[0.08] bg-white hover:border-black/20'
                      }`}
                    >
                      {/* Mini visual canvas swatch */}
                      <div
                        className="h-14 rounded-xl border p-2.5 flex items-end justify-between mb-2.5 overflow-hidden"
                        style={{
                          backgroundColor: p.canvasHex,
                          borderColor: p.darkMode
                            ? 'rgba(255,255,255,0.12)'
                            : 'rgba(17,17,19,0.08)',
                        }}
                      >
                        <span
                          className="text-lg leading-none font-semibold"
                          style={{
                            fontFamily: `'${p.headingFont}', ${
                              p.headingFont === 'Instrument Serif' ||
                              p.headingFont === 'Playfair Display'
                                ? 'Georgia, serif'
                                : 'sans-serif'
                            }`,
                            color: p.inkHex,
                          }}
                        >
                          Aa
                        </span>
                        <div className="flex items-center gap-1">
                          <span
                            className="w-3 h-3 rounded-full border border-black/10"
                            style={{ backgroundColor: p.surfaceHex }}
                          />
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: p.accentHex }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[#111113] truncate">
                          {p.name}
                        </span>
                        {active && <Check size={13} className="text-[#C8142E] shrink-0" />}
                      </div>
                      <p className="mt-0.5 text-[11px] text-zinc-500 line-clamp-1">
                        {p.headingFont}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: FINE-GRAINED TOKENS */}
          {tab === 'tokens' && (
            <div className="space-y-5">
              {/* Surface Mode + Custom Palette */}
              <div className="rounded-2xl bg-white border border-black/[0.08] p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111113]">Colors &amp; surface</span>
                  <div className="inline-flex rounded-lg bg-[#F5F4F0] p-0.5 border border-black/[0.06]">
                    <button
                      type="button"
                      onClick={() => handleSurfaceToggle(false)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                        !draft.darkMode ? 'bg-white text-[#111113] shadow-2xs' : 'text-zinc-500'
                      }`}
                    >
                      <Sun size={11} /> Light
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSurfaceToggle(true)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                        draft.darkMode ? 'bg-[#111113] text-white shadow-2xs' : 'text-zinc-500'
                      }`}
                    >
                      <Moon size={11} /> Dark
                    </button>
                  </div>
                </div>

                {/* Compact Swatch Row */}
                <div className="flex items-center justify-between gap-1.5">
                  {ACCENT_SWATCHES.map((sw) => {
                    const active = draft.accentHex.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        title={sw.label}
                        onClick={() =>
                          updateDraft({ primaryColor: sw.id, accentHex: sw.hex })
                        }
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer ${
                          active ? 'ring-2 ring-offset-2 ring-[#111113]' : 'hover:scale-110'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      >
                        {active && <Check size={12} className="text-white" strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Hex Inputs */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {[
                    { key: 'accentHex', label: 'Accent' },
                    { key: 'canvasHex', label: 'Canvas' },
                    { key: 'surfaceHex', label: 'Surface' },
                  ].map(({ key, label }) => (
                    <label
                      key={key}
                      className="rounded-xl bg-[#FAF9F6] border border-black/[0.08] px-2.5 py-2 flex flex-col gap-1 cursor-pointer"
                    >
                      <span className="text-[10px] font-medium text-zinc-500">{label}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={draft[key]}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            if (key === 'accentHex') {
                              updateDraft({
                                accentHex: val,
                                primaryColor: nearestTailwindAccent(val),
                              });
                            } else {
                              updateDraft({ [key]: val });
                            }
                          }}
                          className="w-4 h-4 rounded border-0 p-0 bg-transparent cursor-pointer shrink-0"
                        />
                        <span className="text-[11px] font-mono text-[#111113] truncate">
                          {draft[key].toUpperCase()}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Typography Pairing */}
              <div className="rounded-2xl bg-white border border-black/[0.08] p-4 space-y-3">
                <span className="text-xs font-semibold text-[#111113] block">
                  Typography pairing
                </span>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <div className="text-[11px] text-zinc-500 mb-1.5">Headings</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {HEADING_FONTS.map((f) => {
                        const active = draft.headingFont === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => updateDraft({ headingFont: f.id })}
                            className={`text-left rounded-xl border px-3 py-2 transition cursor-pointer ${
                              active
                                ? 'border-[#111113] bg-[#FAF9F6]'
                                : 'border-black/[0.07] hover:border-black/20'
                            }`}
                          >
                            <div
                              className="text-xs font-semibold text-[#111113] truncate"
                              style={{
                                fontFamily: `'${f.id}', ${
                                  f.id === 'Instrument Serif' || f.id === 'Playfair Display'
                                    ? 'Georgia, serif'
                                    : 'sans-serif'
                                }`,
                              }}
                            >
                              {f.id}
                            </div>
                            <div className="text-[10px] text-zinc-500 truncate">{f.category}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] text-zinc-500 mb-1.5">Body copy</div>
                    <div className="flex flex-wrap gap-1.5">
                      {BODY_FONTS.map((f) => {
                        const active = draft.bodyFont === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => updateDraft({ bodyFont: f.id })}
                            className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition cursor-pointer ${
                              active
                                ? 'border-[#111113] bg-[#111113] text-white'
                                : 'border-black/[0.08] bg-[#FAF9F6] text-zinc-700 hover:border-black/25'
                            }`}
                            style={{ fontFamily: `'${f.id}', sans-serif` }}
                          >
                            {f.id}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Geometry, Surface Style & Density */}
              <div className="rounded-2xl bg-white border border-black/[0.08] p-4 space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#111113]">Corner radius</span>
                    <span className="text-[11px] font-mono text-zinc-600 tabular-nums">
                      {draft.radiusPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={2}
                    value={draft.radiusPx}
                    onChange={(e) => updateDraft({ radiusPx: Number(e.target.value) })}
                    className="w-full accent-[#111113] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
                    <span>Sharp 0px</span>
                    <span>Crisp 8px</span>
                    <span>Soft 16px</span>
                    <span>Pill 24px</span>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-[#111113] mb-2">Card depth</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SURFACE_STYLES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => updateDraft({ surfaceStyle: s.id })}
                        className={`rounded-xl border p-2 text-left transition cursor-pointer ${
                          draft.surfaceStyle === s.id
                            ? 'border-[#111113] bg-[#111113] text-white'
                            : 'border-black/[0.08] bg-[#FAF9F6] text-zinc-700 hover:border-black/20'
                        }`}
                      >
                        <div className="text-[11px] font-semibold">{s.label}</div>
                        <div
                          className={`text-[10px] mt-0.5 ${
                            draft.surfaceStyle === s.id ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          {s.hint}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-[#111113] mb-2">Spacing rhythm</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DENSITIES.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => updateDraft({ density: d.id })}
                        className={`rounded-xl border py-2 text-xs font-medium transition cursor-pointer ${
                          draft.density === d.id
                            ? 'border-[#111113] bg-[#111113] text-white'
                            : 'border-black/[0.08] bg-[#FAF9F6] text-zinc-700 hover:border-black/20'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: GENERATED CSS DESIGN TOKENS */}
          {tab === 'css' && (
            <div className="rounded-2xl bg-[#111113] text-zinc-100 border border-black/15 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-300">/styles.css tokens</span>
                <button
                  type="button"
                  onClick={handleCopyTokens}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] px-2.5 py-1 text-[11px] font-medium text-white transition cursor-pointer"
                >
                  {copiedCss ? (
                    <Check size={12} className="text-emerald-400" />
                  ) : (
                    <Copy size={12} />
                  )}
                  <span>{copiedCss ? 'Copied' : 'Copy CSS'}</span>
                </button>
              </div>
              <pre className="p-4 text-[11px] leading-relaxed font-mono text-zinc-200 overflow-x-auto">
                {cssTokensText}
              </pre>
            </div>
          )}
        </div>

        {/* Sticky Studio Footer */}
        <div className="p-4 border-t border-black/[0.08] bg-white flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={applying}
            onClick={() => setDraft(getThemeFromProject(project))}
            title="Reset unsaved changes"
            className="inline-flex items-center justify-center rounded-full border border-black/[0.1] bg-[#FAF9F6] hover:bg-zinc-100 text-zinc-700 px-3.5 py-2.5 text-xs font-medium gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={applying}
            onClick={handleApply}
            className="flex-1 rounded-full bg-[#111113] hover:bg-[#C8142E] text-white py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            {applying && <Loader2 size={14} className="animate-spin" />}
            <span>{applying ? 'Applying design system...' : 'Apply design system'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
