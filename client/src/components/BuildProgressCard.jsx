import { AlertCircle, RefreshCw, Square } from 'lucide-react';
import BuildStepsChecklist from './BuildStepsChecklist';

export default function BuildProgressCard({
  project,
  onRetry,
  retrying,
  onCancelBuild,
  cancelling,
  sidebarCollapsed = false,
}) {
  const plannedFiles = project?.plannedFiles || [];
  const total = plannedFiles.length;
  const completedCount = plannedFiles.filter((f) => f.status === 'completed').length;
  const activeFile = plannedFiles.find((f) => f.status === 'active');
  const isFailed = project?.status === 'failed';

  return (
    <div
      className={`flex-1 h-full min-w-0 bg-[#F5F4F0] pb-2.5 pr-2.5 pt-0.5 ${
        sidebarCollapsed ? 'pl-2.5' : 'pl-0'
      }`}
    >
      {/* Framed White Studio Canvas matching SandpackWorkspace */}
      <div className="h-full w-full rounded-2xl bg-white border border-black/[0.08] shadow-[0_2px_18px_-6px_rgba(0,0,0,0.08)] flex items-center justify-center p-6 sm:p-10 overflow-y-auto">
        <div className="w-full max-w-[460px] space-y-4">
          {/* Calm Header Row */}
          <div className="px-0.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              {isFailed ? (
                <span className="w-7 h-7 rounded-xl bg-rose-50 border border-rose-200 text-[#C8142E] flex items-center justify-center shrink-0">
                  <AlertCircle size={14} />
                </span>
              ) : (
                <span className="w-7 h-7 rounded-xl bg-[#0c0b0f] flex items-center justify-center shrink-0">
                  <img
                    src="/voli-mark-light.png"
                    alt="Voli"
                    className="w-3.5 h-3.5 object-contain"
                    draggable={false}
                  />
                </span>
              )}
              <div className="min-w-0">
                <h2 className="voli-heading text-[15px] text-[#111113] truncate">
                  {isFailed
                    ? 'Build stopped'
                    : project?.title && project.title !== 'New Project'
                    ? project.title
                    : 'Building your workspace'}
                </h2>
                <p className="text-[11.5px] text-zinc-500 truncate">
                  {isFailed
                    ? 'Generation did not finish'
                    : activeFile
                    ? `Writing ${activeFile.path.replace(/^\//, '')}`
                    : total === 0
                    ? 'Planning layout and component structure'
                    : 'Preparing live preview'}
                </p>
              </div>
            </div>

            {!isFailed && onCancelBuild && (
              <button
                type="button"
                disabled={cancelling}
                onClick={onCancelBuild}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#F5F4F0] hover:bg-rose-50 border border-black/[0.08] hover:border-rose-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:text-[#940d21] transition cursor-pointer disabled:opacity-50"
              >
                <Square size={8} fill="currentColor" />
                <span>{cancelling ? 'Stopping...' : 'Stop'}</span>
              </button>
            )}
          </div>

          {/* Harmonized Step Checklist */}
          <BuildStepsChecklist
            project={project}
            showHeader={false}
            showFilesToggle={false}
          />

          {/* Quiet Status Footer or Recovery */}
          {isFailed ? (
            <div className="rounded-2xl bg-[#FAF9F7] border border-rose-200/80 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-zinc-600 leading-relaxed">
                {project?.errorMessage ||
                  'Generation stopped early. Any credits charged for an incomplete build are refunded automatically.'}
              </p>
              <button
                type="button"
                disabled={retrying}
                onClick={onRetry}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111113] hover:bg-[#C8142E] text-white px-4 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={12} className={retrying ? 'animate-spin' : ''} />
                <span>{retrying ? 'Restarting...' : 'Retry (2 cr)'}</span>
              </button>
            </div>
          ) : (
            <div className="px-1 flex items-center justify-between text-[11.5px] text-zinc-400">
              <span>Preview will open automatically when ready</span>
              {total > 0 && (
                <span className="shrink-0 tabular-nums">
                  {completedCount} / {total} files
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
