import { useState } from 'react';
import { FileCode2, FileText, Image as ImageIcon, X } from 'lucide-react';
import { formatFileSize } from '../utils/attachments';

function isCodeFile(name = '') {
  return /\.(jsx?|tsx?|css|html?|json|svg|sql|ya?ml|xml)$/i.test(name);
}

export function AttachmentChips({ attachments = [], onRemove, variant = 'light' }) {
  const [previewItem, setPreviewItem] = useState(null);

  if (!attachments || attachments.length === 0) return null;

  const isDark = variant === 'dark';

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {attachments.map((item) => {
          if (item.kind === 'image' && item.dataUrl) {
            return (
              <div
                key={item.id}
                data-attachment-chip={item.name}
                className={`group relative inline-flex items-center gap-2 rounded-xl border p-1 pr-2 text-left transition ${
                  isDark
                    ? 'bg-white/[0.06] border-white/15 text-zinc-200'
                    : 'bg-[#FAF9F6] border-black/[0.09] text-zinc-800'
                }`}
              >
                <img
                  src={item.dataUrl}
                  alt={item.name}
                  className="w-10 h-8 object-cover rounded-lg border border-black/10 shrink-0"
                />
                <div className="min-w-0 max-w-[120px]">
                  <div className="text-[11px] font-medium truncate">{item.name}</div>
                  <div className="text-[10px] text-zinc-400">{formatFileSize(item.size)}</div>
                </div>
                {onRemove && (
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className={`p-1 rounded-md transition cursor-pointer ${
                      isDark
                        ? 'text-zinc-400 hover:text-white hover:bg-white/10'
                        : 'text-zinc-400 hover:text-zinc-900 hover:bg-black/[0.06]'
                    }`}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          }

          const Icon = isCodeFile(item.name) ? FileCode2 : FileText;
          const lineMeta = item.lineCount
            ? `${item.lineCount} lines · ${formatFileSize(item.size)}`
            : formatFileSize(item.size);

          return (
            <div
              key={item.id}
              data-attachment-chip={item.name}
              className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition ${
                isDark
                  ? 'bg-white/[0.06] border-white/15 text-zinc-200'
                  : 'bg-[#FAF9F6] border-black/[0.09] text-zinc-800'
              }`}
            >
              <button
                type="button"
                onClick={() => item.textContent && setPreviewItem(item)}
                title={item.textContent ? 'Click to preview attached spec' : item.name}
                className="inline-flex items-center gap-2 min-w-0 text-left cursor-pointer"
              >
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                    isDark
                      ? 'bg-white/10 text-zinc-200'
                      : 'bg-white border border-black/[0.07] text-zinc-600'
                  }`}
                >
                  <Icon size={12} />
                </span>
                <div className="min-w-0 max-w-[170px]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium truncate">{item.name}</span>
                    {item.isPastedSpec && (
                      <span
                        className={`rounded px-1 py-0.2 text-[9px] font-semibold shrink-0 ${
                          isDark
                            ? 'bg-white/15 text-zinc-200'
                            : 'bg-[#111113] text-white'
                        }`}
                      >
                        Pasted
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">{lineMeta}</div>
                </div>
              </button>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  aria-label={`Remove ${item.name}`}
                  className={`p-1 rounded-md transition cursor-pointer ${
                    isDark
                      ? 'text-zinc-400 hover:text-white hover:bg-white/10'
                      : 'text-zinc-400 hover:text-zinc-900 hover:bg-black/[0.06]'
                  }`}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Quick Spec Preview Modal when clicking a pasted/text chip */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-[130] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            data-lenis-prevent
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[80vh] rounded-2xl bg-white border border-black/10 shadow-2xl overflow-hidden flex flex-col text-[#141416]"
          >
            <div className="px-5 py-3.5 border-b border-black/[0.07] bg-[#FAF9F7] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{previewItem.name}</div>
                <div className="text-[11px] text-zinc-500">
                  {previewItem.textContent?.length.toLocaleString()} characters ·{' '}
                  {formatFileSize(previewItem.size)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-[#111113] hover:bg-black/[0.05] cursor-pointer"
                aria-label="Close spec preview"
              >
                <X size={15} />
              </button>
            </div>
            <pre className="flex-1 overflow-y-auto p-5 text-xs leading-relaxed font-mono text-zinc-700 whitespace-pre-wrap break-words thin-scrollbar">
              {previewItem.textContent}
            </pre>
          </div>
        </div>
      )}
    </>
  );
}

export function MessageAttachmentBadges({ attachments = [], inverted = true }) {
  if (!Array.isArray(attachments) || attachments.length === 0) return null;

  return (
    <div className="mb-1.5 flex flex-wrap gap-1.5">
      {attachments.map((att, idx) => {
        const Icon =
          att.kind === 'image' ? ImageIcon : isCodeFile(att.name) ? FileCode2 : FileText;
        return (
          <span
            key={`${att.name}-${idx}`}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium ${
              inverted ? 'bg-white/15 text-zinc-100' : 'bg-black/[0.06] text-zinc-700'
            }`}
          >
            <Icon size={10} />
            <span className="max-w-[150px] truncate">{att.name}</span>
          </span>
        );
      })}
    </div>
  );
}
