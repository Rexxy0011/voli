import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Mic,
  Monitor,
  MousePointer,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Smartphone,
  Square,
  Tablet,
  X,
} from 'lucide-react';
import { projectAPI } from '../api/api';
import LivePreviewFrame from '../components/LivePreviewFrame';

const REVIEWER_NAME_KEY = 'voli_reviewer_name';
const REVIEWER_ROLE_KEY = 'voli_reviewer_role';

const CATEGORIES = [
  { id: 'copy', label: 'Copy' },
  { id: 'design', label: 'Design' },
  { id: 'bug', label: 'Bug' },
  { id: 'feature', label: 'Feature' },
];

const ROLES = ['Client', 'Designer', 'Stakeholder'];

function formatRelativeTime(iso) {
  if (!iso) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getVisibleReplies(pin) {
  const list = Array.isArray(pin?.replies) ? pin.replies : [];
  if (!pin?.resolutionSummary) return list;
  // Filter out legacy duplicate auto-replies that repeat resolutionSummary verbatim
  return list.filter(
    (r) => !(r.authorName === 'Voli Studio' && String(r.text || '').startsWith('Fixed in v'))
  );
}

export default function ReviewPortalPage() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null); // null | 'not_found' | 'disabled'
  const [refreshing, setRefreshing] = useState(false);

  // Canvas interaction state
  const [mode, setMode] = useState('comment'); // 'comment' | 'browse'
  const [viewport, setViewport] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [showPins, setShowPins] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [filterTab, setFilterTab] = useState('open'); // 'open' | 'resolved' | 'all'
  const [activePinId, setActivePinId] = useState(null);

  // Reviewer identity
  const [reviewerName, setReviewerName] = useState(
    () => localStorage.getItem(REVIEWER_NAME_KEY) || ''
  );
  const [reviewerRole, setReviewerRole] = useState(
    () => localStorage.getItem(REVIEWER_ROLE_KEY) || 'Client'
  );
  const [editingIdentity, setEditingIdentity] = useState(false);

  // Draft pin composer state
  const [draftPin, setDraftPin] = useState(null);
  const [draftComment, setDraftComment] = useState('');
  const [draftVoiceTranscript, setDraftVoiceTranscript] = useState('');
  const [draftCategory, setDraftCategory] = useState('copy');
  const [submittingPin, setSubmittingPin] = useState(false);

  // Voice dictation state
  const [recordingVoice, setRecordingVoice] = useState(false);
  const speechRecRef = useRef(null);

  // Reply input per active pin
  const [replyDrafts, setReplyDrafts] = useState({});
  const [sendingReplyFor, setSendingReplyFor] = useState(null);

  // Approve modal state
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [approveNote, setApproveNote] = useState('');
  const [approving, setApproving] = useState(false);

  const loadReview = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const data = await projectAPI.getPublicReview(id);
        setProject(data.project);
        setErrorState(null);
        document.title = `Review: ${data.project?.title || 'Project'} | Voli`;
      } catch (err) {
        if (!silent) {
          const code = err?.response?.data?.code;
          setErrorState(code === 'REVIEW_DISABLED' ? 'disabled' : 'not_found');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    loadReview();
  }, [loadReview]);

  // Auto-switch default tab to 'resolved' on initial load if openCount is 0 and resolvedCount > 0
  const hasInitializedTabRef = useRef(false);
  useEffect(() => {
    if (!project || hasInitializedTabRef.current) return;
    hasInitializedTabRef.current = true;
    const allPins = Array.isArray(project.reviewPins) ? project.reviewPins : [];
    const open = allPins.filter((p) => p.status !== 'resolved').length;
    const resolved = allPins.filter((p) => p.status === 'resolved').length;
    if (open === 0 && resolved > 0) {
      setFilterTab('resolved');
    }
  }, [project]);

  // Live background sync so Studio fixes appear on the client screen automatically
  useEffect(() => {
    if (!project || errorState) return undefined;
    const timer = setInterval(() => {
      if (!draftPin && document.visibilityState === 'visible') {
        loadReview({ silent: true });
      }
    }, 6500);
    return () => clearInterval(timer);
  }, [project, errorState, draftPin, loadReview]);

  useEffect(() => {
    return () => {
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const persistIdentity = (name, role) => {
    const clean = name.trim();
    setReviewerName(clean);
    setReviewerRole(role);
    if (clean) localStorage.setItem(REVIEWER_NAME_KEY, clean);
    localStorage.setItem(REVIEWER_ROLE_KEY, role);
  };

  const pins = useMemo(
    () => (Array.isArray(project?.reviewPins) ? project.reviewPins : []),
    [project?.reviewPins]
  );

  const openCount = useMemo(
    () => pins.filter((p) => p.status !== 'resolved').length,
    [pins]
  );
  const resolvedCount = useMemo(
    () => pins.filter((p) => p.status === 'resolved').length,
    [pins]
  );

  const filteredPins = useMemo(() => {
    if (filterTab === 'open') return pins.filter((p) => p.status !== 'resolved');
    if (filterTab === 'resolved') return pins.filter((p) => p.status === 'resolved');
    return pins;
  }, [pins, filterTab]);

  const handlePlaceReviewPin = useCallback((pinPlacement) => {
    setDraftPin(pinPlacement);
    setDraftComment('');
    setDraftVoiceTranscript('');
    const tag = pinPlacement?.element?.tag || '';
    setDraftCategory(['h1', 'h2', 'h3', 'p', 'span', 'li'].includes(tag) ? 'copy' : 'design');
    setActivePinId(null);
  }, []);

  const handleSelectReviewPin = useCallback((pin) => {
    setDraftPin(null);
    setActivePinId(pin.id);
    setSidebarOpen(true);
    setFilterTab(pin.status === 'resolved' ? 'resolved' : 'open');
  }, []);

  const stopVoiceNote = useCallback(() => {
    try {
      speechRecRef.current?.stop();
    } catch {
      // ignore
    }
    speechRecRef.current = null;
    setRecordingVoice(false);
  }, []);

  const toggleVoiceNote = () => {
    if (recordingVoice) {
      stopVoiceNote();
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error('Voice dictation is not supported in this browser. Type your feedback instead.');
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = 'en-US';
      rec.continuous = true;
      rec.interimResults = true;

      let finalTranscript = draftVoiceTranscript ? `${draftVoiceTranscript} ` : '';
      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += `${piece.trim()} `;
          } else {
            interim += piece;
          }
        }
        const combined = `${finalTranscript}${interim}`.trim();
        setDraftVoiceTranscript(combined);
        setDraftComment(combined);
      };

      rec.onerror = () => {
        setRecordingVoice(false);
        toast.error('Microphone access was blocked or unavailable.');
      };

      rec.onend = () => {
        setRecordingVoice(false);
      };

      speechRecRef.current = rec;
      rec.start();
      setRecordingVoice(true);
    } catch {
      setRecordingVoice(false);
      toast.error('Could not start voice dictation.');
    }
  };

  const handleSubmitPin = async (e) => {
    e?.preventDefault();
    if (!draftPin || submittingPin) return;
    const cleanComment = draftComment.trim();
    const cleanVoice = draftVoiceTranscript.trim();
    if (!cleanComment && !cleanVoice) {
      toast.error('Write a note or record a voice comment first.');
      return;
    }

    stopVoiceNote();
    setSubmittingPin(true);
    const author = reviewerName.trim() || 'Client Reviewer';
    persistIdentity(author, reviewerRole);

    try {
      const data = await projectAPI.createPublicReviewPin(id, {
        authorName: author,
        authorRole: reviewerRole,
        comment: cleanComment || cleanVoice,
        voiceTranscript: cleanVoice,
        category: draftCategory,
        viewport,
        page: 'home',
        xPct: draftPin.xPct,
        yPx: draftPin.yPx,
        element: draftPin.element,
      });

      setProject((prev) =>
        prev ? { ...prev, reviewPins: data.reviewPins || prev.reviewPins } : prev
      );
      setDraftPin(null);
      setDraftComment('');
      setDraftVoiceTranscript('');
      setActivePinId(data.pin?.id || null);
      setFilterTab('open');
      setSidebarOpen(true);
      toast.success(`Pin #${data.pin?.number} posted.`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not post pin.');
    } finally {
      setSubmittingPin(false);
    }
  };

  const handleSendReply = async (pinId) => {
    const text = (replyDrafts[pinId] || '').trim();
    if (!text || sendingReplyFor) return;

    setSendingReplyFor(pinId);
    const author = reviewerName.trim() || 'Client Reviewer';
    persistIdentity(author, reviewerRole);

    try {
      const data = await projectAPI.replyPublicReviewPin(id, pinId, {
        authorName: author,
        authorRole: reviewerRole,
        text,
      });
      setProject((prev) =>
        prev ? { ...prev, reviewPins: data.reviewPins || prev.reviewPins } : prev
      );
      setReplyDrafts((prev) => ({ ...prev, [pinId]: '' }));
      toast.success('Reply added.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not send reply.');
    } finally {
      setSendingReplyFor(null);
    }
  };

  const handleApproveBuild = async (e) => {
    e.preventDefault();
    if (approving) return;
    setApproving(true);
    const author = reviewerName.trim() || 'Client Reviewer';
    persistIdentity(author, reviewerRole);
    try {
      const data = await projectAPI.approvePublicReview(id, {
        authorName: author,
        note: approveNote.trim(),
      });
      setProject((prev) =>
        prev ? { ...prev, reviewSettings: data.reviewSettings } : prev
      );
      setApproveModalOpen(false);
      setApproveNote('');
      toast.success('Build approved.');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not record approval.');
    } finally {
      setApproving(false);
    }
  };

  const composerStyle = useMemo(() => {
    if (!draftPin) return {};
    const panelWidth = 340;
    const panelHeight = 250;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const sidebarReserve = sidebarOpen ? 376 : 24;
    const maxLeft = Math.max(16, vw - sidebarReserve - panelWidth);
    const rawLeft = (draftPin.clientX || 260) + 18;
    const left =
      rawLeft > maxLeft
        ? Math.max(16, (draftPin.clientX || 360) - panelWidth - 18)
        : Math.max(16, rawLeft);
    const top = Math.max(
      70,
      Math.min(vh - panelHeight - 20, (draftPin.clientY || 220) - 36)
    );
    return { left: `${left}px`, top: `${top}px` };
  }, [draftPin, sidebarOpen]);

  const previewFrameClass =
    viewport === 'mobile'
      ? 'w-[390px] max-w-full h-full mx-auto rounded-xl overflow-hidden shadow-[0_24px_70px_-16px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.1] bg-white transition-all duration-300'
      : viewport === 'tablet'
      ? 'w-[768px] max-w-full h-full mx-auto rounded-xl overflow-hidden shadow-[0_24px_70px_-16px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.1] bg-white transition-all duration-300'
      : 'w-full h-full rounded-xl overflow-hidden shadow-[0_24px_70px_-16px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.09] bg-white transition-all duration-300';

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#0c0b0f] text-zinc-400">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={22} className="animate-spin text-[#C8142E]" />
          <span className="text-xs font-medium tracking-tight">Opening review stage...</span>
        </div>
      </div>
    );
  }

  if (errorState || !project) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-[#0c0b0f] text-white px-6 text-center">
        <div className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/10 text-[#ef4460] flex items-center justify-center mb-4">
          <MapPin size={19} />
        </div>
        <h1 className="voli-heading text-2xl text-white">
          {errorState === 'disabled' ? 'Review link paused' : 'Review link not found'}
        </h1>
        <p className="mt-2 text-sm text-zinc-400 max-w-md leading-relaxed">
          {errorState === 'disabled'
            ? 'The creator paused feedback on this link. Reach out to reopen review access.'
            : 'This review link does not exist or the build is still in progress.'}
        </p>
        <Link
          to="/"
          className="mt-6 rounded-full bg-white hover:bg-zinc-200 text-[#0c0b0f] px-5 py-2.5 text-xs font-semibold transition"
        >
          Return to Voli
        </Link>
      </div>
    );
  }

  const isApproved = Boolean(project.reviewSettings?.approvedAt);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#121216] text-zinc-900">
      {/* Architectural Obsidian Top Review Chrome */}
      <header className="h-[54px] shrink-0 bg-[#0c0b0f] border-b border-white/[0.08] px-4 flex items-center justify-between gap-4 z-40 text-white">
        {/* Left: Voli mark + Project title + quiet version */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/"
            className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0 hover:bg-white/[0.12] transition"
            title="Built with Voli"
          >
            <img
              src="/voli-mark-light.png"
              alt="Voli"
              className="w-3.5 h-3.5 object-contain"
            />
          </Link>

          <span className="text-white/20 text-sm select-none">/</span>

          <div className="flex items-baseline gap-2 min-w-0">
            <h1 className="voli-heading text-[14px] text-white truncate max-w-[160px] sm:max-w-[230px]">
              {project.title}
            </h1>
            <span className="text-[11px] font-medium text-zinc-500 tabular-nums shrink-0">
              v{project.currentVersion || 1}
            </span>
          </div>
        </div>

        {/* Center: Unified Dark Glass Control Rail */}
        <div className="flex items-center rounded-full bg-white/[0.05] border border-white/[0.09] p-1 gap-1">
          <button
            type="button"
            onClick={() => setMode('comment')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
              mode === 'comment'
                ? 'bg-[#C8142E] text-white shadow-xs'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <MapPin size={12} />
            <span>Pin Comment</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('browse');
              setDraftPin(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
              mode === 'browse'
                ? 'bg-white text-[#0c0b0f] shadow-xs'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <MousePointer size={12} />
            <span>Browse</span>
          </button>

          <span className="hidden lg:block w-px h-3.5 bg-white/10 mx-1" />

          <div className="hidden lg:flex items-center gap-0.5">
            {[
              { id: 'desktop', icon: Monitor, label: 'Desktop' },
              { id: 'tablet', icon: Tablet, label: 'Tablet' },
              { id: 'mobile', icon: Smartphone, label: 'Mobile' },
            ].map(({ id: vpId, icon: Icon, label }) => (
              <button
                key={vpId}
                type="button"
                title={label}
                aria-label={label}
                onClick={() => setViewport(vpId)}
                className={`p-1.5 rounded-full transition cursor-pointer ${
                  viewport === vpId
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <Icon size={13} />
              </button>
            ))}
          </div>

          <span className="hidden sm:block w-px h-3.5 bg-white/10 mx-1" />

          <button
            type="button"
            onClick={() => setShowPins((s) => !s)}
            title={showPins ? 'Hide pin markers' : 'Show pin markers'}
            aria-label={showPins ? 'Hide pin markers' : 'Show pin markers'}
            className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
              showPins
                ? 'text-zinc-200 hover:bg-white/[0.08]'
                : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {showPins ? <Eye size={13} /> : <EyeOff size={13} />}
            <span className="hidden xl:inline">{showPins ? 'Pins' : 'Hidden'}</span>
          </button>
        </div>

        {/* Right: Reviewer Profile + Single Approval Action + Panel Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setEditingIdentity((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full pl-1 pr-3 py-1 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs text-zinc-200 transition cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full bg-white/15 text-[10px] font-semibold text-white flex items-center justify-center">
                {getInitials(reviewerName)}
              </span>
              <span className="max-w-[100px] truncate font-medium">
                {reviewerName.trim() || 'Set name'}
              </span>
            </button>

            {editingIdentity && (
              <div className="voli-menu-enter absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-black/10 shadow-2xl p-4 z-50 space-y-3 text-zinc-900">
                <div className="voli-heading text-xs text-zinc-900">Reviewer identity</div>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Your name (e.g. Sarah Chen)"
                  className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs focus:border-[#C8142E] focus:outline-none"
                />
                <div className="flex items-center gap-1">
                  {ROLES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReviewerRole(r)}
                      className={`flex-1 rounded-lg py-1.5 text-[11px] font-medium transition cursor-pointer ${
                        reviewerRole === r
                          ? 'bg-[#111113] text-white'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    persistIdentity(reviewerName || 'Client Reviewer', reviewerRole);
                    setEditingIdentity(false);
                    toast.success('Reviewer profile updated.');
                  }}
                  className="w-full rounded-lg bg-[#111113] hover:bg-zinc-800 text-white py-2 text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setApproveModalOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              isApproved
                ? 'bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/20'
                : 'bg-white hover:bg-zinc-200 text-[#0c0b0f]'
            }`}
          >
            <Check size={13} strokeWidth={2.5} />
            <span>{isApproved ? 'Approved' : 'Approve Build'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen((s) => !s)}
            className="relative p-2 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-zinc-300 hover:text-white transition cursor-pointer"
            title={sidebarOpen ? 'Hide feedback panel' : 'Show feedback panel'}
            aria-label={sidebarOpen ? 'Hide feedback panel' : 'Show feedback panel'}
          >
            {sidebarOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
            {openCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full bg-[#C8142E] text-white px-1 text-[9px] font-bold flex items-center justify-center tabular-nums ring-2 ring-[#0c0b0f]">
                {openCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Split Studio Stage + Warm Editorial Paper Review Sheet */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Matte Obsidian Gallery Stage */}
        <div className="flex-1 min-w-0 h-full overflow-x-auto bg-[#121216] p-2.5 sm:p-3 relative">
          <div className={previewFrameClass}>
            <LivePreviewFrame
              projectId={project._id}
              integrations={project.integrations}
              files={project.files}
              title={project.title || 'Client Review Preview'}
              showRefreshButton
              reviewPinMode={mode === 'comment'}
              reviewPins={pins}
              showReviewPins={showPins}
              activePinId={activePinId}
              draftPin={draftPin}
              onPlaceReviewPin={handlePlaceReviewPin}
              onSelectReviewPin={handleSelectReviewPin}
            />
          </div>

          {/* Quiet bottom onboarding cue only when 0 pins exist (never overlaps site navbar) */}
          {mode === 'comment' && !draftPin && pins.length === 0 && (
            <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-2 rounded-full bg-[#0c0b0f]/90 text-zinc-100 px-3.5 py-1.5 text-xs font-medium shadow-xl backdrop-blur-md border border-white/15">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C8142E]" />
              <span>Click any element on the page to leave a pinned comment</span>
            </div>
          )}
        </div>

        {/* Figma-Grade Borderless Floating Pin Composer */}
        {draftPin && (
          <form
            onSubmit={handleSubmitPin}
            style={composerStyle}
            className="voli-modal-enter fixed z-50 w-[340px] max-w-[calc(100vw-24px)] rounded-2xl bg-white shadow-[0_28px_70px_-12px_rgba(0,0,0,0.48)] ring-1 ring-black/10 overflow-hidden"
          >
            {/* Target Element Anchor Row */}
            <div className="px-4 pt-3.5 pb-2 flex items-start justify-between gap-2">
              <div className="border-l-2 border-[#C8142E] pl-2.5 min-w-0">
                <div className="text-[10px] font-semibold text-zinc-400">
                  {draftPin.element?.tag || 'element'}
                  {draftPin.element?.sectionHint ? ` · ${draftPin.element.sectionHint}` : ''}
                </div>
                <div className="text-xs font-medium text-zinc-700 truncate">
                  {draftPin.element?.text
                    ? `"${draftPin.element.text.slice(0, 62)}"`
                    : draftPin.element?.selectorHint || 'Selected area'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopVoiceNote();
                  setDraftPin(null);
                }}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition cursor-pointer shrink-0"
                aria-label="Cancel pin"
              >
                <X size={14} />
              </button>
            </div>

            {/* Clean Borderless Comment Area */}
            <div className="px-4 pb-2">
              <textarea
                autoFocus
                rows={3}
                value={draftComment}
                onChange={(e) => setDraftComment(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    handleSubmitPin(e);
                  }
                }}
                placeholder='Add feedback... e.g. Change headline to "Roast. Pour. Repeat."'
                className="w-full bg-transparent text-[13px] text-[#141416] placeholder:text-zinc-400 focus:outline-none resize-none leading-relaxed"
              />
              {!reviewerName.trim() && (
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Your name (e.g. Sarah Chen)"
                  className="mt-1.5 w-full rounded-lg bg-[#FAF9F6] border border-black/[0.08] px-2.5 py-1.5 text-xs text-zinc-800 focus:border-[#C8142E] focus:outline-none"
                />
              )}
            </div>

            {/* Quiet Action Bar */}
            <div className="px-3 py-2.5 bg-[#FAF9F6] border-t border-black/[0.06] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setDraftCategory(cat.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
                      draftCategory === cat.id
                        ? 'bg-[#111113] text-white'
                        : 'text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {project.reviewSettings?.allowVoiceNotes !== false && (
                  <button
                    type="button"
                    onClick={toggleVoiceNote}
                    title={recordingVoice ? 'Stop voice note' : 'Dictate voice note'}
                    className={`p-1.5 rounded-full transition cursor-pointer ${
                      recordingVoice
                        ? 'bg-[#C8142E] text-white animate-pulse'
                        : 'text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.06]'
                    }`}
                  >
                    {recordingVoice ? <Square size={11} /> : <Mic size={13} />}
                  </button>
                )}

                <button
                  type="submit"
                  disabled={submittingPin || (!draftComment.trim() && !draftVoiceTranscript.trim())}
                  className="inline-flex items-center gap-1 rounded-full bg-[#C8142E] hover:bg-[#A81026] text-white pl-3 pr-2.5 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-40"
                >
                  <span>Post</span>
                  {submittingPin ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <ArrowUp size={12} strokeWidth={2.5} />
                  )}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Right Editorial Feedback Sheet (Warm Paper #FAF9F6) */}
        {sidebarOpen && (
          <aside className="w-[344px] sm:w-[364px] shrink-0 h-full bg-[#FAF9F6] border-l border-black/[0.08] flex flex-col z-30">
            {/* Editorial Panel Header */}
            <div className="px-5 pt-4 pb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="voli-heading text-[15px] text-[#111113]">Feedback</h2>
                <p className="mt-0.5 text-xs text-zinc-500 truncate">
                  {isApproved ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Approved by {project.reviewSettings.approvedBy}
                    </span>
                  ) : (
                    `${openCount} open · ${resolvedCount} resolved`
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadReview({ silent: true })}
                disabled={refreshing}
                title="Refresh feedback and latest build"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-black/[0.05] transition cursor-pointer"
              >
                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              </button>
            </div>

            {/* Architectural Underline Filter Bar */}
            <div className="px-5 border-b border-black/[0.08] flex items-center gap-5">
              {[
                { id: 'open', label: 'Open', count: openCount },
                { id: 'resolved', label: 'Resolved', count: resolvedCount },
                { id: 'all', label: 'All', count: pins.length },
              ].map((tab) => {
                const active = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterTab(tab.id)}
                    className={`relative pb-2.5 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                      active ? 'text-[#111113] font-semibold' : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'text-[#111113]' : 'text-zinc-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                    {active && (
                      <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#111113]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Pin Feed */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {filteredPins.length === 0 ? (
                <div className="py-12 px-4 text-center">
                  <div className="w-9 h-9 rounded-full bg-white border border-black/[0.08] text-zinc-400 flex items-center justify-center mx-auto mb-3 shadow-2xs">
                    <MapPin size={15} />
                  </div>
                  <div className="voli-heading text-sm text-[#111113]">
                    {filterTab === 'resolved' ? 'No resolved notes yet' : 'No open feedback'}
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed max-w-[230px] mx-auto">
                    {filterTab === 'resolved'
                      ? 'Resolved pins appear here with the exact version that shipped the fix.'
                      : 'Click any headline, button, or section on the preview to pin a specific change.'}
                  </p>
                </div>
              ) : (
                filteredPins.map((pin) => {
                  const isActive = activePinId && String(activePinId) === String(pin.id);
                  const isResolved = pin.status === 'resolved';
                  const visibleReplies = getVisibleReplies(pin);

                  return (
                    <article
                      key={pin.id}
                      onClick={() => setActivePinId(pin.id)}
                      className={`rounded-xl bg-white p-4 transition cursor-pointer border ${
                        isActive
                          ? 'border-[#111113] shadow-[0_6px_20px_-6px_rgba(0,0,0,0.12)]'
                          : 'border-black/[0.07] hover:border-black/[0.16] shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                      }`}
                    >
                      {/* Clean Header Row */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0 ${
                              isResolved ? 'bg-emerald-500' : 'bg-[#C8142E]'
                            }`}
                          >
                            {isResolved ? <Check size={11} strokeWidth={3} /> : pin.number}
                          </span>
                          <span className="text-[13px] font-semibold text-[#111113] truncate">
                            {pin.authorName}
                          </span>
                          <span className="text-[11px] text-zinc-400 shrink-0">
                            {formatRelativeTime(pin.createdAt)}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-zinc-400 capitalize shrink-0">
                          {pin.category || 'design'}
                        </span>
                      </div>

                      {/* Left-Accent Target Element Quote Rail */}
                      {pin.element && (
                        <div className="mt-2.5 border-l-2 border-zinc-200 pl-2.5 py-0.5 text-[11px] text-zinc-500 truncate">
                          <span className="font-semibold text-zinc-700 mr-1.5">
                            {pin.element.tag}
                          </span>
                          <span>
                            {pin.element.text
                              ? `"${pin.element.text.slice(0, 72)}"`
                              : pin.element.selectorHint}
                          </span>
                        </div>
                      )}

                      {/* Comment Body */}
                      <p className="mt-2.5 text-[13px] text-[#141416] leading-[1.55] whitespace-pre-wrap">
                        {pin.comment}
                      </p>

                      {pin.voiceTranscript && (
                        <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-500">
                          <Mic size={11} className="text-[#C8142E]" />
                          <span>Voice note attached</span>
                        </div>
                      )}

                      {/* Clean Single Resolution Footer (No Duplication) */}
                      {isResolved && (
                        <div className="mt-3 pt-3 border-t border-black/[0.06]">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>
                              Resolved{pin.resolvedVersion ? ` in v${pin.resolvedVersion}` : ''}
                            </span>
                          </div>
                          {pin.resolutionSummary && (
                            <p className="mt-1 text-[11px] text-zinc-500 leading-relaxed">
                              {pin.resolutionSummary}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Human Replies Thread */}
                      {visibleReplies.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-black/[0.06] space-y-2.5">
                          {visibleReplies.map((reply) => (
                            <div key={reply.id} className="text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-zinc-800">
                                  {reply.authorName}
                                  {reply.authorRole === 'Creator' && (
                                    <span className="ml-1.5 text-[10px] font-medium text-zinc-400">
                                      Studio
                                    </span>
                                  )}
                                </span>
                                <span className="text-[10px] text-zinc-400">
                                  {formatRelativeTime(reply.createdAt)}
                                </span>
                              </div>
                              <p className="mt-0.5 text-zinc-600 leading-relaxed">{reply.text}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Quiet Inline Reply Input when Active */}
                      {isActive && (
                        <div
                          className="mt-3 pt-2.5 border-t border-black/[0.06] flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={replyDrafts[pin.id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [pin.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSendReply(pin.id);
                              }
                            }}
                            placeholder="Reply to thread..."
                            className="flex-1 bg-transparent text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={
                              !(replyDrafts[pin.id] || '').trim() || sendingReplyFor === pin.id
                            }
                            onClick={() => handleSendReply(pin.id)}
                            className="p-1.5 rounded-full bg-[#111113] text-white disabled:opacity-30 transition cursor-pointer"
                            aria-label="Send reply"
                          >
                            {sendingReplyFor === pin.id ? (
                              <Loader2 size={11} className="animate-spin" />
                            ) : (
                              <ArrowUp size={11} strokeWidth={2.5} />
                            )}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Clean Approval Sign-Off Modal */}
      {approveModalOpen && (
        <div className="voli-backdrop-enter fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleApproveBuild}
            className="voli-modal-enter w-full max-w-md rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 overflow-hidden"
          >
            <div className="px-6 pt-5 pb-4 border-b border-black/[0.06] flex items-start justify-between gap-3">
              <div>
                <h3 className="voli-heading text-base text-[#111113]">
                  {isApproved ? 'Build approval recorded' : 'Approve this build'}
                </h3>
                <p className="text-xs text-zinc-500 mt-1">
                  {project.title} · v{project.currentVersion || 1}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApproveModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {openCount > 0 && (
                <div className="border-l-2 border-amber-500 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                  {openCount === 1
                    ? '1 pin is still open.'
                    : `${openCount} pins are still open.`}{' '}
                  You can still approve now or wait for the next version.
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Your name
                </label>
                <input
                  type="text"
                  required
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="e.g. Sarah Chen"
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs focus:border-[#111113] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                  Sign-off note (optional)
                </label>
                <textarea
                  rows={3}
                  value={approveNote}
                  onChange={(e) => setApproveNote(e.target.value)}
                  placeholder="Looks great, ready to launch."
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs focus:border-[#111113] focus:outline-none resize-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setApproveModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={approving}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111113] hover:bg-zinc-800 text-white px-5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  {approving ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Check size={13} strokeWidth={2.5} />
                  )}
                  <span>Confirm Approval</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
