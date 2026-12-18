import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  FileCode2,
  Folder,
  FolderOpen,
  GitCompareArrows,
  Loader2,
  MessageSquareText,
  Mic,
  Paperclip,
  RotateCcw,
  Search,
  Square,
  Wand2,
} from 'lucide-react';
import { projectAPI } from '../api/api';
import { useAppContext } from '../context/AppContext';
import { getEditableFilePaths } from '../utils/sandpackUtils';
import {
  ACCEPTED_ATTACHMENTS,
  createPastedTextAttachment,
  LONG_PASTE_THRESHOLD,
  MAX_ATTACHMENTS,
  processFilesToAttachments,
  serializeAttachmentsForApi,
} from '../utils/attachments';
import { AttachmentChips, MessageAttachmentBadges } from './AttachmentChips';
import BuildStepsChecklist from './BuildStepsChecklist';
import ModelPicker from './ModelPicker';

function buildTree(paths) {
  const rootFiles = [];
  const folders = {};

  for (const fullPath of paths) {
    const clean = fullPath.replace(/^\/+/, '');
    const parts = clean.split('/');
    if (parts.length === 1) {
      rootFiles.push({ name: parts[0], path: fullPath });
    } else {
      const folderName = parts[0];
      if (!folders[folderName]) folders[folderName] = [];
      folders[folderName].push({
        name: parts.slice(1).join('/'),
        path: fullPath,
      });
    }
  }

  return { rootFiles, folders };
}

function formatTimeAgo(iso) {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function renderInlineMarkdown(text) {
  const parts = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#111113]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c-${keyIdx++}`}
          className="rounded-md bg-black/[0.06] px-1.5 py-0.5 text-[11px] font-mono text-[#141416]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedMessageBody({ content, isError }) {
  const lines = String(content || '').split('\n');
  return (
    <div
      className={`space-y-1.5 text-[13px] leading-[1.6] break-words ${
        isError ? 'text-[#940d21]' : 'text-zinc-700'
      }`}
    >
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        const bulletMatch = trimmed.match(/^(?:[-•*]|\d+\.)\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="mt-2 h-1 w-1 rounded-full bg-zinc-400 shrink-0" />
              <span className="flex-1">{renderInlineMarkdown(bulletMatch[1])}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineMarkdown(trimmed)}</p>;
      })}
    </div>
  );
}

function parsePlanMessage(content = '') {
  const lines = String(content)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const headline = (lines[0] || 'Architecture plan')
    .replace(/\*\*/g, '')
    .replace(/:$/, '')
    .trim();
  const entries = [];
  for (const line of lines.slice(1)) {
    const m = line.match(/^[-*]\s*['"`]?(\/?[^'"`:\s]+)['"`]?\s*:\s*(.+)$/);
    if (m) {
      entries.push({ path: m[1].startsWith('/') ? m[1] : `/${m[1]}`, desc: m[2].trim() });
    }
  }
  return { headline, entries };
}

// Merge file creation events directly into a preceding planCard so there are no duplicate stacked cards
function groupMessagesForTimeline(messages, isGenerating = false) {
  const list = messages || [];
  const hasPlanOrFiles =
    isGenerating || list.some((m) => m.type === 'plan' || m.type === 'file');
  const items = [];

  for (const msg of list) {
    if (
      hasPlanOrFiles &&
      msg.role === 'assistant' &&
      msg.type === 'status' &&
      /^(Voli|AI Agent) is (planning|analyzing|reviewing)/i.test(String(msg.content || '').trim())
    ) {
      continue;
    }

    if (msg.role === 'assistant' && msg.type === 'plan') {
      const parsed = parsePlanMessage(msg.content);
      items.push({
        kind: 'planCard',
        id: `plan-${msg.id}`,
        msg,
        headline: parsed.headline,
        entries: parsed.entries,
        createdFiles: [],
      });
      continue;
    }

    if (msg.role === 'assistant' && msg.type === 'file' && msg.filePath) {
      const prev = items[items.length - 1];
      if (prev && prev.kind === 'planCard') {
        prev.createdFiles.push({ path: msg.filePath, label: msg.content, id: msg.id });
        continue;
      }
      if (prev && prev.kind === 'fileGroup') {
        prev.files.push({ path: msg.filePath, label: msg.content, id: msg.id });
        prev.createdAt = msg.createdAt;
      } else {
        items.push({
          kind: 'fileGroup',
          id: `fg-${msg.id}`,
          createdAt: msg.createdAt,
          files: [{ path: msg.filePath, label: msg.content, id: msg.id }],
        });
      }
      continue;
    }

    items.push({ kind: 'message', msg });
  }
  return items;
}

const STARTER_SUGGESTIONS = [
  'Tighten spacing and typography hierarchy',
  'Connect forms to App Data persistence',
];

export default function BuilderSidebar({
  project,
  onSendChat,
  onSendDiscuss,
  chatSending,
  onOpenVoiceCoBuilder,
  onOpenDiff,
  onRestoreVersion,
  onCancelBuild,
  externalPromptDraft = '',
  onConsumePromptDraft,
}) {
  const {
    activeFile,
    setActiveFile,
    setShowCode,
    selectedProvider,
    selectedModel,
  } = useAppContext();

  const [tab, setTab] = useState('chat'); // 'chat' | 'files'
  const [chatMode, setChatMode] = useState('build'); // 'build' | 'discuss'
  const [chatInput, setChatInput] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [fileQuery, setFileQuery] = useState('');
  const [openFolders, setOpenFolders] = useState({ components: true, pages: true });

  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const imgInputRef = useRef(null);

  const isGenerating = project?.status === 'pending' || project?.status === 'generating';
  const isCompleted = project?.status === 'completed';

  const filePaths = useMemo(
    () => getEditableFilePaths(project?.files || {}),
    [project?.files]
  );

  const filteredFilePaths = useMemo(() => {
    const q = fileQuery.trim().toLowerCase();
    if (!q) return filePaths;
    return filePaths.filter((p) => p.toLowerCase().includes(q));
  }, [filePaths, fileQuery]);

  const tree = useMemo(() => buildTree(filteredFilePaths), [filteredFilePaths]);

  const timeline = useMemo(
    () => groupMessagesForTimeline(project?.messages || [], isGenerating),
    [project?.messages, isGenerating]
  );

  const hasPlanCard = useMemo(
    () => timeline.some((entry) => entry.kind === 'planCard'),
    [timeline]
  );

  const userTurnCount = useMemo(
    () => (project?.messages || []).filter((m) => m.role === 'user').length,
    [project?.messages]
  );

  useEffect(() => {
    if (externalPromptDraft) {
      setTab('chat');
      setChatMode('build');
      setChatInput(externalPromptDraft);
      onConsumePromptDraft?.();
      setTimeout(() => textareaRef.current?.focus(), 60);
    }
  }, [externalPromptDraft, onConsumePromptDraft]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, [chatInput]);

  useEffect(() => {
    if (tab === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [project?.messages?.length, chatSending, tab]);

  const handleAttachFiles = async (fileList) => {
    const { added, errors } = await processFilesToAttachments(fileList, attachments.length);
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
      toast.success(
        added.length === 1
          ? `Attached ${added[0].name}`
          : `Attached ${added.length} files`
      );
    }
    if (errors.length > 0) {
      toast.error(errors[0]);
    }
  };

  const handlePaste = (e) => {
    const plainText = e.clipboardData?.getData('text/plain') || '';
    if (plainText.length >= LONG_PASTE_THRESHOLD && attachments.length < MAX_ATTACHMENTS) {
      e.preventDefault();
      const specChip = createPastedTextAttachment(plainText, attachments);
      if (specChip) {
        setAttachments((prev) => [...prev, specChip]);
        toast.success(`Long prompt (${specChip.lineCount} lines) attached as ${specChip.name}`);
      }
      return;
    }
    if (plainText.trim()) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    const files = [];
    for (const item of items) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      handleAttachFiles(files);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer?.files?.length) {
      handleAttachFiles(e.dataTransfer.files);
    }
  };

  const handleRefinePrompt = async () => {
    const trimmed = chatInput.trim();
    if (!trimmed || enhancing) return;
    setEnhancing(true);
    try {
      const data = await projectAPI.enhancePrompt({
        prompt: trimmed,
        provider: selectedProvider === 'auto' ? undefined : selectedProvider,
        model: selectedModel === 'auto' ? undefined : selectedModel,
      });
      if (data?.enhanced) {
        setChatInput(data.enhanced);
        toast.success('Prompt refined');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not refine prompt');
    } finally {
      setEnhancing(false);
    }
  };

  const submitPrompt = async () => {
    const trimmed = chatInput.trim();
    if ((!trimmed && attachments.length === 0) || chatSending || !isCompleted) return;

    const finalPrompt =
      trimmed ||
      `Use the attached ${attachments.length === 1 ? 'file' : 'files'} to update this product cleanly.`;
    const serialized = serializeAttachmentsForApi(attachments);
    const firstImg = serialized.find((a) => a.kind === 'image')?.dataUrl || null;
    setChatInput('');
    setAttachments([]);

    if (chatMode === 'discuss') {
      await onSendDiscuss(finalPrompt, { attachments: serialized });
    } else {
      await onSendChat(finalPrompt, { referenceImage: firstImg, attachments: serialized });
    }
  };

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    await submitPrompt();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitPrompt();
    }
  };

  const handleCopyText = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error('Could not copy');
    }
  };

  const handleSelectFile = (filePath) => {
    setActiveFile(filePath);
    setShowCode(true);
  };

  const toggleFolder = (folderName) => {
    setOpenFolders((prev) => ({ ...prev, [folderName]: !prev[folderName] }));
  };

  return (
    <aside
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFile) setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleDrop}
      className="relative w-[336px] lg:w-[376px] shrink-0 bg-[#F5F4F0] flex flex-col h-full select-none"
    >
      {/* Drag-and-drop files & images overlay */}
      {isDraggingFile && (
        <div className="absolute inset-2.5 z-50 rounded-2xl border-2 border-dashed border-[#C8142E] bg-white/95 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6 pointer-events-none">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-[#C8142E] flex items-center justify-center mb-2.5">
            <Paperclip size={18} />
          </div>
          <p className="text-sm font-semibold text-[#111113]">Drop images or files to attach</p>
          <p className="text-xs text-zinc-500 mt-1">
            Screenshots, specs, markdown, CSV, JSON, or code
          </p>
        </div>
      )}

      {/* ElevenLabs-style Minimal Underline Tabs */}
      <div className="px-4 pt-1 flex items-center gap-5 border-b border-black/[0.06] shrink-0">
        <button
          type="button"
          onClick={() => setTab('chat')}
          className={`relative pb-2.5 text-xs font-medium transition cursor-pointer ${
            tab === 'chat'
              ? 'text-[#111113] font-semibold'
              : 'text-zinc-500 hover:text-[#111113]'
          }`}
        >
          <span>Chat</span>
          {tab === 'chat' && (
            <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#111113]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab('files')}
          className={`relative pb-2.5 inline-flex items-center gap-1.5 text-xs font-medium transition cursor-pointer ${
            tab === 'files'
              ? 'text-[#111113] font-semibold'
              : 'text-zinc-500 hover:text-[#111113]'
          }`}
        >
          <span>Files</span>
          {filePaths.length > 0 && (
            <span className="rounded-full bg-black/[0.06] px-1.5 py-0.2 text-[10px] font-semibold text-zinc-600 tabular-nums">
              {filePaths.length}
            </span>
          )}
          {tab === 'files' && (
            <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#111113]" />
          )}
        </button>
      </div>

      {/* Tab Content */}
      {tab === 'chat' ? (
        <>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 thin-scrollbar select-text">
            {timeline.map((entry) => {
              // Harmonized Light-Editorial Architecture Plan Checklist (with integrated files toggle)
              if (entry.kind === 'planCard') {
                return (
                  <BuildStepsChecklist
                    key={entry.id}
                    project={project}
                    parsedEntries={entry.entries}
                    extraFiles={entry.createdFiles}
                    onSelectFile={handleSelectFile}
                    compact
                  />
                );
              }

              // Standalone file group (for later follow-up edits)
              if (entry.kind === 'fileGroup') {
                const isOpen = Boolean(expandedGroups[entry.id]);
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl border border-black/[0.08] bg-white overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.03)]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGroups((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))
                      }
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#FAF9F7] transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-4 h-4 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                          <Check size={10} strokeWidth={2.5} />
                        </span>
                        <span className="text-xs font-medium text-[#141416] truncate">
                          Updated {entry.files.length}{' '}
                          {entry.files.length === 1 ? 'file' : 'files'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-zinc-400 shrink-0">
                        <span>{isOpen ? 'Hide' : 'Inspect'}</span>
                        {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-3.5 pb-2.5 pt-2 border-t border-black/[0.05] bg-[#FAF9F7] flex flex-wrap gap-1.5">
                        {entry.files.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => handleSelectFile(f.path)}
                            className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] bg-white hover:border-[#C8142E]/40 hover:text-[#940d21] px-2 py-1 text-[11px] font-medium text-zinc-700 transition cursor-pointer"
                          >
                            <FileCode2 size={11} className="opacity-65" />
                            <span>{f.path.replace(/^\//, '')}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }

              const { msg } = entry;
              const isUser = msg.role === 'user';
              const isDiscuss = msg.type === 'discuss';
              const isFix = msg.type === 'fix';
              const isVoice = msg.type === 'voice';
              const isError = msg.type === 'error';
              const cleanUserText = String(msg.content || '').replace(/^\[Discuss\]\s*/i, '');

              // Base44 / ElevenLabs Calm Warm-Stone User Prompt Card
              if (isUser) {
                return (
                  <div key={msg.id} className="flex flex-col items-end">
                    <div className="max-w-[92%] rounded-2xl rounded-tr-md bg-[#E8E6E0] text-[#141416] px-3.5 py-2.5 text-[13px] leading-relaxed break-words whitespace-pre-line">
                      {isDiscuss && (
                        <div className="text-[11px] font-medium text-zinc-500 mb-1 flex items-center gap-1">
                          <MessageSquareText size={11} />
                          <span>Plan mode</span>
                        </div>
                      )}
                      {isVoice && (
                        <div className="text-[11px] font-medium text-[#940d21] mb-1 flex items-center gap-1">
                          <Mic size={11} />
                          <span>Voice command</span>
                        </div>
                      )}
                      <MessageAttachmentBadges attachments={msg.attachments} inverted={false} />
                      {cleanUserText}
                    </div>
                  </div>
                );
              }

              // Clean Editorial Voli Assistant Response
              const touchedFiles = Array.isArray(msg.filesTouched) ? msg.filesTouched : [];

              return (
                <div key={msg.id} className="group space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-[#0c0b0f] flex items-center justify-center shrink-0 overflow-hidden">
                        <img
                          src="/voli-mark-light.png"
                          alt="Voli"
                          className="w-3 h-3 object-contain"
                          draggable={false}
                        />
                      </span>
                      <span className="text-xs font-semibold text-[#111113]">Voli</span>

                      {isDiscuss && (
                        <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                          Plan
                        </span>
                      )}
                      {isFix && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                          Auto-Fix
                        </span>
                      )}
                      {isVoice && (
                        <span className="rounded-full bg-rose-50 border border-rose-200/70 px-2 py-0.5 text-[10px] font-medium text-[#940d21]">
                          Voice
                        </span>
                      )}
                    </div>

                    <span className="text-[10px] text-zinc-400">
                      {formatTimeAgo(msg.createdAt)}
                    </span>
                  </div>

                  <div className="pl-7">
                    <FormattedMessageBody content={msg.content} isError={isError} />

                    {touchedFiles.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {touchedFiles.map((fp) => (
                          <button
                            key={fp}
                            type="button"
                            onClick={() => handleSelectFile(fp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] bg-white hover:border-[#C8142E]/40 hover:text-[#940d21] px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition cursor-pointer"
                          >
                            <FileCode2 size={11} className="opacity-65" />
                            <span>{fp.replace(/^\//, '')}</span>
                          </button>
                        ))}
                        {onOpenDiff && (
                          <button
                            type="button"
                            onClick={onOpenDiff}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium text-zinc-500 hover:text-[#111113] hover:bg-black/[0.05] transition cursor-pointer"
                          >
                            <GitCompareArrows size={11} />
                            <span>Diff</span>
                          </button>
                        )}
                      </div>
                    )}

                    {!isError && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {isDiscuss && isCompleted && (
                          <button
                            type="button"
                            disabled={chatSending}
                            onClick={() => {
                              setChatMode('build');
                              onSendChat(
                                `Implement the plan we just discussed:\n${msg.content.slice(0, 600)}`,
                                {}
                              );
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#111113] hover:bg-[#C8142E] text-white px-3 py-1.5 text-[11px] font-medium transition cursor-pointer disabled:opacity-50"
                          >
                            <span>Build this plan</span>
                            <ArrowRight size={11} />
                          </button>
                        )}

                        {msg.versionNumber && onRestoreVersion && isCompleted && (
                          <button
                            type="button"
                            onClick={() => onRestoreVersion(msg.versionNumber)}
                            className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-medium text-zinc-400 hover:text-[#111113] hover:bg-black/[0.05] transition cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100"
                            title={`Restore snapshot v${msg.versionNumber}`}
                          >
                            <RotateCcw size={11} />
                            <span>Restore v{msg.versionNumber}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleCopyText(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-medium text-zinc-400 hover:text-[#111113] hover:bg-black/[0.05] transition cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100"
                          title="Copy message"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check size={11} className="text-emerald-600" />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={11} />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Live Checklist during initial planning before plan message lands */}
            {isGenerating && !hasPlanCard && (
              <BuildStepsChecklist
                project={project}
                compact
                showFilesToggle={false}
              />
            )}

            {/* Quiet Working Indicator */}
            {(chatSending || isGenerating) && (
              <div className="rounded-2xl bg-white border border-black/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-[0_1px_4px_rgba(0,0,0,0.03)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-4 h-4 grid grid-cols-2 place-items-center p-[2.5px] gap-[2px] shrink-0"
                    aria-hidden="true"
                  >
                    <span className="voli-step-dot voli-step-dot-1" />
                    <span className="voli-step-dot voli-step-dot-2" />
                    <span className="voli-step-dot voli-step-dot-4" />
                    <span className="voli-step-dot voli-step-dot-3" />
                  </span>
                  <span className="text-xs font-medium text-[#141416] truncate">
                    {isGenerating
                      ? 'Building your files...'
                      : chatMode === 'discuss'
                      ? 'Drafting plan...'
                      : 'Applying edits...'}
                  </span>
                </div>

                {isGenerating && onCancelBuild && (
                  <button
                    type="button"
                    onClick={onCancelBuild}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F5F4F0] hover:bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600 hover:text-[#940d21] transition cursor-pointer shrink-0"
                  >
                    <Square size={8} fill="currentColor" />
                    <span>Stop</span>
                  </button>
                )}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Subtle Non-Clipping Suggestions (only right after initial build, zero scroll cut-off) */}
          {isCompleted && userTurnCount <= 1 && !chatInput.trim() && !chatSending && (
            <div className="px-3.5 pb-2 flex flex-wrap gap-1.5">
              {STARTER_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setChatInput(suggestion);
                    textareaRef.current?.focus();
                  }}
                  className="rounded-xl bg-white/80 hover:bg-white border border-black/[0.07] hover:border-black/15 px-2.5 py-1 text-[11px] text-zinc-600 hover:text-[#111113] transition cursor-pointer"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          {/* Base44 / ElevenLabs Elevated White Composer */}
          <form onSubmit={handleChatSubmit} className="px-3 pb-3 pt-0.5 shrink-0">
            <div className="rounded-2xl bg-white border border-black/[0.09] shadow-[0_6px_24px_-12px_rgba(0,0,0,0.12)] focus-within:border-black/25 focus-within:shadow-[0_10px_28px_-12px_rgba(0,0,0,0.16)] transition-all">
              {attachments.length > 0 && (
                <div className="px-3 pt-2.5">
                  <AttachmentChips
                    attachments={attachments}
                    onRemove={(remId) =>
                      setAttachments((prev) => prev.filter((a) => a.id !== remId))
                    }
                    variant="light"
                  />
                </div>
              )}

              <textarea
                ref={textareaRef}
                data-lenis-prevent
                rows={2}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                disabled={chatSending || !isCompleted}
                placeholder={
                  isGenerating
                    ? 'Building your workspace...'
                    : chatMode === 'discuss'
                    ? 'Ask a question, drop files, or draft a plan...'
                    : 'Ask Voli to build or refine...'
                }
                className="w-full resize-none bg-transparent px-3.5 pt-3 pb-1.5 text-[13px] leading-relaxed text-[#141416] placeholder:text-zinc-400 focus:outline-none disabled:cursor-not-allowed max-h-[240px] overflow-y-auto thin-scrollbar"
              />

              <input
                ref={imgInputRef}
                type="file"
                multiple
                accept={ACCEPTED_ATTACHMENTS}
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) handleAttachFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              {/* Unified Calm Bottom Toolbar */}
              <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-1.5">
                {/* Left: Quiet Utility Icons */}
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={chatSending || !isCompleted}
                    onClick={() => imgInputRef.current?.click()}
                    title="Attach images or files"
                    aria-label="Attach images or files"
                    className="inline-flex items-center gap-1 p-1.5 rounded-lg text-zinc-500 hover:text-[#111113] hover:bg-black/[0.05] transition cursor-pointer disabled:opacity-35"
                  >
                    <Paperclip size={14} />
                    {attachments.length > 0 && (
                      <span className="rounded-full bg-[#111113] text-white px-1.5 text-[9px] font-bold">
                        {attachments.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!chatInput.trim() || enhancing || chatSending || !isCompleted}
                    onClick={handleRefinePrompt}
                    title="Refine prompt (1 cr)"
                    aria-label="Refine prompt"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-[#111113] hover:bg-black/[0.05] transition cursor-pointer disabled:opacity-30"
                  >
                    {enhancing ? (
                      <Loader2 size={14} className="animate-spin text-[#C8142E]" />
                    ) : (
                      <Wand2 size={14} />
                    )}
                  </button>

                  {onOpenVoiceCoBuilder && (
                    <button
                      type="button"
                      disabled={!isCompleted}
                      onClick={onOpenVoiceCoBuilder}
                      title="Voice Co-Builder"
                      aria-label="Voice Co-Builder"
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-[#C8142E] hover:bg-rose-50 transition cursor-pointer disabled:opacity-35"
                    >
                      <Mic size={14} />
                    </button>
                  )}

                  {/* Compact Build / Plan Mode Pill */}
                  <div className="ml-1 inline-flex items-center rounded-lg bg-[#F5F4F0] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setChatMode('build')}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition cursor-pointer ${
                        chatMode === 'build'
                          ? 'bg-white text-[#111113] font-semibold shadow-2xs'
                          : 'text-zinc-500 hover:text-[#111113]'
                      }`}
                    >
                      <Code2 size={10} />
                      <span>Build</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatMode('discuss')}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition cursor-pointer ${
                        chatMode === 'discuss'
                          ? 'bg-white text-[#111113] font-semibold shadow-2xs'
                          : 'text-zinc-500 hover:text-[#111113]'
                      }`}
                    >
                      <MessageSquareText size={10} />
                      <span>Plan</span>
                    </button>
                  </div>
                </div>

                {/* Right: Modern Model Picker + Obsidian Send Button */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <ModelPicker direction="up" align="right" variant="studio" />

                  {isGenerating && onCancelBuild ? (
                    <button
                      type="button"
                      onClick={onCancelBuild}
                      aria-label="Stop generation"
                      title="Stop build"
                      className="w-7 h-7 rounded-xl bg-[#C8142E] hover:bg-[#a90f25] text-white flex items-center justify-center shrink-0 transition cursor-pointer"
                    >
                      <Square size={10} fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={
                        (!chatInput.trim() && attachments.length === 0) ||
                        chatSending ||
                        !isCompleted
                      }
                      aria-label="Send prompt"
                      title={
                        chatMode === 'discuss'
                          ? 'Send plan prompt (1 cr)'
                          : 'Apply build edit (2 cr)'
                      }
                      className="w-7 h-7 rounded-xl bg-[#111113] hover:bg-[#C8142E] text-white flex items-center justify-center shrink-0 transition disabled:opacity-25 cursor-pointer"
                    >
                      {chatSending ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <ArrowUp size={14} />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>
        </>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden px-3 py-3">
          <div className="rounded-2xl bg-white border border-black/[0.08] flex-1 flex flex-col overflow-hidden">
            <div className="p-2.5 border-b border-black/[0.06]">
              <div className="flex items-center gap-2 rounded-xl bg-[#F5F4F0] px-2.5 py-1.5 focus-within:ring-1 focus-within:ring-black/15 transition">
                <Search size={13} className="text-zinc-400 shrink-0" />
                <input
                  type="text"
                  value={fileQuery}
                  onChange={(e) => setFileQuery(e.target.value)}
                  placeholder="Filter files..."
                  className="w-full bg-transparent text-xs text-[#141416] placeholder:text-zinc-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 thin-scrollbar">
              {filteredFilePaths.length === 0 ? (
                <div className="text-center py-10 text-xs text-zinc-400">
                  {filePaths.length === 0
                    ? 'Files will appear here as Voli builds your product.'
                    : 'No files match your filter.'}
                </div>
              ) : (
                <div className="space-y-0.5">
                  {tree.rootFiles.map((file) => {
                    const isSelected = activeFile === file.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => handleSelectFile(file.path)}
                        className={`w-full flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#F5F4F0] text-[#111113] font-semibold'
                            : 'text-zinc-700 hover:bg-[#FAF9F7]'
                        }`}
                      >
                        <FileCode2 size={13} className="shrink-0 opacity-60" />
                        <span className="truncate">{file.name}</span>
                      </button>
                    );
                  })}

                  {Object.entries(tree.folders).map(([folderName, folderFiles]) => {
                    const isOpen = openFolders[folderName] ?? true;
                    return (
                      <div key={folderName} className="pt-1">
                        <button
                          type="button"
                          onClick={() => toggleFolder(folderName)}
                          className="w-full flex items-center gap-1.5 rounded-xl px-2 py-1 text-[11px] font-semibold text-zinc-500 hover:bg-[#FAF9F7] transition cursor-pointer"
                        >
                          {isOpen ? (
                            <ChevronDown size={12} className="shrink-0" />
                          ) : (
                            <ChevronRight size={12} className="shrink-0" />
                          )}
                          {isOpen ? (
                            <FolderOpen size={13} className="text-zinc-400 shrink-0" />
                          ) : (
                            <Folder size={13} className="text-zinc-400 shrink-0" />
                          )}
                          <span className="truncate">{folderName}</span>
                        </button>

                        {isOpen && (
                          <div className="pl-4 mt-0.5 space-y-0.5">
                            {folderFiles.map((file) => {
                              const isSelected = activeFile === file.path;
                              return (
                                <button
                                  key={file.path}
                                  type="button"
                                  onClick={() => handleSelectFile(file.path)}
                                  className={`w-full flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs transition cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#F5F4F0] text-[#111113] font-semibold'
                                      : 'text-zinc-700 hover:bg-[#FAF9F7]'
                                  }`}
                                >
                                  <FileCode2 size={13} className="shrink-0 opacity-60" />
                                  <span className="truncate">{file.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
