import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';

export default function SecurityScanModal({
  open,
  onClose,
  scan,
  scanning,
  fixing,
  onRunScan,
  onAutoFix,
  onPublish,
  isPublished,
}) {
  if (!open) return null;

  const score = scan?.score ?? 100;
  const findings = scan?.findings || [];
  const scoreColor =
    score >= 85 ? 'text-emerald-600' : score >= 60 ? 'text-amber-600' : 'text-[#C8142E]';

  return (
    <div
      className="voli-backdrop-enter fixed inset-0 z-[75] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="voli-modal-enter w-full max-w-2xl max-h-[84vh] rounded-2xl bg-[#FAF9F6] shadow-2xl ring-1 ring-black/10 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Obsidian Header */}
        <div className="px-6 py-4 bg-[#0c0b0f] text-white flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {score >= 85 ? (
              <ShieldCheck size={18} className="text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert size={18} className="text-amber-400 shrink-0" />
            )}
            <div>
              <h3 className="voli-heading text-[15px] text-white">Pre-Publish Security Scan</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Inspects generated files for exposed secrets, XSS patterns, and unsafe links
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
            aria-label="Close security scan"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 thin-scrollbar">
          {scanning && !scan ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-zinc-500">
              <Loader2 size={22} className="animate-spin text-[#C8142E]" />
              <span className="text-xs font-medium">Scanning generated project files...</span>
            </div>
          ) : (
            <>
              {/* Score Sheet */}
              <div className="rounded-2xl bg-white border border-black/[0.08] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-5">
                  <div className={`voli-heading text-4xl tabular-nums ${scoreColor}`}>
                    {score}
                    <span className="text-sm font-medium text-zinc-400">/100</span>
                  </div>
                  <div>
                    <div className="voli-heading text-sm text-[#111113]">
                      {findings.length === 0
                        ? 'All security checks passed'
                        : `${findings.length} security ${
                            findings.length === 1 ? 'finding' : 'findings'
                          } detected`}
                    </div>
                    <div className="text-xs text-zinc-500 mt-0.5">
                      {scan?.summary?.filesScanned || 0} files scanned ·{' '}
                      {scan?.summary?.critical || 0} critical · {scan?.summary?.warning || 0}{' '}
                      warnings · {scan?.summary?.info || 0} notes
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={scanning}
                  onClick={onRunScan}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-[#FAF9F6] hover:bg-zinc-200/70 px-3.5 py-1.5 text-xs font-semibold text-[#111113] transition cursor-pointer"
                >
                  <RefreshCw size={12} className={scanning ? 'animate-spin' : ''} />
                  <span>Re-scan</span>
                </button>
              </div>

              {/* Findings */}
              {findings.length === 0 ? (
                <div className="rounded-2xl bg-white border border-black/[0.07] p-7 text-center">
                  <CheckCircle2 size={24} className="mx-auto text-emerald-600 mb-2.5" />
                  <p className="voli-heading text-sm text-[#111113]">
                    No vulnerabilities or exposed secrets found
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto leading-relaxed">
                    Your React files passed XSS, eval, hardcoded key, HTTPS, and link hygiene checks.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {findings.map((f) => {
                    const badgeClass =
                      f.severity === 'critical'
                        ? 'bg-rose-50 text-[#940D21]'
                        : f.severity === 'warning'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-zinc-100 text-zinc-700';

                    return (
                      <div
                        key={f.id}
                        className="rounded-xl border border-black/[0.08] p-4 bg-white space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {f.severity === 'critical' ? (
                              <ShieldAlert size={14} className="text-[#C8142E] shrink-0" />
                            ) : f.severity === 'warning' ? (
                              <AlertTriangle size={14} className="text-amber-600 shrink-0" />
                            ) : (
                              <Info size={14} className="text-zinc-500 shrink-0" />
                            )}
                            <span className="text-xs font-semibold text-[#111113]">{f.title}</span>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${badgeClass}`}
                          >
                            {f.severity}
                          </span>
                        </div>

                        <div className="text-[11px] text-zinc-400">
                          {f.filePath}:{f.line}
                        </div>

                        <p className="text-xs text-zinc-600 leading-relaxed">{f.description}</p>

                        {f.snippet && (
                          <pre className="rounded-lg bg-[#FAF9F6] border border-black/[0.06] px-3 py-2 text-[11px] font-mono text-zinc-700 overflow-x-auto">
                            {f.snippet}
                          </pre>
                        )}

                        <p className="text-[11px] text-emerald-700 font-medium">
                          Fix: {f.fixHint}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-black/[0.08] bg-white flex flex-wrap items-center justify-between gap-2">
          {findings.length > 0 ? (
            <button
              type="button"
              disabled={fixing}
              onClick={onAutoFix}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C8142E] hover:bg-[#A81026] text-white px-4 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              {fixing ? <Loader2 size={13} className="animate-spin" /> : <Wrench size={13} />}
              <span>{fixing ? 'Fixing issues...' : 'Auto-fix with Voli'}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Ready to publish
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-black/[0.1] bg-white hover:bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-700 cursor-pointer"
            >
              Close
            </button>
            {!isPublished && onPublish && (
              <button
                type="button"
                onClick={async () => {
                  await onPublish();
                  onClose();
                }}
                className="rounded-full bg-[#111113] hover:bg-zinc-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Publish site
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
