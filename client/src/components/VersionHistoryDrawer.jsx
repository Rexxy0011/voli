import moment from 'moment';
import {
  Check,
  Clock,
  GitCompareArrows,
  Loader2,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';

export default function VersionHistoryDrawer({
  open,
  onClose,
  project,
  onRestore,
  onSaveSnapshot,
  onOpenDiff,
  restoringVersion,
  savingSnapshot,
}) {
  if (!open) return null;

  const versions = [...(project?.versions || [])].sort(
    (a, b) => b.versionNumber - a.versionNumber
  );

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
        <div className="px-5 py-4 bg-[#0c0b0f] text-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="voli-heading text-[15px] text-white">Version History</h3>
              <p className="mt-0.5 text-xs text-zinc-400">
                Restore any earlier snapshot or inspect line-by-line diffs
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
              aria-label="Close version history"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={savingSnapshot}
              onClick={onSaveSnapshot}
              className="rounded-lg bg-white hover:bg-zinc-200 text-[#0c0b0f] px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              {savingSnapshot ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Save size={13} />
              )}
              <span>Save snapshot</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDiff?.();
              }}
              className="rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-white px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <GitCompareArrows size={13} />
              <span>Compare diff</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 thin-scrollbar">
          {versions.length === 0 ? (
            <div className="text-center py-12 text-xs text-zinc-400">
              No saved versions yet. Snapshots are recorded automatically after each edit.
            </div>
          ) : (
            versions.map((ver) => {
              const isCurrent = project?.currentVersion === ver.versionNumber;
              const fileCount = Object.keys(ver.files || {}).length;
              const isRestoring = restoringVersion === ver.versionNumber;

              return (
                <div
                  key={ver.versionNumber}
                  className={`rounded-xl border p-3.5 bg-white transition ${
                    isCurrent
                      ? 'border-[#111113] shadow-2xs'
                      : 'border-black/[0.07] hover:border-black/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#111113] tabular-nums">
                          v{ver.versionNumber}
                        </span>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 text-[#940D21] px-2 py-0.5 text-[10px] font-semibold">
                            <Check size={10} /> Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-zinc-800 mt-1 truncate">
                        {ver.label}
                      </p>
                      {ver.prompt && (
                        <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2 leading-relaxed">
                          {ver.prompt}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={11} />
                      {moment(ver.createdAt).fromNow()} · {fileCount} files
                    </span>

                    {!isCurrent && (
                      <button
                        type="button"
                        disabled={Boolean(restoringVersion)}
                        onClick={() => onRestore(ver.versionNumber)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#111113] hover:bg-[#C8142E] text-white px-3 py-1 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        {isRestoring ? (
                          <Loader2 size={11} className="animate-spin" />
                        ) : (
                          <RotateCcw size={11} />
                        )}
                        <span>Restore</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
