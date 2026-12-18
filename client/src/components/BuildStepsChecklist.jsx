import { useState } from 'react';
import { ChevronDown, ChevronRight, FileCode2 } from 'lucide-react';

function DoneCircleIcon({ dark }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      className={`shrink-0 ${dark ? 'text-zinc-500' : 'text-zinc-400'}`}
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.25" />
      <path
        d="M5.25 8.15L7.1 10L10.85 6.1"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ActiveFourDotsIcon({ dark }) {
  const dotCls = dark ? 'voli-step-dot voli-step-dot-light' : 'voli-step-dot';
  return (
    <span
      className="w-4 h-4 grid grid-cols-2 place-items-center p-[2.5px] gap-[2px] shrink-0"
      aria-hidden="true"
    >
      <span className={`${dotCls} voli-step-dot-1`} />
      <span className={`${dotCls} voli-step-dot-2`} />
      <span className={`${dotCls} voli-step-dot-4`} />
      <span className={`${dotCls} voli-step-dot-3`} />
    </span>
  );
}

function PendingCircleIcon({ dark }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      className={`shrink-0 ${dark ? 'text-zinc-600' : 'text-zinc-300'}`}
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

function FailedCircleIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      className="shrink-0 text-[#C8142E]"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.25" />
      <path
        d="M5.75 5.75L10.25 10.25M10.25 5.75L5.75 10.25"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

function humanizeFileName(filePath = '') {
  const base =
    String(filePath)
      .replace(/^\/+/, '')
      .split('/')
      .pop()
      ?.replace(/\.(jsx?|tsx?|css|json)$/i, '') || '';

  const overrides = {
    App: 'app shell',
    styles: 'design tokens',
    Header: 'header',
    Navbar: 'navigation',
    Hero: 'hero section',
    Features: 'features',
    Pricing: 'pricing',
    Testimonials: 'testimonials',
    CallToAction: 'call to action',
    CTA: 'call to action',
    Footer: 'footer',
    Sidebar: 'sidebar',
    Topbar: 'top bar',
    Dashboard: 'dashboard',
    Analytics: 'analytics',
    Settings: 'settings',
  };

  if (overrides[base]) return overrides[base];

  return base
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .trim()
    .toLowerCase();
}

function formatNameList(names = []) {
  const clean = Array.from(new Set(names.filter(Boolean))).slice(0, 3);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} and ${clean[1]}`;
  return `${clean[0]}, ${clean[1]}, and ${clean[2]}`;
}

function computeGroupStatus(files, isCompleted, isFailed) {
  if (isCompleted) return 'done';
  if (!files || files.length === 0) return 'pending';
  const doneCount = files.filter((f) => f.status === 'completed').length;
  const hasActive = files.some((f) => f.status === 'active');
  if (doneCount === files.length) return 'done';
  if (hasActive || doneCount > 0) return isFailed ? 'failed' : 'in_progress';
  return 'pending';
}

export function deriveBuildSteps(project, parsedEntries = []) {
  const status = project?.status || 'completed';
  const isCompleted = status === 'completed';
  const isFailed = status === 'failed';

  const planned =
    Array.isArray(project?.plannedFiles) && project.plannedFiles.length > 0
      ? project.plannedFiles
      : (parsedEntries || []).map((e) => ({
          path: e.path,
          description: e.desc,
          status: isCompleted ? 'completed' : 'pending',
        }));

  const isFoundation = (p) => {
    const clean = String(p || '').replace(/^\/+/, '').toLowerCase();
    return (
      clean === 'app.js' ||
      clean === 'app.jsx' ||
      clean === 'styles.css' ||
      clean === 'index.css' ||
      clean.startsWith('utils/') ||
      clean.startsWith('data/') ||
      clean.startsWith('lib/')
    );
  };

  const foundationFiles = planned.filter((f) => isFoundation(f.path));
  const uiFiles = planned.filter((f) => !isFoundation(f.path));
  const splitIdx = Math.ceil(uiFiles.length / 2);
  const primaryUiFiles = uiFiles.slice(0, splitIdx);
  const secondaryUiFiles = uiFiles.slice(splitIdx);

  const primaryList = formatNameList(primaryUiFiles.map((f) => humanizeFileName(f.path)));
  const secondaryList = formatNameList(secondaryUiFiles.map((f) => humanizeFileName(f.path)));

  const planDone = planned.length > 0 || isCompleted;
  const foundationStatus = !planDone
    ? 'pending'
    : computeGroupStatus(foundationFiles, isCompleted, isFailed);
  const primaryStatus = !planDone
    ? 'pending'
    : computeGroupStatus(primaryUiFiles, isCompleted, isFailed);
  const secondaryStatus = !planDone
    ? 'pending'
    : computeGroupStatus(secondaryUiFiles, isCompleted, isFailed);

  const allFilesReady =
    planned.length > 0 && planned.every((f) => f.status === 'completed');

  const rawSteps = [
    {
      id: 'plan',
      title: 'Plan architecture and component layout',
      status: planDone ? 'done' : isFailed ? 'failed' : 'in_progress',
    },
    {
      id: 'foundation',
      title: 'Configure styles, typography, and app shell',
      status: foundationStatus,
    },
    {
      id: 'primary-ui',
      title: primaryList
        ? `Build ${primaryList}`
        : 'Build navigation and primary sections',
      status: primaryStatus,
    },
    {
      id: 'secondary-ui',
      title: secondaryList
        ? `Create ${secondaryList}`
        : 'Wire interactive sections and product views',
      status: secondaryStatus,
    },
    {
      id: 'verify',
      title: 'Assemble bundle and verify live preview',
      status: isCompleted
        ? 'done'
        : allFilesReady
        ? isFailed
          ? 'failed'
          : 'in_progress'
        : 'pending',
    },
  ];

  let seenActive = false;
  let seenIncomplete = false;
  const normalized = rawSteps.map((step) => {
    if (step.status === 'done') return step;
    if (step.status === 'failed') {
      seenIncomplete = true;
      seenActive = true;
      return step;
    }
    if (step.status === 'in_progress') {
      if (!seenActive) {
        seenActive = true;
        seenIncomplete = true;
        return step;
      }
      seenIncomplete = true;
      return { ...step, status: 'pending' };
    }
    if (!seenActive && !seenIncomplete && !isCompleted && !isFailed) {
      seenActive = true;
      seenIncomplete = true;
      return { ...step, status: 'in_progress' };
    }
    seenIncomplete = true;
    return step;
  });

  return { steps: normalized, files: planned };
}

export default function BuildStepsChecklist({
  project,
  parsedEntries = [],
  extraFiles = [],
  onSelectFile,
  compact = false,
  dark = false,
  showHeader = true,
  showFilesToggle = true,
}) {
  const [filesOpen, setFilesOpen] = useState(false);
  const { steps, files } = deriveBuildSteps(project, parsedEntries);
  const doneCount = steps.filter((s) => s.status === 'done').length;

  const fileList = (() => {
    const raw =
      parsedEntries.length > 0
        ? parsedEntries
        : extraFiles.length > 0
        ? extraFiles
        : files.map((f) => ({
            path: f.path,
            desc: f.description || '',
          }));
    const seen = new Set();
    return raw.filter((item) => {
      const key = String(item.path || '').replace(/^\/+/, '');
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  })();

  return (
    <div
      data-voli-plan-checklist="true"
      className={`rounded-2xl overflow-hidden transition ${
        dark
          ? 'bg-[#0c0b0f] border border-white/[0.1] shadow-[0_14px_34px_-18px_rgba(0,0,0,0.55)]'
          : 'bg-white border border-black/[0.08] shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)]'
      } ${compact ? '' : 'w-full'}`}
    >
      {showHeader && (
        <div
          className={`px-4 py-2.5 border-b flex items-center justify-between text-[11.5px] ${
            dark
              ? 'border-white/[0.07] text-zinc-400'
              : 'border-black/[0.05] text-zinc-500'
          }`}
        >
          <span className={`font-medium ${dark ? 'text-zinc-200' : 'text-[#141416]'}`}>
            Architecture plan
          </span>
          <span className="tabular-nums text-[11px]">
            {doneCount} of {steps.length}
          </span>
        </div>
      )}

      <ul
        className={compact ? 'px-4 py-3 space-y-2.5' : 'px-5 py-4 space-y-3.5'}
        aria-label="Architecture plan steps"
      >
        {steps.map((step) => {
          const isDone = step.status === 'done';
          const isActive = step.status === 'in_progress';
          const isFailed = step.status === 'failed';

          return (
            <li
              key={step.id}
              data-step-status={step.status}
              className="flex items-start gap-2.5"
            >
              <span className={compact ? 'mt-[2px]' : 'mt-[3px]'}>
                {isDone ? (
                  <DoneCircleIcon dark={dark} />
                ) : isActive ? (
                  <ActiveFourDotsIcon dark={dark} />
                ) : isFailed ? (
                  <FailedCircleIcon />
                ) : (
                  <PendingCircleIcon dark={dark} />
                )}
              </span>

              <span
                className={`${compact ? 'text-[12.5px]' : 'text-[13.5px]'} leading-snug tracking-[-0.01em] transition-colors ${
                  isDone
                    ? dark
                      ? 'text-zinc-500 font-normal'
                      : 'text-zinc-400 font-normal'
                    : isActive
                    ? dark
                      ? 'text-white font-medium'
                      : 'text-[#111113] font-medium'
                    : isFailed
                    ? dark
                      ? 'text-rose-300 font-medium'
                      : 'text-[#940d21] font-medium'
                    : dark
                    ? 'text-zinc-300 font-normal'
                    : 'text-zinc-600 font-normal'
                }`}
              >
                {step.title}
              </span>
            </li>
          );
        })}
      </ul>

      {showFilesToggle && fileList.length > 0 && (
        <div
          className={`border-t ${
            dark ? 'border-white/[0.07]' : 'border-black/[0.05]'
          }`}
        >
          <button
            type="button"
            onClick={() => setFilesOpen((prev) => !prev)}
            className={`w-full px-4 py-2 flex items-center justify-between text-[11px] transition cursor-pointer ${
              dark
                ? 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.03]'
                : 'text-zinc-500 hover:text-[#111113] hover:bg-[#FAF9F7]'
            }`}
          >
            <span>
              {fileList.length} {fileList.length === 1 ? 'file' : 'files'} created
            </span>
            <span className="inline-flex items-center gap-1 font-medium">
              <span>{filesOpen ? 'Hide files' : 'Inspect'}</span>
              {filesOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </span>
          </button>

          {filesOpen && (
            <div
              className={`border-t px-3 py-2.5 flex flex-wrap gap-1.5 max-h-48 overflow-y-auto thin-scrollbar ${
                dark
                  ? 'border-white/[0.06] bg-white/[0.02]'
                  : 'border-black/[0.05] bg-[#FAF9F7]'
              }`}
            >
              {fileList.map((item, idx) => {
                const cleanPath = String(item.path || '').replace(/^\/+/, '');
                const interactive = typeof onSelectFile === 'function';
                return (
                  <button
                    key={`${cleanPath}-${idx}`}
                    type="button"
                    disabled={!interactive}
                    onClick={() => interactive && onSelectFile(item.path)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                      dark
                        ? 'border-white/[0.08] bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09]'
                        : 'border-black/[0.08] bg-white text-zinc-700 hover:border-[#C8142E]/40 hover:text-[#940d21]'
                    } ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <FileCode2 size={11} className="opacity-65 shrink-0" />
                    <span className="truncate max-w-[180px]">{cleanPath}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
