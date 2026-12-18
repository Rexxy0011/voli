import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import * as ReactDOMClient from 'react-dom/client';
import * as LucideIcons from 'lucide-react';
import { transform } from 'sucrase';
import { AlertTriangle, Loader2, RefreshCw, Wrench } from 'lucide-react';
import { normalizeProjectFiles } from '../utils/sandpackUtils';

const LUCIDE_CASE_MAP = Object.fromEntries(
  Object.entries(LucideIcons).map(([k, v]) => [k.toLowerCase(), v])
);

const SafeLucide = new Proxy(
  { __esModule: true, default: LucideIcons, ...LucideIcons },
  {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof prop === 'string') {
        const ci = LUCIDE_CASE_MAP[prop.toLowerCase()];
        if (ci) return ci;
        if (/^[A-Z]/.test(prop)) {
          return LucideIcons.Layers;
        }
      }
      return undefined;
    },
  }
);

const COMMON_UNIMPORTED_ICONS = [
  'Twitter',
  'Github',
  'GitHub',
  'Linkedin',
  'LinkedIn',
  'Mail',
  'Globe',
  'ArrowRight',
  'ArrowUpRight',
  'ExternalLink',
  'Check',
  'Copy',
  'X',
  'Calendar',
  'Clock',
  'Star',
  'Heart',
  'Menu',
  'Search',
  'Plus',
  'ChevronRight',
  'ChevronDown',
  'MapPin',
  'Phone',
  'Send',
  'User',
  'Users',
  'Briefcase',
  'Code',
  'Layers',
  'Zap',
  'Shield',
  'Award',
  'BookOpen',
  'FileText',
];

const SafeReact = { __esModule: true, default: React, ...React };
const SafeReactDOM = { __esModule: true, default: ReactDOMClient, ...ReactDOMClient };

function simpleClsx(...args) {
  const out = [];
  for (const a of args) {
    if (!a) continue;
    if (typeof a === 'string' || typeof a === 'number') out.push(String(a));
    else if (Array.isArray(a)) out.push(simpleClsx(...a));
    else if (typeof a === 'object') {
      for (const [k, v] of Object.entries(a)) {
        if (v) out.push(k);
      }
    }
  }
  return out.filter(Boolean).join(' ');
}

const MOTION_SKIP_PROPS = new Set([
  'initial',
  'animate',
  'exit',
  'transition',
  'variants',
  'whileHover',
  'whileTap',
  'whileInView',
  'viewport',
  'layout',
  'layoutId',
  'drag',
  'dragConstraints',
]);

const SafeMotionProxy = new Proxy(
  {},
  {
    get(_target, tag) {
      if (typeof tag !== 'string') return undefined;
      return React.forwardRef(function MotionShim(props, ref) {
        const cleanProps = {};
        for (const [k, v] of Object.entries(props || {})) {
          if (!MOTION_SKIP_PROPS.has(k)) cleanProps[k] = v;
        }
        return React.createElement(tag, { ...cleanProps, ref });
      });
    },
  }
);

const SafeFramerMotion = {
  __esModule: true,
  motion: SafeMotionProxy,
  AnimatePresence: ({ children }) => React.createElement(React.Fragment, null, children),
  useScroll: () => ({ scrollYProgress: 0, scrollY: 0 }),
  useTransform: (_v, _in, out) => (Array.isArray(out) ? out[0] : 0),
  useInView: () => true,
};

// Lightweight working react-hot-toast shim for generated apps inside preview
const previewToastListeners = new Set();
function emitPreviewToast(message, kind = 'info') {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const item = { id, message: String(message || ''), kind };
  previewToastListeners.forEach((fn) => fn(item));
  return id;
}
const safeToastFn = Object.assign((msg) => emitPreviewToast(msg, 'info'), {
  success: (msg) => emitPreviewToast(msg, 'success'),
  error: (msg) => emitPreviewToast(msg, 'error'),
  loading: (msg) => emitPreviewToast(msg, 'info'),
  dismiss: () => {},
});
function SafeToaster() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const onItem = (item) => {
      setItems((prev) => [...prev.slice(-3), item]);
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== item.id));
      }, 3200);
    };
    previewToastListeners.add(onItem);
    return () => previewToastListeners.delete(onItem);
  }, []);
  if (items.length === 0) return null;
  return React.createElement(
    'div',
    {
      style: {
        position: 'fixed',
        bottom: 20,
        right: 20,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 8,
        pointerEvents: 'none',
      },
    },
    items.map((t) =>
      React.createElement(
        'div',
        {
          key: t.id,
          style: {
            background: t.kind === 'error' ? '#7f1d1d' : '#111113',
            color: '#ffffff',
            padding: '10px 16px',
            borderRadius: 12,
            fontSize: 13,
            fontWeight: 500,
            boxShadow: '0 12px 30px -8px rgba(0,0,0,0.35)',
            border: '1px solid rgba(255,255,255,0.12)',
          },
        },
        t.message
      )
    )
  );
}
const SafeReactHotToast = {
  __esModule: true,
  default: safeToastFn,
  toast: safeToastFn,
  Toaster: SafeToaster,
};

function resolveRelativePath(fromFile, specifier) {
  if (specifier.startsWith('/')) return specifier;
  const fromParts = fromFile.split('/').filter(Boolean);
  fromParts.pop();
  const specParts = specifier.split('/');
  for (const part of specParts) {
    if (!part || part === '.') continue;
    if (part === '..') fromParts.pop();
    else fromParts.push(part);
  }
  return `/${fromParts.join('/')}`;
}

function findMatchingFile(files, resolvedPath) {
  const candidates = [
    resolvedPath,
    `${resolvedPath}.js`,
    `${resolvedPath}.jsx`,
    `${resolvedPath}.ts`,
    `${resolvedPath}.tsx`,
    `${resolvedPath}/index.js`,
    `${resolvedPath}/index.jsx`,
    `${resolvedPath}/index.ts`,
    `${resolvedPath}/index.tsx`,
  ];
  for (const candidate of candidates) {
    if (Object.prototype.hasOwnProperty.call(files, candidate)) {
      return candidate;
    }
  }
  return null;
}

function compileUserApp(rawFiles) {
  const files = normalizeProjectFiles(rawFiles);
  const cssChunks = [];

  for (const [filePath, code] of Object.entries(files)) {
    if (filePath.endsWith('.css')) {
      cssChunks.push(code);
    }
  }

  const entryPath = findMatchingFile(files, '/App') || findMatchingFile(files, '/src/App');
  if (!entryPath) {
    throw new Error('Entry file /App.js not found.');
  }

  const moduleCache = {};

  function executeModule(filePath) {
    if (moduleCache[filePath]) {
      return moduleCache[filePath].exports;
    }

    const source = files[filePath];
    if (typeof source !== 'string') {
      throw new Error(`File not found: ${filePath}`);
    }

    const mod = { exports: {} };
    moduleCache[filePath] = mod;

    let compiled;
    try {
      compiled = transform(source, {
        transforms: ['typescript', 'jsx', 'imports'],
        jsxRuntime: 'classic',
        production: true,
        filePath,
      }).code;
    } catch (err) {
      throw new Error(`Syntax error in ${filePath}: ${err.message}`);
    }

    const localRequire = (specifier) => {
      if (specifier === 'react') return SafeReact;
      if (specifier === 'react-dom' || specifier === 'react-dom/client') return SafeReactDOM;
      if (specifier === 'lucide-react') return SafeLucide;
      if (specifier === 'clsx' || specifier === 'classnames') {
        return { __esModule: true, default: simpleClsx, clsx: simpleClsx };
      }
      if (specifier === 'tailwind-merge') {
        return { __esModule: true, default: simpleClsx, twMerge: simpleClsx };
      }
      if (specifier === 'framer-motion' || specifier === 'motion/react') {
        return SafeFramerMotion;
      }
      if (specifier === 'react-hot-toast') {
        return SafeReactHotToast;
      }
      if (specifier.endsWith('.css')) return {};

      if (specifier.startsWith('.') || specifier.startsWith('/')) {
        const resolved = resolveRelativePath(filePath, specifier);
        const match = findMatchingFile(files, resolved);
        if (match) {
          return executeModule(match);
        }
        throw new Error(`Cannot resolve import "${specifier}" from "${filePath}"`);
      }

      return {};
    };

    // Auto-bind common Lucide icons and helpers if an LLM forgot to add them to its import line
    const importBlock = (source.match(/^\s*import\s[\s\S]*?from\s*['"][^'"]+['"];?/gm) || []).join('\n');
    const fallbackNames = [];
    const fallbackVals = [];
    const autoHelpers = {
      clsx: simpleClsx,
      cn: simpleClsx,
      twMerge: simpleClsx,
      toast: safeToastFn,
      Toaster: SafeToaster,
      motion: SafeMotionProxy,
      AnimatePresence: SafeFramerMotion.AnimatePresence,
      useState: React.useState,
      useEffect: React.useEffect,
      useRef: React.useRef,
      useMemo: React.useMemo,
      useCallback: React.useCallback,
    };
    for (const [helperName, helperVal] of Object.entries(autoHelpers)) {
      const usedRegex = new RegExp(`\\b${helperName}\\b`);
      const localDeclRegex = new RegExp(`\\b(?:function|const|let|var|class)\\s+${helperName}\\b`);
      if (
        usedRegex.test(source) &&
        !usedRegex.test(importBlock) &&
        !localDeclRegex.test(source)
      ) {
        fallbackNames.push(helperName);
        fallbackVals.push(helperVal);
      }
    }
    for (const iconName of COMMON_UNIMPORTED_ICONS) {
      const usedRegex = new RegExp(`\\b${iconName}\\b`);
      const importedRegex = new RegExp(`\\b${iconName}\\b`);
      const localDeclRegex = new RegExp(`\\b(?:function|const|let|var|class)\\s+${iconName}\\b`);
      if (
        usedRegex.test(source) &&
        !importedRegex.test(importBlock) &&
        !localDeclRegex.test(source) &&
        !fallbackNames.includes(iconName)
      ) {
        fallbackNames.push(iconName);
        fallbackVals.push(SafeLucide[iconName]);
      }
    }

    const fn = new Function(
      'require',
      'module',
      'exports',
      'React',
      ...fallbackNames,
      compiled
    );
    fn(localRequire, mod, mod.exports, React, ...fallbackVals);
    return mod.exports;
  }

  const entryExports = executeModule(entryPath);
  const AppComponent = entryExports?.default || entryExports;

  if (typeof AppComponent !== 'function') {
    throw new Error('/App.js must have a default React component export.');
  }

  return {
    AppComponent,
    cssText: cssChunks.join('\n\n'),
  };
}

class PreviewErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    if (typeof this.props.onRuntimeError === 'function') {
      this.props.onRuntimeError(error?.message || String(error));
    }
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
      if (typeof this.props.onRuntimeError === 'function') {
        this.props.onRuntimeError(null);
      }
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            padding: '28px',
            fontFamily: 'Inter, system-ui, sans-serif',
            background: '#fff5f5',
            color: '#991b1b',
            minHeight: '100vh',
          }}
        >
          <div style={{ maxWidth: '640px', margin: '48px auto 0' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '8px' }}>
              Runtime Preview Error
            </h2>
            <pre
              style={{
                background: '#ffffff',
                border: '1px solid #fecaca',
                borderRadius: '10px',
                padding: '14px',
                fontSize: '12px',
                whiteSpace: 'pre-wrap',
                overflowX: 'auto',
              }}
            >
              {this.state.error.message || String(this.state.error)}
            </pre>
            <p style={{ fontSize: '12px', color: '#7f1d1d', marginTop: '12px' }}>
              Click &quot;Fix with AI&quot; above to automatically diagnose and repair this error.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const FALLBACK_VERIFIED_PHOTOS = [
  'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1545235617-9465d2a55698?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1200&q=80',
];

function scopeUserCssToBaseLayer(rawCss = '') {
  if (!rawCss || !rawCss.trim()) return '';
  if (rawCss.includes('@layer ')) return rawCss;
  const imports = [];
  const withoutImports = rawCss.replace(/@import\s+[^;]+;/g, (match) => {
    imports.push(match);
    return '';
  });
  const trimmedBody = withoutImports.trim();
  if (!trimmedBody) return imports.join('\n');
  // Wrapping user base CSS inside @layer base guarantees Tailwind v4 utilities always win
  return `${imports.join('\n')}\n@layer base {\n${trimmedBody}\n}`;
}

function pickFallbackPhoto(seed = '') {
  let hash = 0;
  const s = String(seed || 'voli');
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_VERIFIED_PHOTOS[hash % FALLBACK_VERIFIED_PHOTOS.length];
}

function buildIframeSrcDoc(origin) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <script src="${origin}/tailwind-browser.js"></script>
    <style id="builder-user-css"></style>
    <style id="builder-inspector-css">
      body {
        position: relative;
        min-height: 100vh;
      }
      .__builder_hover__ {
        outline: 2px dashed #bb112a !important;
        outline-offset: 2px !important;
        cursor: crosshair !important;
      }
      .__builder_selected__ {
        outline: 2px solid #dc2626 !important;
        outline-offset: 2px !important;
      }
      .__voli_pin_hover__ {
        outline: 1.5px solid rgba(200, 20, 46, 0.85) !important;
        outline-offset: 3px !important;
        box-shadow: 0 0 0 4px rgba(200, 20, 46, 0.08) !important;
        cursor: crosshair !important;
      }
      @keyframes voliPinPulse {
        0% { box-shadow: 0 0 0 0 rgba(200, 20, 46, 0.45), 0 10px 24px -4px rgba(12, 11, 15, 0.4); }
        70% { box-shadow: 0 0 0 14px rgba(200, 20, 46, 0), 0 10px 24px -4px rgba(12, 11, 15, 0.4); }
        100% { box-shadow: 0 0 0 0 rgba(200, 20, 46, 0), 0 10px 24px -4px rgba(12, 11, 15, 0.4); }
      }
      @keyframes voliPinPulseGreen {
        0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.42), 0 10px 24px -4px rgba(12, 11, 15, 0.35); }
        70% { box-shadow: 0 0 0 14px rgba(16, 185, 129, 0), 0 10px 24px -4px rgba(12, 11, 15, 0.35); }
        100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0), 0 10px 24px -4px rgba(12, 11, 15, 0.35); }
      }
      .voli-pin-marker {
        position: absolute;
        transform: translate(-50%, -100%);
        pointer-events: auto;
        width: 30px;
        height: 30px;
        border-radius: 15px 15px 15px 3px;
        border: 2px solid rgba(255, 255, 255, 0.96);
        color: #ffffff;
        font-family: Inter, system-ui, -apple-system, sans-serif;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: -0.02em;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 10px 24px -4px rgba(12, 11, 15, 0.42), 0 2px 6px rgba(12, 11, 15, 0.22);
        transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.18s ease, opacity 0.18s ease;
        user-select: none;
        padding: 0;
        backdrop-filter: blur(6px);
      }
      .voli-pin-marker:hover {
        transform: translate(-50%, -108%) scale(1.1);
        z-index: 50;
      }
      .voli-pin-marker.is-active {
        transform: translate(-50%, -112%) scale(1.16);
        animation: voliPinPulse 1.6s ease-out infinite;
        z-index: 60;
      }
      .voli-pin-marker.is-resolved.is-active {
        animation: voliPinPulseGreen 1.6s ease-out infinite;
      }
      .voli-pin-marker.is-draft {
        background: #0c0b0f;
        border-color: #ffffff;
        animation: voliPinPulse 1.25s ease-out infinite;
        z-index: 70;
      }
      .voli-pin-tooltip {
        position: absolute;
        left: 50%;
        bottom: calc(100% + 10px);
        transform: translateX(-50%) translateY(4px);
        background: rgba(12, 11, 15, 0.96);
        color: #f4f4f5;
        border: 1px solid rgba(255, 255, 255, 0.12);
        font-family: Inter, system-ui, -apple-system, sans-serif;
        font-size: 11px;
        font-weight: 500;
        line-height: 1.4;
        padding: 7px 11px;
        border-radius: 10px;
        white-space: nowrap;
        max-width: 260px;
        overflow: hidden;
        text-overflow: ellipsis;
        box-shadow: 0 14px 32px -4px rgba(0, 0, 0, 0.42);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.16s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .voli-pin-marker:hover .voli-pin-tooltip {
        opacity: 1;
        transform: translateX(-50%) translateY(0);
      }
    </style>
  </head>
  <body style="margin:0;background:#ffffff;">
    <div id="preview-root"></div>
    <div id="voli-pins-layer" style="position:absolute;top:0;left:0;right:0;min-height:100%;pointer-events:none;z-index:2147483000;"></div>
  </body>
</html>`;
}

function createVoliDbBridge(projectId) {
  const base = projectId ? `/api/project/public/${encodeURIComponent(projectId)}/data` : '';
  return {
    async list(collection) {
      if (!base) return [];
      const res = await fetch(`${base}/${encodeURIComponent(collection)}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.records) ? data.records : [];
    },
    async create(collection, record) {
      if (!base) return { id: String(Date.now()), ...(record || {}) };
      const res = await fetch(`${base}/${encodeURIComponent(collection)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record || {}),
      });
      if (!res.ok) throw new Error('Could not save record');
      const data = await res.json();
      return data.record;
    },
    async update(collection, id, patch) {
      if (!base) return { id, ...(patch || {}) };
      const res = await fetch(
        `${base}/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch || {}),
        }
      );
      if (!res.ok) throw new Error('Could not update record');
      const data = await res.json();
      return data.record;
    },
    async remove(collection, id) {
      if (!base) return true;
      const res = await fetch(
        `${base}/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      return res.ok;
    },
  };
}

export default function LivePreviewFrame({
  projectId = '',
  integrations = null,
  files,
  title = 'Product Preview',
  showRefreshButton = false,
  selectMode = false,
  onElementSelect,
  activePage = 'home',
  onAutoFixError,
  fixingError = false,
  reviewPinMode = false,
  reviewPins = [],
  showReviewPins = false,
  activePinId = null,
  draftPin = null,
  onPlaceReviewPin,
  onSelectReviewPin,
}) {
  const iframeRef = useRef(null);
  const rootRef = useRef(null);
  const [iframeReady, setIframeReady] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [runtimeError, setRuntimeError] = useState(null);
  const srcDoc = useMemo(() => buildIframeSrcDoc(window.location.origin), []);

  // Expose Voli Built-in App Data & Integrations bridge to compiled app components
  useEffect(() => {
    const dbBridge = createVoliDbBridge(projectId);
    const pubIntegrations = integrations
      ? {
          supabaseUrl: integrations.supabaseUrl || '',
          supabaseAnonKey: integrations.supabaseAnonKey || '',
          stripePaymentLink: integrations.stripePaymentLink || '',
          customWebhookUrl: integrations.customWebhookUrl || '',
        }
      : {};
    window.__VOLI_DB__ = dbBridge;
    window.__VOLI_INTEGRATIONS__ = pubIntegrations;
    const win = iframeRef.current?.contentWindow;
    if (win) {
      try {
        win.__VOLI_DB__ = dbBridge;
        win.__VOLI_INTEGRATIONS__ = pubIntegrations;
      } catch {
        // ignore cross-origin edge
      }
    }
  }, [projectId, integrations, iframeReady]);

  const compilation = useMemo(() => {
    try {
      const result = compileUserApp(files);
      return { ...result, error: null };
    } catch (err) {
      return { AppComponent: null, cssText: '', error: err };
    }
  }, [files]);

  useEffect(() => {
    setRuntimeError(null);
  }, [files]);

  // Clean up previous React root asynchronously to avoid React unmount-during-render warnings
  useEffect(() => {
    return () => {
      const rootToUnmount = rootRef.current;
      rootRef.current = null;
      if (rootToUnmount) {
        setTimeout(() => {
          try {
            rootToUnmount.unmount();
          } catch {
            // ignore unmount race
          }
        }, 0);
      }
    };
  }, [reloadNonce]);

  // Mount & update compiled React app directly inside same-origin iframe
  useEffect(() => {
    if (!iframeReady) return;
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    if (!doc) return;

    const styleEl = doc.getElementById('builder-user-css');
    const safeCss = scopeUserCssToBaseLayer(compilation.cssText || '');
    if (styleEl && styleEl.textContent !== safeCss) {
      styleEl.textContent = safeCss;
    }

    const mountNode = doc.getElementById('preview-root');
    if (!mountNode) return;

    if (!rootRef.current) {
      rootRef.current = ReactDOMClient.createRoot(mountNode);
    }

    if (compilation.error) {
      rootRef.current.render(
        <div
          style={{
            padding: '28px',
            fontFamily: 'Inter, system-ui, sans-serif',
            background: '#fff5f5',
            color: '#991b1b',
            minHeight: '100vh',
          }}
        >
          <div style={{ maxWidth: '640px', margin: '48px auto 0' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '8px' }}>
              Code Compile Error
            </h2>
            <pre
              style={{
                background: '#ffffff',
                border: '1px solid #fecaca',
                borderRadius: '10px',
                padding: '14px',
                fontSize: '12px',
                whiteSpace: 'pre-wrap',
              }}
            >
              {compilation.error.message}
            </pre>
            <p style={{ fontSize: '12px', color: '#7f1d1d', marginTop: '12px' }}>
              Use the &quot;Fix with AI&quot; button above to patch this automatically.
            </p>
          </div>
        </div>
      );
      return;
    }

    const AppComp = compilation.AppComponent;
    rootRef.current.render(
      <PreviewErrorBoundary resetKey={files} onRuntimeError={setRuntimeError}>
        <AppComp />
      </PreviewErrorBoundary>
    );
  }, [iframeReady, compilation, files]);

  // Guard against iframe self-navigation (e.g. clicking href="#pricing" or href="/" in an about:srcdoc iframe)
  useEffect(() => {
    if (!iframeReady) return;
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    const win = iframe?.contentWindow;
    if (!doc || !win) return;

    const handleLinkClick = (e) => {
      if (selectMode || reviewPinMode) return;
      const anchor = e.target?.closest ? e.target.closest('a[href]') : null;
      if (!anchor) return;
      const rawHref = (anchor.getAttribute('href') || '').trim();
      if (!rawHref) return;

      // 1) In-page hash links (#top, #features, #pricing, #)
      if (rawHref.startsWith('#')) {
        e.preventDefault();
        if (rawHref === '#' || rawHref === '#top') {
          win.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        const id = rawHref.slice(1);
        const target = doc.getElementById(id) || doc.querySelector(rawHref);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      }

      // 2) External http/https links open safely in a new tab instead of replacing the preview
      if (/^https?:\/\//i.test(rawHref)) {
        e.preventDefault();
        window.open(rawHref, '_blank', 'noopener,noreferrer');
        return;
      }

      // 3) Relative links (/, /about, /pricing) never navigate the iframe to the host Voli app
      if (rawHref.startsWith('/') || !rawHref.includes(':')) {
        e.preventDefault();
        const cleanSlug = rawHref.replace(/^\/+|\/+$/g, '').toLowerCase() || 'home';
        if (typeof window.__BUILDER_ACTIVE_PAGE__ === 'function') {
          window.__BUILDER_ACTIVE_PAGE__(cleanSlug);
        }
        const sectionMatch = doc.getElementById(cleanSlug);
        if (sectionMatch) {
          sectionMatch.scrollIntoView({ behavior: 'smooth' });
        } else {
          win.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    };

    const handleUnhandledFormSubmit = (e) => {
      if (!e.defaultPrevented) {
        e.preventDefault();
      }
    };

    const handleBrokenImage = (e) => {
      const el = e.target;
      if (!el || el.tagName !== 'IMG' || el.dataset.voliFallbackApplied) return;
      el.dataset.voliFallbackApplied = '1';
      el.src = pickFallbackPhoto(`${el.alt || ''}-${el.getAttribute('src') || ''}`);
    };

    doc.addEventListener('click', handleLinkClick, false);
    doc.addEventListener('submit', handleUnhandledFormSubmit, false);
    doc.addEventListener('error', handleBrokenImage, true);

    return () => {
      doc.removeEventListener('click', handleLinkClick, false);
      doc.removeEventListener('submit', handleUnhandledFormSubmit, false);
      doc.removeEventListener('error', handleBrokenImage, true);
    };
  }, [iframeReady, selectMode, reviewPinMode, files]);

  // Multi-page & section navigation bridge
  useEffect(() => {
    if (!iframeReady || !activePage) return;
    const win = iframeRef.current?.contentWindow;
    const doc = iframeRef.current?.contentDocument;
    if (!win || !doc) return;

    const triggerPageSwitch = (pageId) => {
      try {
        if (typeof window.__BUILDER_ACTIVE_PAGE__ === 'function') {
          window.__BUILDER_ACTIVE_PAGE__(pageId);
        }
        window.postMessage({ type: 'BUILDER_NAVIGATE_PAGE', page: pageId }, '*');
        win.postMessage({ type: 'BUILDER_NAVIGATE_PAGE', page: pageId }, '*');
      } catch {
        // ignore
      }
    };

    if (activePage.startsWith('#')) {
      triggerPageSwitch('home');
      setTimeout(() => {
        const target = doc.querySelector(activePage);
        target?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      const t = setTimeout(() => {
        triggerPageSwitch(activePage);
      }, 60);
      try {
        win.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        // ignore
      }
      return () => clearTimeout(t);
    }
  }, [iframeReady, activePage, files]);

  // Click-to-Edit Visual Inspector overlay inside the iframe
  useEffect(() => {
    if (!iframeReady) return;
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;

    if (!selectMode) {
      doc.querySelectorAll('.__builder_hover__, .__builder_selected__').forEach((el) => {
        el.classList.remove('__builder_hover__', '__builder_selected__');
      });
      return;
    }

    let hoveredEl = null;

    const handleMouseOver = (e) => {
      const target = e.target;
      if (!target || target === doc.body || target === doc.documentElement || target.id === 'preview-root') {
        return;
      }
      if (hoveredEl && hoveredEl !== target) {
        hoveredEl.classList.remove('__builder_hover__');
      }
      hoveredEl = target;
      hoveredEl.classList.add('__builder_hover__');
    };

    const handleMouseOut = (e) => {
      if (e.target && e.target.classList) {
        e.target.classList.remove('__builder_hover__');
      }
    };

    const handleClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const target = e.target;
      if (!target || target === doc.body || target === doc.documentElement || target.id === 'preview-root') {
        return;
      }
      doc.querySelectorAll('.__builder_selected__').forEach((el) =>
        el.classList.remove('__builder_selected__')
      );
      target.classList.add('__builder_selected__');

      const directText = (target.innerText || target.textContent || '').trim().slice(0, 200);
      const className =
        typeof target.className === 'string'
          ? target.className
              .replace(/__builder_hover__|__builder_selected__/g, '')
              .trim()
          : '';

      if (typeof onElementSelect === 'function') {
        onElementSelect({
          tag: target.tagName.toLowerCase(),
          text: directText,
          className,
          id: target.id || '',
        });
      }
    };

    doc.addEventListener('mouseover', handleMouseOver, true);
    doc.addEventListener('mouseout', handleMouseOut, true);
    doc.addEventListener('click', handleClick, true);

    return () => {
      doc.removeEventListener('mouseover', handleMouseOver, true);
      doc.removeEventListener('mouseout', handleMouseOut, true);
      doc.removeEventListener('click', handleClick, true);
      doc.querySelectorAll('.__builder_hover__, .__builder_selected__').forEach((el) => {
        el.classList.remove('__builder_hover__', '__builder_selected__');
      });
    };
  }, [iframeReady, selectMode, onElementSelect]);

  // Client Review Pin placement mode inside the iframe
  useEffect(() => {
    if (!iframeReady) return;
    const iframe = iframeRef.current;
    const doc = iframe?.contentDocument;
    const win = iframe?.contentWindow;
    if (!doc || !win) return;

    if (!reviewPinMode) {
      doc.querySelectorAll('.__voli_pin_hover__').forEach((el) => {
        el.classList.remove('__voli_pin_hover__');
      });
      return;
    }

    let hoveredEl = null;
    const isIgnored = (el) =>
      !el ||
      el === doc.body ||
      el === doc.documentElement ||
      el.id === 'preview-root' ||
      el.id === 'voli-pins-layer' ||
      Boolean(el.closest && el.closest('#voli-pins-layer'));

    const handleMouseOver = (e) => {
      const target = e.target;
      if (isIgnored(target)) return;
      if (hoveredEl && hoveredEl !== target) {
        hoveredEl.classList.remove('__voli_pin_hover__');
      }
      hoveredEl = target;
      hoveredEl.classList.add('__voli_pin_hover__');
    };

    const handleMouseOut = (e) => {
      if (e.target && e.target.classList) {
        e.target.classList.remove('__voli_pin_hover__');
      }
    };

    const handleClick = (e) => {
      const target = e.target;
      if (target?.closest && target.closest('#voli-pins-layer')) return;
      e.preventDefault();
      e.stopPropagation();

      if (hoveredEl) hoveredEl.classList.remove('__voli_pin_hover__');

      const docWidth = Math.max(doc.documentElement.scrollWidth || 0, win.innerWidth || 1);
      const docX = e.clientX + (win.scrollX || 0);
      const docY = e.clientY + (win.scrollY || 0);
      const xPct = Math.max(2, Math.min(98, Number(((docX / docWidth) * 100).toFixed(2))));
      const yPx = Math.max(16, Math.round(docY));

      const cleanTarget = isIgnored(target) ? doc.body : target;
      const directText = (cleanTarget.innerText || cleanTarget.textContent || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 200);
      const className =
        typeof cleanTarget.className === 'string'
          ? cleanTarget.className.replace(/__voli_pin_hover__/g, '').trim()
          : '';

      // Detect nearest semantic section hint
      let sectionHint = '';
      const ancestor = cleanTarget.closest
        ? cleanTarget.closest('header, nav, footer, section[id], main')
        : null;
      if (ancestor) {
        sectionHint = ancestor.id || ancestor.tagName.toLowerCase();
      }
      const tag = (cleanTarget.tagName || 'div').toLowerCase();
      const selectorHint = sectionHint ? `${sectionHint} > ${tag}` : tag;

      if (typeof onPlaceReviewPin === 'function') {
        const frameRect = iframe.getBoundingClientRect();
        onPlaceReviewPin({
          xPct,
          yPx,
          clientX: frameRect.left + e.clientX,
          clientY: frameRect.top + e.clientY,
          element: {
            tag,
            text: directText,
            className,
            id: cleanTarget.id || '',
            sectionHint,
            selectorHint,
          },
        });
      }
    };

    doc.addEventListener('mouseover', handleMouseOver, true);
    doc.addEventListener('mouseout', handleMouseOut, true);
    doc.addEventListener('click', handleClick, true);

    return () => {
      doc.removeEventListener('mouseover', handleMouseOver, true);
      doc.removeEventListener('mouseout', handleMouseOut, true);
      doc.removeEventListener('click', handleClick, true);
      doc.querySelectorAll('.__voli_pin_hover__').forEach((el) => {
        el.classList.remove('__voli_pin_hover__');
      });
    };
  }, [iframeReady, reviewPinMode, onPlaceReviewPin]);

  // Render live scroll-synced numbered review pins directly inside the iframe overlay layer
  useEffect(() => {
    if (!iframeReady) return;
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;
    const layer = doc.getElementById('voli-pins-layer');
    if (!layer) return;

    layer.innerHTML = '';
    if (!showReviewPins && !draftPin) return;

    const pinsToRender = showReviewPins && Array.isArray(reviewPins) ? reviewPins : [];

    pinsToRender.forEach((pin) => {
      const btn = doc.createElement('button');
      btn.type = 'button';
      const isResolved = pin.status === 'resolved';
      const isActive = activePinId && String(activePinId) === String(pin.id);
      btn.className = `voli-pin-marker${isResolved ? ' is-resolved' : ''}${
        isActive ? ' is-active' : ''
      }`;
      btn.style.left = `${Math.max(2, Math.min(98, Number(pin.xPct) || 50))}%`;
      btn.style.top = `${Math.max(20, Number(pin.yPx) || 120)}px`;
      btn.style.background = isResolved ? '#10b981' : '#C8142E';
      btn.setAttribute('data-pin-id', String(pin.id));
      btn.setAttribute(
        'aria-label',
        `Pin #${pin.number} by ${pin.authorName || 'Reviewer'}`
      );
      if (isResolved) {
        btn.innerHTML =
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
      } else {
        btn.textContent = String(pin.number || '•');
      }

      const tooltip = doc.createElement('span');
      tooltip.className = 'voli-pin-tooltip';
      tooltip.textContent = `#${pin.number} ${pin.authorName || 'Reviewer'}: ${(
        pin.comment || ''
      ).slice(0, 64)}`;
      btn.appendChild(tooltip);

      btn.addEventListener('click', (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        if (typeof onSelectReviewPin === 'function') {
          onSelectReviewPin(pin);
        }
      });

      layer.appendChild(btn);
    });

    if (draftPin) {
      const draftEl = doc.createElement('div');
      draftEl.className = 'voli-pin-marker is-draft';
      draftEl.style.left = `${Math.max(2, Math.min(98, Number(draftPin.xPct) || 50))}%`;
      draftEl.style.top = `${Math.max(20, Number(draftPin.yPx) || 120)}px`;
      draftEl.textContent = '+';
      layer.appendChild(draftEl);
    }
  }, [iframeReady, showReviewPins, reviewPins, activePinId, draftPin, onSelectReviewPin, files]);

  // Smoothly scroll iframe to focused review pin
  useEffect(() => {
    if (!iframeReady || !activePinId || !Array.isArray(reviewPins)) return;
    const target = reviewPins.find((p) => String(p.id) === String(activePinId));
    if (!target) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      const targetY = Math.max(0, (Number(target.yPx) || 0) - Math.round((win.innerHeight || 600) * 0.35));
      win.scrollTo({ top: targetY, behavior: 'smooth' });
    } catch {
      // ignore scroll edge
    }
  }, [iframeReady, activePinId, reviewPins]);

  const activeError = compilation.error?.message || runtimeError;

  const handleRefresh = () => {
    setIframeReady(false);
    setReloadNonce((n) => n + 1);
  };

  return (
    <div className="relative w-full h-full bg-white overflow-hidden">
      <iframe
        key={reloadNonce}
        ref={iframeRef}
        title={title}
        srcDoc={srcDoc}
        onLoad={() => {
          try {
            const href = iframeRef.current?.contentWindow?.location?.href || '';
            if (href && href !== 'about:srcdoc') {
              setIframeReady(false);
              setReloadNonce((n) => n + 1);
              return;
            }
          } catch {
            // ignore cross-origin check
          }
          setIframeReady(true);
        }}
        className="w-full h-full border-0 block bg-white"
      />

      {selectMode && !activeError && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 rounded-full bg-slate-900/90 text-white px-3.5 py-1 text-[11px] font-medium shadow-lg backdrop-blur-md">
          Visual Select Mode: click any element to edit text, styles, or ask Voli
        </div>
      )}

      {activeError && (
        <div className="absolute top-3 left-3 right-3 z-20 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800 flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle size={15} className="shrink-0 text-red-600" />
            <span className="truncate font-mono">{activeError}</span>
          </div>
          {typeof onAutoFixError === 'function' && (
            <button
              type="button"
              disabled={fixingError}
              onClick={() => onAutoFixError(activeError)}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-lg voli-btn-primary text-white px-3 py-1.5 text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-60"
            >
              {fixingError ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Wrench size={13} />
              )}
              <span>{fixingError ? 'Fixing...' : 'Fix with AI'}</span>
            </button>
          )}
        </div>
      )}

      {showRefreshButton && (
        <button
          type="button"
          onClick={handleRefresh}
          title="Reload Preview"
          aria-label="Reload Preview"
          className="absolute bottom-3 left-3 z-10 p-2 rounded-full bg-white/90 hover:bg-white border border-slate-200 shadow-md text-slate-600 hover:text-slate-900 transition cursor-pointer"
        >
          <RefreshCw size={13} />
        </button>
      )}
    </div>
  );
}
