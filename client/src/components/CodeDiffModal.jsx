import { useEffect, useMemo, useState } from 'react';
import { diffLines } from 'diff';
import { FileDiff, GitCompareArrows, X } from 'lucide-react';

export default function CodeDiffModal({ open, onClose, project }) {
  const versions = useMemo(
    () => [...(project?.versions || [])].sort((a, b) => a.versionNumber - b.versionNumber),
    [project?.versions]
  );

  const [baseVer, setBaseVer] = useState(1);
  const [targetVer, setTargetVer] = useState('current');
  const [selectedFile, setSelectedFile] = useState('');

  useEffect(() => {
    if (!open) return;
    if (versions.length >= 2) {
      setBaseVer(versions[versions.length - 2].versionNumber);
      setTargetVer('current');
    } else if (versions.length === 1) {
      setBaseVer(versions[0].versionNumber);
      setTargetVer('current');
    }
  }, [open, versions]);

  const baseFiles = useMemo(() => {
    const found = versions.find((v) => v.versionNumber === Number(baseVer));
    return found?.files || {};
  }, [versions, baseVer]);

  const targetFiles = useMemo(() => {
    if (targetVer === 'current') return project?.files || {};
    const found = versions.find((v) => v.versionNumber === Number(targetVer));
    return found?.files || {};
  }, [versions, targetVer, project?.files]);

  const fileDiffs = useMemo(() => {
    const allPaths = Array.from(
      new Set([...Object.keys(baseFiles), ...Object.keys(targetFiles)])
    ).sort();

    return allPaths.map((filePath) => {
      const oldText = typeof baseFiles[filePath] === 'string' ? baseFiles[filePath] : '';
      const newText = typeof targetFiles[filePath] === 'string' ? targetFiles[filePath] : '';
      const parts = diffLines(oldText, newText);

      let added = 0;
      let removed = 0;
      parts.forEach((part) => {
        const count = part.value.split('\n').filter((_, i, arr) => i < arr.length - 1 || part.value[part.value.length - 1] !== '\n').length;
        if (part.added) added += count;
        if (part.removed) removed += count;
      });

      const status = !oldText && newText ? 'added' : oldText && !newText ? 'deleted' : added || removed ? 'modified' : 'unchanged';
      return { filePath, parts, added, removed, status };
    });
  }, [baseFiles, targetFiles]);

  useEffect(() => {
    if (!open) return;
    const firstChanged = fileDiffs.find((f) => f.status !== 'unchanged') || fileDiffs[0];
    if (firstChanged && (!selectedFile || !fileDiffs.some((f) => f.filePath === selectedFile))) {
      setSelectedFile(firstChanged.filePath);
    }
  }, [open, fileDiffs, selectedFile]);

  if (!open) return null;

  const activeDiff = fileDiffs.find((f) => f.filePath === selectedFile) || fileDiffs[0];
  const changedCount = fileDiffs.filter((f) => f.status !== 'unchanged').length;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[82vh] rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <GitCompareArrows size={18} className="text-[#bb112a]" />
            <h3 className="voli-heading text-sm text-slate-900">
              Code Diff Viewer
            </h3>
            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
              {changedCount} changed {changedCount === 1 ? 'file' : 'files'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label className="text-slate-500 font-medium">Base:</label>
            <select
              value={baseVer}
              onChange={(e) => setBaseVer(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono text-slate-800"
            >
              {versions.map((v) => (
                <option key={v.versionNumber} value={v.versionNumber}>
                  v{v.versionNumber} ({v.label.slice(0, 26)})
                </option>
              ))}
            </select>

            <span className="text-slate-400">→</span>

            <label className="text-slate-500 font-medium">Compare:</label>
            <select
              value={targetVer}
              onChange={(e) => setTargetVer(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono text-slate-800"
            >
              <option value="current">Current Workspace</option>
              {versions.map((v) => (
                <option key={v.versionNumber} value={String(v.versionNumber)}>
                  v{v.versionNumber} ({v.label.slice(0, 26)})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onClose}
              className="ml-2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* File list */}
          <div className="w-64 shrink-0 border-r border-slate-200 overflow-y-auto p-2.5 space-y-1 bg-slate-50/40 thin-scrollbar">
            {fileDiffs.map((f) => {
              const active = activeDiff?.filePath === f.filePath;
              return (
                <button
                  key={f.filePath}
                  type="button"
                  onClick={() => setSelectedFile(f.filePath)}
                  className={`w-full text-left rounded-lg px-2.5 py-2 text-xs font-mono flex items-center justify-between gap-2 transition cursor-pointer ${
                    active
                      ? 'bg-rose-50 text-[#940d21] font-semibold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <FileDiff size={13} className="shrink-0 opacity-70" />
                    <span className="truncate">{f.filePath}</span>
                  </span>
                  {f.status !== 'unchanged' ? (
                    <span className="shrink-0 flex items-center gap-1 text-[10px]">
                      {f.added > 0 && <span className="text-emerald-600">+{f.added}</span>}
                      {f.removed > 0 && <span className="text-red-600">-{f.removed}</span>}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">-</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Diff content */}
          <div className="flex-1 overflow-auto bg-white font-mono text-xs leading-relaxed thin-scrollbar">
            {!activeDiff ? (
              <div className="p-8 text-center text-slate-400">No files available to compare.</div>
            ) : activeDiff.status === 'unchanged' ? (
              <div className="p-10 text-center text-slate-400 font-sans">
                No changes in <span className="font-mono text-slate-700">{activeDiff.filePath}</span> between these versions.
              </div>
            ) : (
              <div className="py-2">
                {activeDiff.parts.map((part, idx) => {
                  const lines = part.value.replace(/\n$/, '').split('\n');
                  return lines.map((line, lineIdx) => (
                    <div
                      key={`${idx}-${lineIdx}`}
                      className={`px-4 py-0.5 whitespace-pre-wrap break-all flex gap-3 ${
                        part.added
                          ? 'bg-emerald-50 text-emerald-950'
                          : part.removed
                          ? 'bg-red-50 text-red-950'
                          : 'text-slate-600'
                      }`}
                    >
                      <span
                        className={`select-none w-3 shrink-0 font-bold ${
                          part.added
                            ? 'text-emerald-600'
                            : part.removed
                            ? 'text-red-500'
                            : 'text-slate-300'
                        }`}
                      >
                        {part.added ? '+' : part.removed ? '-' : ' '}
                      </span>
                      <span>{line || ' '}</span>
                    </div>
                  ));
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
