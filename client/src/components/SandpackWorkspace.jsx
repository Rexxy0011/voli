import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import debounce from 'lodash.debounce';
import {
  SandpackCodeEditor,
  SandpackProvider,
  useSandpack,
} from '@codesandbox/sandpack-react';
import {
  ChevronDown,
  ExternalLink,
  Layers,
  Loader2,
  Monitor,
  MousePointerClick,
  Plus,
  RefreshCw,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import {
  buildSandpackFiles,
  normalizeProjectFiles,
} from '../utils/sandpackUtils';
import LivePreviewFrame from './LivePreviewFrame';

function SandpackEditorSync({ activeFile, serverFiles, onLiveChange, onAutoSave }) {
  const { sandpack } = useSandpack();
  const lastSavedJsonRef = useRef(JSON.stringify(normalizeProjectFiles(serverFiles || {})));

  useEffect(() => {
    if (activeFile && sandpack.files[activeFile]) {
      sandpack.setActiveFile(activeFile);
    }
  }, [activeFile]);

  useEffect(() => {
    const normalized = normalizeProjectFiles(serverFiles || {});
    const incomingJson = JSON.stringify(normalized);
    if (incomingJson === lastSavedJsonRef.current) return;

    for (const [filePath, code] of Object.entries(normalized)) {
      const existing = sandpack.files[filePath]?.code;
      if (existing !== code) {
        sandpack.updateFile(filePath, code, false);
      }
    }
    lastSavedJsonRef.current = incomingJson;
  }, [serverFiles]);

  const debouncedSave = useMemo(
    () =>
      debounce((nextFiles) => {
        onAutoSave(nextFiles);
      }, 900),
    [onAutoSave]
  );

  useEffect(() => () => debouncedSave.cancel(), [debouncedSave]);

  useEffect(() => {
    const cleanUserFiles = {};
    for (const [filePath, meta] of Object.entries(sandpack.files || {})) {
      if (filePath === '/public/index.html' || filePath === '/index.js') continue;
      if (meta?.hidden) continue;
      cleanUserFiles[filePath] = meta.code;
    }

    const currentJson = JSON.stringify(cleanUserFiles);
    if (currentJson !== lastSavedJsonRef.current && Object.keys(cleanUserFiles).length > 0) {
      lastSavedJsonRef.current = currentJson;
      onLiveChange(cleanUserFiles);
      debouncedSave(cleanUserFiles);
    }
  }, [sandpack.files, onLiveChange, debouncedSave]);

  return null;
}

export default function SandpackWorkspace({
  project,
  onAutoSave,
  syncKey,
  selectMode = false,
  onToggleSelectMode,
  onElementSelect,
  activePage = 'home',
  onSelectPage,
  onAddPage,
  addingPage = false,
  onAutoFixError,
  fixingError = false,
  reviewPins = [],
  showReviewPins = false,
  activePinId = null,
  onSelectReviewPin,
  sidebarCollapsed = false,
}) {
  const { showCode, activeFile, viewport, setViewport } = useAppContext();
  const [liveFiles, setLiveFiles] = useState(() =>
    normalizeProjectFiles(project?.files || {})
  );
  const [pagesOpen, setPagesOpen] = useState(false);
  const [newPageName, setNewPageName] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const pagesMenuRef = useRef(null);

  useEffect(() => {
    setLiveFiles(normalizeProjectFiles(project?.files || {}));
  }, [project?._id, project?.files, syncKey]);

  useEffect(() => {
    if (!pagesOpen) return;
    const onDocClick = (e) => {
      if (pagesMenuRef.current && !pagesMenuRef.current.contains(e.target)) {
        setPagesOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [pagesOpen]);

  const handleLiveChange = useCallback((nextFiles) => {
    setLiveFiles(nextFiles);
  }, []);

  const sandpackFiles = useMemo(
    () => buildSandpackFiles(project?.files || {}),
    [project?._id, syncKey]
  );

  const pagesList = useMemo(() => {
    const customPages = Object.keys(project?.files || {})
      .filter((fp) => /^\/pages\/.+Page\.js$/.test(fp))
      .map((fp) => {
        const base = fp.replace(/^\/pages\//, '').replace(/Page\.js$/, '');
        const slug = base.toLowerCase();
        return { id: slug, label: `${base} (/${slug})`, route: `/${slug}`, isCustom: true };
      });

    return [
      { id: 'home', label: 'Home (/)', route: '/', isCustom: false },
      ...customPages,
      { id: '#features', label: 'Section: Features', route: '/#features', isCustom: false },
      { id: '#pricing', label: 'Section: Pricing', route: '/#pricing', isCustom: false },
      { id: '#reviews', label: 'Section: Testimonials', route: '/#reviews', isCustom: false },
      { id: '#contact', label: 'Section: Contact', route: '/#contact', isCustom: false },
    ];
  }, [project?.files]);

  const activePageEntry =
    pagesList.find((p) => p.id === activePage) || pagesList[0];

  const previewSlug = useMemo(() => {
    const clean = String(project?.title || 'app')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28);
    return `${clean || 'app'}.voli.app${activePageEntry?.route || '/'}`;
  }, [project?.title, activePageEntry]);

  const handleCreatePage = async (e) => {
    e.preventDefault();
    const clean = newPageName.trim();
    if (!clean || addingPage || !onAddPage) return;
    await onAddPage(clean);
    setNewPageName('');
    setPagesOpen(false);
  };

  const previewFrameClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full h-full mx-auto shadow-[0_12px_40px_-14px_rgba(0,0,0,0.18)] border-x border-black/[0.08] bg-white transition-all duration-300'
      : viewport === 'tablet'
      ? 'w-[768px] max-w-full h-full mx-auto shadow-[0_12px_40px_-14px_rgba(0,0,0,0.18)] border-x border-black/[0.08] bg-white transition-all duration-300'
      : 'w-full h-full transition-all duration-300';

  return (
    <div
      className={`relative z-0 isolate flex-1 h-full min-w-0 bg-[#F5F4F0] pb-2.5 pr-2.5 pt-0.5 ${
        sidebarCollapsed ? 'pl-2.5' : 'pl-0'
      }`}
    >
      {/* Base44-style Floating Rounded Preview / Code Window */}
      <div className="h-full w-full rounded-2xl bg-white border border-black/[0.08] shadow-[0_2px_18px_-6px_rgba(0,0,0,0.08)] overflow-hidden flex flex-col">
        {/* Clean 42px Canvas Browser Bar */}
        <div className="h-[42px] shrink-0 px-3 border-b border-black/[0.06] bg-[#FAF9F7] flex items-center justify-between gap-2 select-none">
          {/* Left: Page / Route Dropdown + Refresh */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div ref={pagesMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setPagesOpen((o) => !o)}
                title="Switch page or add route"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-black/[0.08] hover:border-black/20 px-2.5 py-1 text-[11.5px] font-medium text-[#141416] transition cursor-pointer"
              >
                <Layers size={12} className="text-zinc-400" />
                <span className="max-w-[120px] truncate">
                  {activePageEntry?.label || 'Home (/)'}
                </span>
                <ChevronDown size={11} className="text-zinc-400" />
              </button>

              {pagesOpen && (
                <div className="voli-menu-left-enter absolute left-0 mt-1.5 w-64 rounded-2xl bg-white border border-black/[0.08] shadow-[0_18px_48px_-16px_rgba(0,0,0,0.18)] p-2 z-50">
                  <div className="px-2 py-1 text-[11px] font-medium text-zinc-400">
                    Pages &amp; sections
                  </div>
                  <div className="space-y-0.5 max-h-52 overflow-y-auto">
                    {pagesList.map((pg) => (
                      <button
                        key={pg.id}
                        type="button"
                        onClick={() => {
                          onSelectPage?.(pg.id);
                          setPagesOpen(false);
                        }}
                        className={`w-full text-left rounded-xl px-2.5 py-1.5 text-xs flex items-center justify-between cursor-pointer ${
                          activePage === pg.id
                            ? 'bg-rose-50 text-[#940d21] font-semibold'
                            : 'text-[#141416] hover:bg-[#F5F4F0]'
                        }`}
                      >
                        <span className="truncate">{pg.label}</span>
                        {pg.isCustom && (
                          <span className="rounded bg-black/[0.05] px-1.5 py-0.2 text-[9px] text-zinc-500">
                            Route
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  {onAddPage && (
                    <form
                      onSubmit={handleCreatePage}
                      className="mt-2 pt-2 border-t border-black/[0.06] flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={newPageName}
                        onChange={(e) => setNewPageName(e.target.value)}
                        placeholder="Add page (e.g. About)"
                        className="flex-1 rounded-xl border border-black/[0.1] px-2.5 py-1.5 text-xs focus:border-[#111113] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!newPageName.trim() || addingPage}
                        className="p-1.5 rounded-xl bg-[#111113] hover:bg-[#C8142E] text-white disabled:opacity-40 transition cursor-pointer"
                        title="Create page"
                      >
                        {addingPage ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Plus size={13} />
                        )}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              title="Reload preview"
              aria-label="Reload preview"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-[#111113] hover:bg-black/[0.05] transition cursor-pointer"
            >
              <RefreshCw size={13} />
            </button>
          </div>

          {/* Center: Quiet Preview Address Bar */}
          <div className="hidden lg:flex items-center justify-center flex-1 max-w-sm mx-2">
            <div className="w-full rounded-lg bg-black/[0.035] px-3 py-1 text-center text-[11px] text-zinc-500 truncate">
              {previewSlug}
            </div>
          </div>

          {/* Right: Viewport Icons + Visual Inspector Select + Open External */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center rounded-lg bg-black/[0.04] p-0.5">
              {[
                { id: 'desktop', icon: Monitor, label: 'Desktop view' },
                { id: 'tablet', icon: Tablet, label: 'Tablet view' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile view' },
              ].map((vp) => {
                const Icon = vp.icon;
                const active = viewport === vp.id;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setViewport(vp.id)}
                    title={vp.label}
                    aria-label={vp.label}
                    className={`p-1.5 rounded-md transition cursor-pointer ${
                      active
                        ? 'bg-white text-[#111113] shadow-2xs'
                        : 'text-zinc-500 hover:text-[#111113]'
                    }`}
                  >
                    <Icon size={13} />
                  </button>
                );
              })}
            </div>

            {onToggleSelectMode && (
              <button
                type="button"
                onClick={onToggleSelectMode}
                title="Visual Inspector: click any element in the preview to edit it"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition cursor-pointer ${
                  selectMode
                    ? 'bg-[#C8142E] text-white'
                    : 'bg-white border border-black/[0.08] text-zinc-700 hover:text-[#111113] hover:border-black/20'
                }`}
              >
                <MousePointerClick size={12} />
                <span>{selectMode ? 'Selecting' : 'Select'}</span>
              </button>
            )}

            {project?._id && (
              <button
                type="button"
                onClick={() => window.open(`/preview/${project._id}`, '_blank')}
                title="Open full preview in new tab"
                aria-label="Open full preview"
                className="p-1.5 rounded-lg text-zinc-500 hover:text-[#111113] hover:bg-black/[0.05] transition cursor-pointer"
              >
                <ExternalLink size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Sandpack / Live Preview Body */}
        <div className="flex-1 min-h-0 overflow-hidden">
          <SandpackProvider
            key={`${project?._id}-${syncKey}`}
            template="react"
            theme="light"
            files={sandpackFiles}
            options={{
              activeFile: sandpackFiles[activeFile] ? activeFile : '/App.js',
              autorun: false,
            }}
            className="h-full"
          >
            <SandpackEditorSync
              activeFile={activeFile}
              serverFiles={project?.files}
              onLiveChange={handleLiveChange}
              onAutoSave={onAutoSave}
            />

            <div className="h-full w-full flex">
              {showCode ? (
                <div className="h-full w-full grid grid-cols-1 xl:grid-cols-2">
                  <div className="h-full border-r border-black/[0.07] overflow-hidden bg-white">
                    <SandpackCodeEditor
                      showTabs
                      showLineNumbers
                      showInlineErrors
                      wrapContent
                      style={{ height: '100%' }}
                    />
                  </div>
                  <div className="hidden xl:block h-full overflow-hidden bg-[#F5F4F0]">
                    <div className={previewFrameClass}>
                      <LivePreviewFrame
                        key={refreshTick}
                        projectId={project?._id}
                        integrations={project?.integrations}
                        files={liveFiles}
                        title={project?.title || 'Live Preview'}
                        showRefreshButton={false}
                        selectMode={selectMode}
                        onElementSelect={onElementSelect}
                        activePage={activePage}
                        onAutoFixError={onAutoFixError}
                        fixingError={fixingError}
                        reviewPins={reviewPins}
                        showReviewPins={showReviewPins}
                        activePinId={activePinId}
                        onSelectReviewPin={onSelectReviewPin}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className={`h-full w-full overflow-x-auto ${
                    viewport === 'desktop' ? 'bg-white' : 'bg-[#F5F4F0]'
                  }`}
                >
                  <div className={previewFrameClass}>
                    <LivePreviewFrame
                      key={refreshTick}
                      projectId={project?._id}
                      integrations={project?.integrations}
                      files={liveFiles}
                      title={project?.title || 'Live Preview'}
                      showRefreshButton={false}
                      selectMode={selectMode}
                      onElementSelect={onElementSelect}
                      activePage={activePage}
                      onAutoFixError={onAutoFixError}
                      fixingError={fixingError}
                      reviewPins={reviewPins}
                      showReviewPins={showReviewPins}
                      activePinId={activePinId}
                      onSelectReviewPin={onSelectReviewPin}
                    />
                  </div>
                </div>
              )}
            </div>
          </SandpackProvider>
        </div>
      </div>
    </div>
  );
}
