import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AudioLines,
  BarChart3,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  FolderKanban,
  GitBranch,
  GitCompareArrows,
  Globe,
  History,
  Loader2,
  LogOut,
  MapPin,
  Mic,
  MoreHorizontal,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import CreditBadge from './CreditBadge';
import { useAppContext } from '../context/AppContext';
import { exportProjectAsZip } from '../utils/exportProject';

export default function BuilderHeader({
  project,
  savingState,
  onTogglePublish,
  publishing,
  onOpenVersions,
  onOpenTheme,
  onOpenDiff,
  onOpenVoiceCoBuilder,
  onOpenVoiceWidget,
  onOpenAnalytics,
  onOpenSecurity,
  onOpenDeploy,
  onOpenDatabase,
  onOpenSeo,
  onOpenSettings,
  onOpenReview,
  sidebarCollapsed = false,
  onToggleSidebar,
}) {
  const navigate = useNavigate();
  const { showCode, setShowCode, logout } = useAppContext();

  const [openMenu, setOpenMenu] = useState(null); // null | 'project' | 'voice' | 'more' | 'publish'
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const headerRef = useRef(null);

  useEffect(() => {
    if (!openMenu) return;
    const onDocClick = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, [openMenu]);

  const isReady = project?.status === 'completed';
  const publicUrl = `${window.location.origin}/publish/${project?._id}`;
  const openReviewCount = useMemo(
    () => (project?.reviewPins || []).filter((p) => p.status !== 'resolved').length,
    [project?.reviewPins]
  );
  const reviewApproved = Boolean(project?.reviewSettings?.approvedAt);
  const dataCount = useMemo(() => Object.keys(project?.appData || {}).length, [project?.appData]);

  const handleExport = async () => {
    if (!project || exporting) return;
    setExporting(true);
    setOpenMenu(null);
    try {
      await exportProjectAsZip(project);
      toast.success('Exported runnable React project ZIP');
    } catch {
      toast.error('Failed to export ZIP');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      toast.success('Public link copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy link');
    }
  };

  const toggleMenu = (name) => setOpenMenu((cur) => (cur === name ? null : name));

  return (
    <header
      ref={headerRef}
      className="h-[52px] shrink-0 bg-[#F5F4F0] px-3 flex items-center justify-between gap-3 z-[60] relative select-none"
    >
      {/* Left Zone: Voli Mark + Clean Project Dropdown + Sidebar Toggle */}
      <div className="flex items-center gap-1.5 min-w-0">
        <BrandLogo light={false} compact to="/workspace" />

        <span className="text-zinc-300 text-sm font-light mx-0.5" aria-hidden="true">
          /
        </span>

        {/* Project Menu (Title + Version) */}
        <div className="relative min-w-0">
          <button
            type="button"
            onClick={() => toggleMenu('project')}
            className="inline-flex items-center gap-1.5 rounded-lg hover:bg-black/[0.05] px-2 py-1.5 transition cursor-pointer max-w-[220px]"
          >
            <span className="voli-heading text-[13.5px] text-[#111113] truncate">
              {project?.title || 'Loading...'}
            </span>
            <span className="rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 tabular-nums shrink-0">
              v{project?.currentVersion ?? 0}
            </span>
            <ChevronDown size={12} className="text-zinc-400 shrink-0" />
          </button>

          {openMenu === 'project' && (
            <div className="voli-menu-left-enter absolute left-0 mt-1.5 w-60 rounded-2xl bg-white border border-black/[0.08] shadow-[0_18px_48px_-16px_rgba(0,0,0,0.18)] p-1.5 z-50 text-xs">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenVersions?.();
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center justify-between text-[#141416] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <History size={13} className="text-zinc-500" />
                  Version history
                </span>
                <span className="text-[11px] text-zinc-400 tabular-nums">
                  v{project?.currentVersion ?? 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenSettings?.('general');
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center gap-2 font-medium text-[#141416] cursor-pointer"
              >
                <Settings size={13} className="text-zinc-500" />
                <span>Project settings &amp; duplicate</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenSettings?.('integrations');
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center gap-2 font-medium text-[#141416] cursor-pointer"
              >
                <Plug size={13} className="text-zinc-500" />
                <span>App keys &amp; webhooks</span>
              </button>

              <div className="my-1 border-t border-black/[0.06]" />

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  navigate('/workspace');
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center gap-2 font-medium text-zinc-600 cursor-pointer"
              >
                <FolderKanban size={13} className="text-zinc-400" />
                <span>Back to workspace</span>
              </button>
            </div>
          )}
        </div>

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarCollapsed ? 'Show chat panel' : 'Hide chat panel'}
            aria-label={sidebarCollapsed ? 'Show chat panel' : 'Hide chat panel'}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-[#111113] hover:bg-black/[0.05] transition cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
        )}

        {savingState === 'saving' && (
          <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-zinc-400 ml-1">
            <Loader2 size={11} className="animate-spin" />
            <span>Saving</span>
          </span>
        )}
      </div>

      {/* Center Zone: Base44-style Unified Workspace Mode Switcher */}
      <nav
        aria-label="Workspace view"
        className="hidden md:flex items-center rounded-xl bg-black/[0.045] p-1 gap-0.5"
      >
        <button
          type="button"
          onClick={() => setShowCode(false)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition cursor-pointer ${
            !showCode
              ? 'bg-white text-[#111113] shadow-[0_1px_3px_rgba(0,0,0,0.08)] font-semibold'
              : 'text-zinc-600 hover:text-[#111113]'
          }`}
        >
          <Eye size={13} />
          <span>Preview</span>
        </button>

        <button
          type="button"
          disabled={!isReady}
          onClick={() => setShowCode(true)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-40 ${
            showCode
              ? 'bg-white text-[#111113] shadow-[0_1px_3px_rgba(0,0,0,0.08)] font-semibold'
              : 'text-zinc-600 hover:text-[#111113]'
          }`}
        >
          <Code2 size={13} />
          <span>Code</span>
        </button>

        <button
          type="button"
          disabled={!isReady}
          onClick={onOpenDatabase}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium text-zinc-600 hover:text-[#111113] hover:bg-white/60 transition cursor-pointer disabled:opacity-40"
        >
          <Database size={13} />
          <span>Data</span>
          {dataCount > 0 && (
            <span className="rounded-full bg-black/[0.08] px-1.5 py-0.2 text-[10px] font-semibold text-zinc-700 tabular-nums">
              {dataCount}
            </span>
          )}
        </button>

        <button
          type="button"
          disabled={!isReady}
          onClick={onOpenReview}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium text-zinc-600 hover:text-[#111113] hover:bg-white/60 transition cursor-pointer disabled:opacity-40"
        >
          <MapPin
            size={13}
            className={
              openReviewCount > 0
                ? 'text-[#C8142E]'
                : reviewApproved
                ? 'text-emerald-600'
                : ''
            }
          />
          <span>Review</span>
          {openReviewCount > 0 ? (
            <span className="rounded-full bg-[#C8142E] text-white px-1.5 py-0.2 text-[10px] font-semibold tabular-nums">
              {openReviewCount}
            </span>
          ) : reviewApproved ? (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          ) : null}
        </button>
      </nav>

      {/* Right Zone: Quiet ElevenLabs Studio Controls + Credits + Publish */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Theme */}
        <button
          type="button"
          disabled={!isReady}
          onClick={onOpenTheme}
          title="Global Theme & Typography"
          aria-label="Global Theme"
          className="p-2 rounded-lg text-zinc-600 hover:text-[#111113] hover:bg-black/[0.05] transition cursor-pointer disabled:opacity-40"
        >
          <Palette size={15} />
        </button>

        {/* Voice AI Popover */}
        <div className="relative">
          <button
            type="button"
            disabled={!isReady}
            onClick={() => toggleMenu('voice')}
            title="Gemini Voice AI"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition cursor-pointer disabled:opacity-40 ${
              project?.voiceWidget?.enabled || openMenu === 'voice'
                ? 'bg-white text-[#111113] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-zinc-600 hover:text-[#111113] hover:bg-black/[0.05]'
            }`}
          >
            <AudioLines
              size={14}
              className={project?.voiceWidget?.enabled ? 'text-[#C8142E]' : ''}
            />
            <span className="hidden lg:inline">Voice</span>
          </button>

          {openMenu === 'voice' && (
            <div className="voli-menu-enter absolute right-0 mt-1.5 w-72 rounded-2xl bg-white border border-black/[0.08] shadow-[0_18px_48px_-16px_rgba(0,0,0,0.18)] p-1.5 z-50">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenVoiceCoBuilder();
                }}
                className="w-full text-left rounded-xl p-2.5 hover:bg-[#F5F4F0] flex items-start gap-2.5 transition cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-[#0c0b0f] text-white flex items-center justify-center shrink-0">
                  <Mic size={14} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#111113]">Voice Co-Builder</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                    Speak naturally to request live edits on your project
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenVoiceWidget();
                }}
                className="w-full text-left rounded-xl p-2.5 hover:bg-[#F5F4F0] flex items-start gap-2.5 transition cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-[#F5F4F0] border border-black/[0.08] text-[#111113] flex items-center justify-center shrink-0">
                  <AudioLines size={14} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-[#111113] flex items-center gap-1.5">
                    <span>Site Voice Concierge</span>
                    {project?.voiceWidget?.enabled && (
                      <span className="rounded-full bg-emerald-50 text-emerald-700 px-1.5 py-0.2 text-[10px] font-semibold">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
                    Embed a voice &amp; FAQ widget directly into your site
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Consolidated Ship & Studio Tools Menu */}
        <div className="relative">
          <button
            type="button"
            disabled={!isReady}
            onClick={() => toggleMenu('more')}
            title="Ship, security, SEO, and project tools"
            aria-label="More studio tools"
            className={`p-2 rounded-lg transition cursor-pointer disabled:opacity-40 ${
              openMenu === 'more'
                ? 'bg-white text-[#111113] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                : 'text-zinc-600 hover:text-[#111113] hover:bg-black/[0.05]'
            }`}
          >
            <MoreHorizontal size={16} />
          </button>

          {openMenu === 'more' && (
            <div className="voli-menu-enter absolute right-0 mt-1.5 w-64 rounded-2xl bg-white border border-black/[0.08] shadow-[0_18px_48px_-16px_rgba(0,0,0,0.18)] p-1.5 z-50 text-xs">
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-400">
                Inspect &amp; insights
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenDiff?.();
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center gap-2 font-medium text-[#141416] cursor-pointer"
              >
                <GitCompareArrows size={13} className="text-zinc-500" />
                <span>Code diffs</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenSecurity?.();
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center justify-between text-[#141416] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <ShieldCheck size={13} className="text-emerald-600" />
                  Security scan
                </span>
                {project?.lastSecurityScan && (
                  <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                    {project.lastSecurityScan.score}/100
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenAnalytics?.();
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center justify-between text-[#141416] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <BarChart3 size={13} className="text-zinc-500" />
                  Product analytics
                </span>
                <span className="text-[11px] text-zinc-400 tabular-nums">
                  {project?.analytics?.totalViews || 0} views
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenSeo?.();
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center gap-2 font-medium text-[#141416] cursor-pointer"
              >
                <Search size={13} className="text-zinc-500" />
                <span>SEO &amp; custom domain</span>
              </button>

              <div className="my-1 border-t border-black/[0.06]" />
              <div className="px-3 py-1.5 text-[11px] font-medium text-zinc-400">
                Deploy &amp; export
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenDeploy?.('github');
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center gap-2 font-medium text-[#141416] cursor-pointer"
              >
                <GitBranch size={13} className="text-zinc-500" />
                <span>Push to GitHub</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenDeploy?.('vercel');
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center gap-2 font-medium text-[#141416] cursor-pointer"
              >
                <Rocket size={13} className="text-zinc-500" />
                <span>1-Click Vercel deploy</span>
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={handleExport}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-[#F5F4F0] flex items-center gap-2 font-medium text-[#141416] cursor-pointer"
              >
                <Download size={13} className="text-zinc-500" />
                <span>Export project ZIP</span>
              </button>

              <div className="my-1 border-t border-black/[0.06]" />

              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  logout();
                }}
                className="w-full text-left rounded-xl px-3 py-2 hover:bg-rose-50 flex items-center gap-2 font-medium text-zinc-600 hover:text-[#940d21] cursor-pointer"
              >
                <LogOut size={13} />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>

        <CreditBadge variant="light" />

        {/* Publish Primary Action + Popover */}
        <div className="relative">
          <button
            type="button"
            disabled={!isReady || publishing}
            onClick={async () => {
              if (!project?.isPublished) {
                await onTogglePublish(true);
                setOpenMenu('publish');
              } else {
                toggleMenu('publish');
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-45 ${
              project?.isPublished
                ? 'bg-emerald-50 border border-emerald-200/80 text-emerald-800 hover:bg-emerald-100/70'
                : 'bg-[#111113] hover:bg-[#C8142E] text-white'
            }`}
          >
            {publishing ? (
              <Loader2 size={13} className="animate-spin" />
            ) : project?.isPublished ? (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            ) : (
              <Globe size={13} />
            )}
            <span>{project?.isPublished ? 'Published' : 'Publish'}</span>
          </button>

          {openMenu === 'publish' && project?.isPublished && (
            <div className="voli-menu-enter absolute right-0 mt-1.5 w-80 rounded-2xl bg-white border border-black/[0.08] shadow-[0_18px_48px_-16px_rgba(0,0,0,0.2)] p-4 z-50">
              <div className="flex items-center justify-between mb-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Live on Voli
                </span>
                <button
                  type="button"
                  onClick={() => setOpenMenu(null)}
                  className="text-[11px] text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  Close
                </button>
              </div>

              {project?.lastSecurityScan && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenSecurity();
                  }}
                  className="w-full mb-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-3 py-2 text-[11px] text-emerald-800 flex items-center justify-between cursor-pointer hover:bg-emerald-100/60"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <ShieldCheck size={13} /> Security {project.lastSecurityScan.score}/100
                  </span>
                  <span className="underline">Report</span>
                </button>
              )}

              <div className="flex items-center gap-1.5 bg-[#F5F4F0] border border-black/[0.07] rounded-xl px-2.5 py-2 mb-3">
                <input
                  readOnly
                  value={publicUrl}
                  className="flex-1 bg-transparent text-[11px] font-mono text-zinc-700 focus:outline-none truncate"
                />
                <button
                  type="button"
                  onClick={handleCopyPublicUrl}
                  className="p-1 text-zinc-500 hover:text-[#111113] cursor-pointer"
                  title="Copy URL"
                >
                  {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`/publish/${project._id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111113] hover:bg-black text-white py-2 text-xs font-semibold transition"
                >
                  <span>Open live site</span>
                  <ExternalLink size={12} />
                </a>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={async () => {
                    await onTogglePublish(false);
                    setOpenMenu(null);
                  }}
                  className="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#940d21] px-3 py-2 text-xs font-semibold transition cursor-pointer"
                >
                  Unpublish
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
