import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  MessageSquare,
  Mic,
  RefreshCw,
  RotateCcw,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { projectAPI } from '../api/api';

function formatRelativeTime(iso) {
  if (!iso) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function getVisibleReplies(pin) {
  const list = Array.isArray(pin?.replies) ? pin.replies : [];
  if (!pin?.resolutionSummary) return list;
  return list.filter(
    (r) => !(r.authorName === 'Voli Studio' && String(r.text || '').startsWith('Fixed in v'))
  );
}

export default function ReviewQueueDrawer({
  open,
  onClose,
  project,
  onProjectUpdate,
  onApplyPin,
  onApplyAllPins,
  applyingPinId,
  applyingAll,
  showPinsOnCanvas,
  onTogglePinsOnCanvas,
  activePinId,
  onFocusPin,
  onRefresh,
  refreshing,
  onPromptVoli,
}) {
  const [filter, setFilter] = useState('open'); // 'open' | 'resolved' | 'all'
  const [copiedLink, setCopiedLink] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [busyPinAction, setBusyPinAction] = useState(null);

  const pins = useMemo(
    () => (Array.isArray(project?.reviewPins) ? project.reviewPins : []),
    [project?.reviewPins]
  );

  const openPins = useMemo(
    () => pins.filter((p) => p.status !== 'resolved'),
    [pins]
  );

  const resolvedPins = useMemo(
    () => pins.filter((p) => p.status === 'resolved'),
    [pins]
  );

  const filteredPins = useMemo(() => {
    if (filter === 'open') return openPins;
    if (filter === 'resolved') return resolvedPins;
    return pins;
  }, [filter, openPins, resolvedPins, pins]);

  if (!open || !project) return null;

  const reviewSettings = project.reviewSettings || {
    enabled: true,
    allowVoiceNotes: true,
    welcomeNote: 'Click anywhere on the page to pin feedback directly to an element.',
    approvedBy: '',
    approvedVersion: null,
    approvedNote: '',
    approvedAt: null,
  };

  const reviewUrl = `${window.location.origin}/review/${project._id}`;
  const isEnabled = reviewSettings.enabled !== false;
  const isApproved = Boolean(reviewSettings.approvedAt);

  const handleCopyReviewLink = async () => {
    try {
      await navigator.clipboard.writeText(reviewUrl);
      setCopiedLink(true);
      toast.success('Review link copied.');
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast.error('Could not copy link');
    }
  };

  const handleToggleEnabled = async () => {
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      const data = await projectAPI.updateReviewSettings(project._id, {
        enabled: !isEnabled,
      });
      onProjectUpdate?.(data.project);
      toast.success(!isEnabled ? 'Client review link enabled.' : 'Client review link paused.');
    } catch {
      toast.error('Could not update review link status.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleResetApproval = async () => {
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      const data = await projectAPI.updateReviewSettings(project._id, {
        resetApproval: true,
      });
      onProjectUpdate?.(data.project);
      toast.success('Approval reset for a new review round.');
    } catch {
      toast.error('Could not reset approval.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTogglePinStatus = async (pin) => {
    if (busyPinAction) return;
    const nextStatus = pin.status === 'resolved' ? 'open' : 'resolved';
    setBusyPinAction(pin.id);
    try {
      const data = await projectAPI.updateReviewPin(project._id, pin.id, {
        status: nextStatus,
      });
      onProjectUpdate?.(data.project);
      toast.success(
        nextStatus === 'resolved'
          ? `Pin #${pin.number} marked resolved.`
          : `Pin #${pin.number} reopened.`
      );
    } catch {
      toast.error('Could not update pin status.');
    } finally {
      setBusyPinAction(null);
    }
  };

  const handleCreatorReply = async (pin) => {
    const text = (replyDrafts[pin.id] || '').trim();
    if (!text || busyPinAction) return;
    setBusyPinAction(pin.id);
    try {
      const data = await projectAPI.updateReviewPin(project._id, pin.id, {
        replyText: text,
      });
      onProjectUpdate?.(data.project);
      setReplyDrafts((prev) => ({ ...prev, [pin.id]: '' }));
      toast.success('Reply posted to thread.');
    } catch {
      toast.error('Could not post reply.');
    } finally {
      setBusyPinAction(null);
    }
  };

  const handleDeletePin = async (pin) => {
    if (busyPinAction) return;
    setBusyPinAction(pin.id);
    try {
      const data = await projectAPI.deleteReviewPin(project._id, pin.id);
      onProjectUpdate?.(data.project);
      toast.success(`Deleted Pin #${pin.number}.`);
    } catch {
      toast.error('Could not delete pin.');
    } finally {
      setBusyPinAction(null);
    }
  };

  const handleSendPinToChat = (pin) => {
    const elHint = pin.element
      ? ` on <${pin.element.tag}> ("${(pin.element.text || '').slice(0, 70)}")`
      : '';
    const prompt = `Address Client Review Pin #${pin.number} from ${pin.authorName}${elHint}: ${pin.comment}`;
    onPromptVoli?.(prompt);
    onClose?.();
    toast.success('Loaded pin context into Studio chat.');
  };

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <div
        className="voli-backdrop-enter fixed inset-0 bg-black/35 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="voli-drawer-enter relative z-10 w-full max-w-[448px] h-full bg-[#FAF9F6] shadow-2xl border-l border-black/10 flex flex-col">
        {/* Obsidian Architectural Drawer Header */}
        <div className="px-5 py-4 bg-[#0c0b0f] text-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="voli-heading text-[15px] text-white truncate">Client Review</h2>
                {openPins.length > 0 && (
                  <span className="rounded-full bg-[#C8142E] px-2 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                    {openPins.length} open
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-zinc-400">
                Share a live review link and apply pinned feedback to code
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                title="Refresh client pins"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
              >
                <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                aria-label="Close review drawer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Clean Single-Row Share Link Bar */}
          <div className="mt-4 flex items-center gap-1.5">
            <div className="flex-1 flex items-center gap-2 rounded-lg bg-white/[0.06] border border-white/[0.1] px-3 py-1.5 min-w-0">
              <input
                readOnly
                value={reviewUrl}
                className="flex-1 bg-transparent text-[11px] text-zinc-200 focus:outline-none truncate"
              />
              <button
                type="button"
                onClick={handleCopyReviewLink}
                className="text-zinc-400 hover:text-white cursor-pointer shrink-0 transition"
                title="Copy review link"
              >
                {copiedLink ? (
                  <Check size={13} className="text-emerald-400" />
                ) : (
                  <Copy size={13} />
                )}
              </button>
            </div>
            <a
              href={`/review/${project._id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-white hover:bg-zinc-200 text-[#0c0b0f] px-3 py-1.5 text-xs font-semibold transition shrink-0"
            >
              <span>Open</span>
              <ArrowUpRight size={13} />
            </a>
          </div>

          {/* Subtle Control Strip */}
          <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleToggleEnabled}
                className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white transition cursor-pointer"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isEnabled ? 'bg-emerald-400' : 'bg-zinc-500'
                  }`}
                />
                <span>{isEnabled ? 'Link live' : 'Link paused'}</span>
              </button>

              <span className="text-white/15">·</span>

              <button
                type="button"
                onClick={onTogglePinsOnCanvas}
                className={`inline-flex items-center gap-1.5 transition cursor-pointer ${
                  showPinsOnCanvas ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {showPinsOnCanvas ? <Eye size={12} /> : <EyeOff size={12} />}
                <span>{showPinsOnCanvas ? 'Pins on canvas' : 'Pins hidden'}</span>
              </button>
            </div>

            {openPins.length >= 2 && (
              <button
                type="button"
                disabled={applyingAll || Boolean(applyingPinId)}
                onClick={onApplyAllPins}
                className="inline-flex items-center gap-1 rounded-full bg-[#C8142E] hover:bg-[#A81026] text-white px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
              >
                {applyingAll ? (
                  <Loader2 size={11} className="animate-spin" />
                ) : (
                  <Wand2 size={11} />
                )}
                <span>Apply all ({openPins.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Client Approval Strip (clean hairline, zero noisy green box) */}
        {isApproved && (
          <div className="px-5 py-2.5 bg-white border-b border-black/[0.08] flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span className="truncate">
                  Approved by {reviewSettings.approvedBy}
                  {reviewSettings.approvedVersion ? ` · v${reviewSettings.approvedVersion}` : ''}
                </span>
              </div>
              {reviewSettings.approvedNote && (
                <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                  &quot;{reviewSettings.approvedNote}&quot;
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleResetApproval}
              disabled={savingSettings}
              className="text-[11px] font-medium text-zinc-400 hover:text-zinc-900 transition cursor-pointer shrink-0"
            >
              Reset
            </button>
          </div>
        )}

        {/* Architectural Underline Filter Tabs */}
        <div className="px-5 pt-3 bg-[#FAF9F6] border-b border-black/[0.08] flex items-center gap-6 shrink-0">
          {[
            { id: 'open', label: 'Open', count: openPins.length },
            { id: 'resolved', label: 'Resolved', count: resolvedPins.length },
            { id: 'all', label: 'All', count: pins.length },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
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

        {/* Pin Queue Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredPins.length === 0 ? (
            <div className="py-12 px-5 text-center">
              <div className="w-10 h-10 rounded-full bg-white border border-black/[0.08] text-zinc-400 flex items-center justify-center mx-auto mb-3 shadow-2xs">
                <MapPin size={16} />
              </div>
              <h3 className="voli-heading text-sm text-[#111113]">
                {filter === 'resolved' ? 'No resolved pins yet' : 'Waiting for client feedback'}
              </h3>
              <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed max-w-[260px] mx-auto">
                {filter === 'resolved'
                  ? 'Resolved pins appear here with the exact version that shipped the update.'
                  : 'Open or send the review link above. Any element your client clicks and pins lands right here ready to fix.'}
              </p>
              {filter !== 'resolved' && (
                <div className="mt-5 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyReviewLink}
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white hover:bg-zinc-50 px-3.5 py-1.5 text-xs font-medium text-zinc-700 cursor-pointer"
                  >
                    <Copy size={12} /> Copy link
                  </button>
                  <a
                    href={`/review/${project._id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#111113] hover:bg-zinc-800 text-white px-4 py-1.5 text-xs font-semibold transition"
                  >
                    <span>Open Client Portal</span>
                    <ArrowUpRight size={12} />
                  </a>
                </div>
              )}
            </div>
          ) : (
            filteredPins.map((pin) => {
              const isResolved = pin.status === 'resolved';
              const isApplying = applyingPinId === pin.id;
              const isFocused = activePinId && String(activePinId) === String(pin.id);
              const visibleReplies = getVisibleReplies(pin);

              return (
                <article
                  key={pin.id}
                  className={`rounded-xl bg-white p-4 transition border ${
                    isFocused
                      ? 'border-[#111113] shadow-[0_6px_20px_-6px_rgba(0,0,0,0.12)]'
                      : 'border-black/[0.07] hover:border-black/[0.15] shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                  }`}
                >
                  {/* Pin Meta Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0 ${
                          isResolved ? 'bg-emerald-500' : 'bg-[#C8142E]'
                        }`}
                      >
                        {isResolved ? <Check size={11} strokeWidth={3} /> : pin.number}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-semibold text-[#111113] truncate">
                            {pin.authorName}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            · {formatRelativeTime(pin.createdAt)}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-400 capitalize">
                          {pin.category || 'design'} · {pin.viewport || 'desktop'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onFocusPin?.(pin)}
                        title="Locate on preview"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-[#111113] hover:bg-zinc-100 transition cursor-pointer"
                      >
                        <Crosshair size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={busyPinAction === pin.id}
                        onClick={() => handleDeletePin(pin)}
                        title="Delete pin"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Left-Accent Target Element Quote Rail */}
                  {pin.element && (
                    <div className="mt-2.5 border-l-2 border-zinc-200 pl-2.5 py-0.5 text-[11px] text-zinc-500 truncate">
                      <span className="font-semibold text-zinc-700 mr-1.5">
                        {pin.element.tag}
                      </span>
                      <span>
                        {pin.element.text
                          ? `"${pin.element.text.slice(0, 76)}"`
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
                      <span>Dictated voice note</span>
                    </div>
                  )}

                  {/* Clean Single Resolution Footer */}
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

                  {/* Clean Action Row */}
                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    {!isResolved && (
                      <button
                        type="button"
                        disabled={isApplying || applyingAll}
                        onClick={() => onApplyPin?.(pin)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#C8142E] hover:bg-[#A81026] text-white px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        {isApplying ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Wand2 size={12} />
                        )}
                        <span>{isApplying ? 'Applying...' : 'Apply with Voli'}</span>
                        <span className="text-[10px] text-white/75 font-medium">1 cr</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleSendPinToChat(pin)}
                      className="inline-flex items-center gap-1 rounded-full border border-black/[0.09] bg-white hover:bg-zinc-50 text-zinc-700 px-3 py-1.5 text-[11px] font-medium transition cursor-pointer"
                    >
                      <MessageSquare size={11} />
                      <span>Chat</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyPinAction === pin.id}
                      onClick={() => handleTogglePinStatus(pin)}
                      className="inline-flex items-center gap-1 rounded-full border border-black/[0.09] bg-white hover:bg-zinc-50 text-zinc-700 px-3 py-1.5 text-[11px] font-medium transition cursor-pointer"
                    >
                      {isResolved ? <RotateCcw size={11} /> : <Check size={11} />}
                      <span>{isResolved ? 'Reopen' : 'Done'}</span>
                    </button>
                  </div>

                  {/* Human Replies Thread */}
                  {visibleReplies.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-black/[0.06] space-y-2">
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

                  {/* Minimal Inline Reply Input */}
                  <div className="mt-3 pt-2.5 border-t border-black/[0.06] flex items-center gap-2">
                    <input
                      type="text"
                      value={replyDrafts[pin.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [pin.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCreatorReply(pin);
                        }
                      }}
                      placeholder="Reply to client..."
                      className="flex-1 bg-transparent text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!(replyDrafts[pin.id] || '').trim() || busyPinAction === pin.id}
                      onClick={() => handleCreatorReply(pin)}
                      className="p-1.5 rounded-full bg-[#111113] text-white disabled:opacity-30 transition cursor-pointer"
                      aria-label="Send reply"
                    >
                      <ArrowUp size={11} strokeWidth={2.5} />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
