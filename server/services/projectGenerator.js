import crypto from 'node:crypto';
import pMap from 'p-map';
import { z } from 'zod';
import { waitUntil } from '@vercel/functions';
import { projectStore, userStore } from '../repositories/store.js';
import {
  createModelForProvider,
  extractJsonFromText,
  generateWithRetry,
  stripCodeFences,
} from './aiProvider.js';
import {
  applyDemoChatRevision,
  createDemoPlan,
  generateDemoFileCode,
} from './demoTemplates.js';
import { generateVoiceWidgetComponentCode } from './voiceService.js';

const MAX_CONCURRENCY = Math.max(1, parseInt(process.env.MAX_CONCURRENCY || '4', 10));
const activeBuildControllers = new Map();

// Live-verified HTTP 200 Unsplash imagery catalog so generated apps never render broken 404 photos
const VERIFIED_PHOTOS = {
  workspace: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
  desk: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80',
  studio: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80',
  code: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=1200&q=80',
  dashboard: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
  mobile: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=1200&q=80',
  designSystem: 'https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1200&q=80',
  ai: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1200&q=80',
  editorial: 'https://images.unsplash.com/photo-1545235617-9465d2a55698?auto=format&fit=crop&w=1200&q=80',
  coffee: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80',
  product: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=80',
  fashion: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&q=80',
  portrait: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
  team: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
  interior: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
  darkTech: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
};

const VERIFIED_PHOTO_LIST = Object.values(VERIFIED_PHOTOS);
const VERIFIED_PHOTO_SET = new Set(VERIFIED_PHOTO_LIST);

const VERIFIED_PHOTO_PROMPT_BLOCK = Object.entries(VERIFIED_PHOTOS)
  .map(([label, url]) => `- ${label}: ${url}`)
  .join('\n');

function repairHallucinatedPhotoUrls(code = '') {
  if (!code || typeof code !== 'string') return code;
  let idx = 0;
  return code.replace(/https:\/\/images\.unsplash\.com\/photo-[a-zA-Z0-9_-]+(?:\?[^'"`\s)]*)?/g, (match) => {
    const baseId = match.split('?')[0];
    for (const valid of VERIFIED_PHOTO_SET) {
      if (valid.startsWith(baseId)) return valid;
    }
    const replacement = VERIFIED_PHOTO_LIST[idx % VERIFIED_PHOTO_LIST.length];
    idx += 1;
    return replacement;
  });
}

function sanitizeGeneratedCss(rawCss = '') {
  if (!rawCss || typeof rawCss !== 'string') return '';
  // Remove bare element rules on button/a/input/nav/header/footer that break Tailwind utility styling
  let cleaned = rawCss.replace(
    /(^|\n)\s*(?:button|a|nav|header|footer|input|select|textarea)\s*(?::hover|:focus)?\s*\{[^}]*\}/gi,
    '\n'
  );
  return cleaned.replace(/\n{3,}/g, '\n\n').trim();
}

export function cancelProjectBuild(projectId) {
  const key = String(projectId);
  const controller = activeBuildControllers.get(key);
  if (controller) {
    controller.abort(new Error('Build cancelled by user.'));
    activeBuildControllers.delete(key);
    return true;
  }
  return false;
}

const planSchema = z.object({
  title: z.string().min(1).max(80),
  summary: z.string().optional().default(''),
  designSystem: z.string().optional().default(''),
  layoutBlueprint: z.string().optional().default(''),
  dataModel: z.string().optional().default(''),
  files: z
    .array(
      z.object({
        path: z.string().min(1),
        description: z.string().min(1),
      })
    )
    .min(3)
    .max(12),
});

const chatEditPlanSchema = z.object({
  summary: z.string().min(1),
  edits: z
    .array(
      z.object({
        path: z.string().min(1),
        instructions: z.string().min(1),
      })
    )
    .min(1)
    .max(10),
});

const chatRevisionSchema = z.object({
  summary: z.string().min(1),
  updatedFiles: z.record(z.string(), z.string()),
});

const CHAT_EDIT_SYSTEM_PROMPT = `You are a principal React + Tailwind code-editing agent inside Voli.
Apply the requested visual, copy, or client review pin feedback cleanly to ONLY the exact existing file(s) needed from the project.

Return ONLY valid JSON with this exact shape (no markdown fences, no extra commentary):
{
  "summary": "Clear 1-sentence summary of the exact change applied",
  "updatedFiles": {
    "<EXACT existing file path from the project>": "COMPLETE updated file code"
  }
}

CRITICAL RULES:
- Use ONLY exact existing file paths from the project files provided (never invent a new file path if an existing component already handles that section).
- Every value in "updatedFiles" MUST be the complete, valid file contents (never partial diffs or ellipses).
- Keep all imports, JSX syntax, Tailwind classes, and component exports valid.
- Avoid em dashes, en dashes, AI buzzwords, and Bot or Sparkles icons.`;

function makeMsg(role, content, type = 'text', filePath = null, extra = {}) {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    type,
    filePath,
    ...extra,
    createdAt: new Date().toISOString(),
  };
}

function normalizeFilePath(p) {
  let clean = String(p || '').trim();
  if (!clean.startsWith('/')) clean = `/${clean}`;
  clean = clean.replace(/^\/src\//, '/');
  return clean;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function splitAttachments(attachments = [], legacyReferenceImage = null) {
  const imageDataUrls = [];
  const fileBlocks = [];
  const meta = [];

  if (Array.isArray(attachments)) {
    for (const item of attachments.slice(0, 6)) {
      if (!item || typeof item !== 'object') continue;
      if (item.kind === 'image' && item.dataUrl) {
        imageDataUrls.push(item.dataUrl);
        meta.push({ kind: 'image', name: item.name || 'image.jpg', size: item.size || 0 });
      } else if (item.kind === 'file' && item.textContent) {
        fileBlocks.push(
          `=== ATTACHED FILE: ${item.name || 'document.txt'} ===\n${String(item.textContent).slice(0, 45000)}`
        );
        meta.push({ kind: 'file', name: item.name || 'document.txt', size: item.size || 0 });
      }
    }
  }

  if (
    imageDataUrls.length === 0 &&
    typeof legacyReferenceImage === 'string' &&
    legacyReferenceImage.startsWith('data:image/')
  ) {
    imageDataUrls.push(legacyReferenceImage);
    meta.push({ kind: 'image', name: 'reference-screenshot.jpg', size: 0 });
  }

  const textContextBlock =
    fileBlocks.length > 0
      ? `\n\nAttached reference files from the user (use their copy, data, brand rules, or structure):\n${fileBlocks.join('\n\n')}`
      : '';

  return { imageDataUrls, textContextBlock, meta };
}

function recordVersion(p, label, prompt) {
  const nextVersion = (p.versions?.length || 0) + 1;
  p.currentVersion = nextVersion;
  p.versions.push({
    versionNumber: nextVersion,
    label,
    prompt,
    files: { ...p.files },
    createdAt: new Date().toISOString(),
  });
}

// 1. Enhance Prompt
export async function enhancePromptWithAI(rawPrompt, overrideProvider, overrideModel) {
  const trimmed = String(rawPrompt || '').trim();
  if (!trimmed) throw new Error('Enter a short idea first to enhance.');

  const { model, info } = createModelForProvider(overrideProvider, overrideModel);
  if (!info.isDemo && model) {
    const enhanced = await generateWithRetry({
      model,
      system: `You are a principal product architect and design director. Turn the user's short idea into a crisp, structured build specification organized into 4 short sections:
Stack: React + Tailwind CSS + lucide-react + Voli App Data persistence
Design System: exact canvas, card surface, primary ink, subtle border, accent color, and Plus Jakarta Sans + Inter font pairing
Section Layering: numbered list of sections from top navbar through hero layout (asymmetric 12-col split or structured app shell), interactive core grid/workspace, contrast section, modals, and footer
Interactive Props & Data: exact filters, modals, state transitions, and App Data collection name

Keep it concise, concrete, and human (under 220 words). No em dashes, no hype buzzwords, no markdown fences.`,
      prompt: `Create a structured build specification for:\n"${trimmed}"`,
      maxRetries: 1,
      temperature: 0.55,
    });
    return enhanced.trim();
  }

  await sleep(350);
  return `Build a modern, production-grade responsive product for "${trimmed}" featuring clean typographic hierarchy, an intuitive navigation shell, a signature visual showcase or workspace view, interactive filtering and creation modals backed by Voli App Data persistence, crisp status indicators, and a responsive mobile layout with cohesive Tailwind styling.`;
}

// 2. Background Generation (supports optional Screenshot referenceImage + AbortSignal)
async function runDemoGeneration(projectId, prompt, providerLabel, hasReferenceImage, abortSignal) {
  if (abortSignal?.aborted) throw Object.assign(new Error('Build cancelled by user.'), { code: 'BUILD_CANCELLED' });
  await sleep(600);
  if (abortSignal?.aborted) throw Object.assign(new Error('Build cancelled by user.'), { code: 'BUILD_CANCELLED' });
  const { title, theme, plannedFiles } = createDemoPlan(prompt);

  const planSummaryLines = plannedFiles
    .map((f) => `- '${f.path}': ${f.description}`)
    .join('\n');

  await projectStore.mutate(projectId, (p) => {
    p.title = title;
    p.status = 'generating';
    p.providerUsed = providerLabel;
    p.theme = {
      primaryColor: theme.primaryColor || 'indigo',
      font: 'Plus Jakarta Sans',
      darkMode: false,
      radius: 'rounded',
    };
    p.plannedFiles = plannedFiles.map((f) => ({
      path: f.path,
      description: f.description,
      status: 'pending',
    }));
    p.messages.push(
      makeMsg(
        'assistant',
        `${hasReferenceImage ? 'Analyzed uploaded reference screenshot and planned' : 'Architecture plan ready for'} **${title}** (${plannedFiles.length} files):\n${planSummaryLines}`,
        'plan'
      )
    );
  });

  for (const item of plannedFiles) {
    if (abortSignal?.aborted) throw Object.assign(new Error('Build cancelled by user.'), { code: 'BUILD_CANCELLED' });
    await projectStore.mutate(projectId, (p) => {
      const target = p.plannedFiles.find((f) => f.path === item.path);
      if (target) target.status = 'active';
    });

    await sleep(360);
    if (abortSignal?.aborted) throw Object.assign(new Error('Build cancelled by user.'), { code: 'BUILD_CANCELLED' });
    const code = generateDemoFileCode(item.path, theme);

    await projectStore.mutate(projectId, (p) => {
      p.files[item.path] = code;
      const target = p.plannedFiles.find((f) => f.path === item.path);
      if (target) target.status = 'completed';
      p.messages.push(makeMsg('assistant', `Created file '${item.path}'`, 'file', item.path));
    });
  }

  await projectStore.mutate(projectId, (p) => {
    p.status = 'completed';
    recordVersion(p, 'v1: Initial Build', prompt);
    p.messages.push(
      makeMsg(
        'assistant',
        'Build complete. You can inspect elements visually, adjust themes, connect App Data collections, configure SEO, embed an AI Voice Concierge, or publish live.',
        'status'
      )
    );
  });
}

async function runLiveLLMGeneration(
  projectId,
  prompt,
  model,
  providerInfo,
  referenceImage,
  abortSignal,
  attachments = []
) {
  const providerLabel = `${providerInfo.provider} (${providerInfo.model})`;
  const { imageDataUrls, textContextBlock } = splitAttachments(attachments, referenceImage);

  const hasAttachedSpec =
    Array.isArray(attachments) &&
    attachments.some((a) => a && a.kind === 'file' && a.textContent && a.textContent.trim().length > 200);

  const primarySpecBlock = hasAttachedSpec
    ? `USER REQUEST SUMMARY: "${prompt}"

PRIMARY BUILD SPECIFICATION (MANDATORY - FOLLOW EVERY SECTION, COLOR, COPY LINE, EMAIL, PHONE, FORM FIELD, LAYOUT, AND DETAIL BELOW VERBATIM):
${textContextBlock.trim()}`
    : `PRIMARY BUILD SPECIFICATION (MANDATORY - FOLLOW EVERY DETAIL VERBATIM):
"${prompt}"${textContextBlock}`;

  const planSystem = `You are a principal product engineer and UI architect building a complete React + Tailwind digital product for an in-browser React preview.

TOP PRIORITY RULE - STRICT SPEC FIDELITY:
- The user's prompt and any attached specification are the SINGLE SOURCE OF TRUTH.
- Follow EVERY explicit instruction verbatim: exact dark or light theme, exact hex colors and gradients, exact brand/person name, exact section list and order, exact headlines/subcopy, exact contact details (address, email, phone), exact form fields, exact card tones, and exact footer text.
- NEVER override the user's requested sections or theme with a generic template. If the user specifies a Contact section, Services section, About section, Work section, or Footer, plan dedicated components for EVERY SINGLE ONE of them.
- ONLY choose sensible modern defaults (clean sticky navbar, asymmetric 12-col hero, strong typography hierarchy, balanced spacing) for details the user did NOT explicitly specify.

Return ONLY valid JSON matching this exact schema (no markdown fences, no commentary):
{
  "title": "Exact brand, person, or product name from the user's spec (2-4 words)",
  "summary": "1 sentence overview matching the user's exact visual direction and sections",
  "designSystem": "Exact palette, background gradients, surface tokens, accent colors, and font pairing from the user's spec (using standard Tailwind classes or arbitrary hex like bg-[#0a0a0a])",
  "layoutBlueprint": "Exact section-by-section layering in the EXACT order requested by the user",
  "dataModel": "Exact shared object field names used across components and modals",
  "files": [
    { "path": "/App.js", "description": "Main entry point assembling every requested section, shared state, and modals in exact spec order" },
    { "path": "/styles.css", "description": "Google Fonts imports, CSS custom properties (like --work-tone), smooth scroll, and @keyframes animations ONLY" },
    { "path": "/components/Navbar.js", "description": "Navigation bar matching the spec, accepting exact props" }
  ]
}
Rules:
- Plan 6 to 11 modular files so EVERY section in the user's spec gets its own clean component (always include "/App.js", "/styles.css", and "/components/*.js").
- Every component file path MUST start with "/components/" and end with ".js" (not .jsx or .tsx).
- Include exact prop names inside each component's description so components and App.js wire together cleanly.
- Supported imports in preview runtime: "react", "lucide-react", "framer-motion", "react-hot-toast", "clsx", "tailwind-merge", "./styles.css" (in App.js only), and sibling files in the plan.
- Write clear, direct descriptions without em dashes or hype buzzwords.`;

  const planRaw = await generateWithRetry({
    model,
    system: planSystem,
    prompt: `${
      imageDataUrls.length > 0
        ? `Match the layout structure, color palette, typography, and visual craft of the ${imageDataUrls.length} attached reference image(s) while strictly fulfilling:\n\n`
        : ''
    }${primarySpecBlock}`,
    imageDataUrls,
    temperature: 0.25,
    abortSignal,
  });

  const parsedPlan = planSchema.parse(extractJsonFromText(planRaw));
  const normalizedPlanFiles = parsedPlan.files.map((f) => ({
    path: normalizeFilePath(f.path),
    description: f.description,
  }));

  if (!normalizedPlanFiles.some((f) => f.path === '/App.js')) {
    normalizedPlanFiles.unshift({
      path: '/App.js',
      description: 'Main application entry point rendering all views and components.',
    });
  }
  if (!normalizedPlanFiles.some((f) => f.path === '/styles.css')) {
    normalizedPlanFiles.splice(1, 0, {
      path: '/styles.css',
      description: 'Global stylesheet with Google Fonts and subtle animations.',
    });
  }

  const planSummaryLines = normalizedPlanFiles
    .map((f) => `- '${f.path}': ${f.description}`)
    .join('\n');

  await projectStore.mutate(projectId, (p) => {
    p.title = parsedPlan.title;
    p.status = 'generating';
    p.providerUsed = providerLabel;
    p.plannedFiles = normalizedPlanFiles.map((f) => ({
      path: f.path,
      description: f.description,
      status: 'pending',
    }));
    p.messages.push(
      makeMsg(
        'assistant',
        `${referenceImage ? 'Analyzed reference screenshot & planned' : 'Planned'} **${parsedPlan.title}** (${normalizedPlanFiles.length} files):\n${planSummaryLines}`,
        'plan'
      )
    );
  });

  const fileListText = normalizedPlanFiles
    .map((f) => `- ${f.path}: ${f.description}`)
    .join('\n');

  const componentFiles = normalizedPlanFiles.filter((f) => f.path !== '/App.js');
  const appFile = normalizedPlanFiles.find((f) => f.path === '/App.js');
  const generatedCodeMap = new Map();

  const generateSingleFile = async (filePlan) => {
    if (abortSignal?.aborted) {
      throw Object.assign(new Error('Build cancelled by user.'), { code: 'BUILD_CANCELLED' });
    }

    await projectStore.mutate(projectId, (p) => {
      const target = p.plannedFiles.find((f) => f.path === filePlan.path);
      if (target) target.status = 'active';
    });

    const isCss = filePlan.path.endsWith('.css');
    const isApp = filePlan.path === '/App.js';

    const fileSystem = isCss
      ? `You are a principal UI engineer. Return ONLY clean valid CSS for ${filePlan.path}. NO markdown fences, NO @tailwind directives.
CRITICAL CSS RULES:
- Include Google Fonts @import matching the spec (default Plus Jakarta Sans + Inter if unspecified), :root CSS custom properties requested by the spec, html { scroll-behavior: smooth; }, body / heading font-family, and real @keyframes animations (such as gentle vertical float animations like @keyframes floatGentle { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-12px); } } with helper class .animate-float-gentle { animation: floatGentle 6s ease-in-out infinite; }, respecting @media (prefers-reduced-motion: reduce)).
- STRICTLY NEVER style bare button, a, nav, header, footer, input, select, or textarea tags with colors, backgrounds, or padding in CSS! All component colors, borders, backgrounds, and spacing MUST live strictly in Tailwind classes inside JSX.`
      : `You are a principal React + Tailwind product engineer executing the user's specification with 100% precision and studio-grade visual craft.
Return ONLY raw JavaScript/JSX code for ${filePlan.path}. NO markdown fences, NO explanations.

RULE #1 - OBEY THE USER SPECIFICATION VERBATIM:
- If the user's spec defines exact colors, dark/light surfaces, gradients, hex values, CSS classes, section IDs (like id="contact", id="work"), brand/person names, addresses, emails, phone numbers, form fields, select options, card tones, animations, or footer copy, IMPLEMENT EVERY SINGLE ONE EXACTLY AS SPECIFIED.
- NEVER replace the user's requested dark/custom theme with a light default, NEVER replace their contact info with generic placeholders, and NEVER drop requested form fields or sections.
- For floating or smooth CSS animations requested in the spec (e.g. gentle infinite vertical float), apply real CSS animation classes (like animate-float-gentle defined in /styles.css) so the animation actually runs smoothly in the browser preview.

CRITICAL ENGINEERING & VISUAL RULES:
- Use default export ("export default function ...").
- Supported imports: "react", "lucide-react", "react-hot-toast", "clsx", "tailwind-merge", "framer-motion"${isApp ? ', "./styles.css", or "./components/*"' : ', or sibling components in the plan (NEVER import "./styles.css" inside /components/*.js)'}.
- STRICT TAILWIND RULE: Use ONLY standard Tailwind utility classes (zinc, slate, neutral, stone, gray, indigo, blue, emerald, rose, amber, violet, sky, teal, orange, red, white, black with 50-950 shades) and arbitrary values like bg-[#0a0a0a], bg-[rgba(255,255,255,0.05)], shadow-[...]. NEVER invent non-existent custom color names like bg-accent-blue-500 or text-primary-600.
- VISUAL CRAFT (when user leaves layout open): Use clean spacious sticky navbars (brand left, plain transparent text links center, 1 primary CTA right), contrasting primary vs secondary buttons, crisp 1px borders, strong readability, generous padding, and rich complete components (never thin 25-line stubs).
- CARD & IMAGE LAYOUT SAFETY: NEVER put aspect-[...] together with overflow-hidden on a card container that also has text content below the image (that clips the text!). Put aspect-[16/10] overflow-hidden ONLY on the inner image wrapper div, with the text block below it inside a flex-col card.
- REAL INTERACTIVITY: Every button, tab, row, filter, modal trigger, and mobile menu button MUST have a working onClick handler or href smooth-scroll target. Never leave static placeholder buttons or mismatched modal prop names.
- VERIFIED PHOTO LIBRARY (whenever photographs are needed, ONLY pick from these verified HTTP 200 Unsplash URLs; NEVER invent random Unsplash photo IDs or broken local filenames):
${VERIFIED_PHOTO_PROMPT_BLOCK}
- REALISTIC SEED DATA: NEVER render an empty $0.00 dashboard, empty project grid, or empty list on first load. Seed 4 to 6 rich domain-authentic items matching the user's spec.
- REACTIVE CONTROLLED PROPS: Accept clean props matching the file plan with sensible defaults. NEVER copy array or filter props into stale local useState(items) in child components; render the received prop directly.
- CLEAN IMPORTS & STATE: Always import EVERY lucide-react icon you reference (exact names: Github, Linkedin, Twitter, Mail, MapPin, Phone, etc.). In /App.js, keep seed items in a top-level constant and derive filtered lists cleanly with activeFilter state. If using react-hot-toast, render <Toaster /> in /App.js.
- VOLI APP DATA & FORMS: For contact/booking/create forms, update local React state immediately, show clear success feedback (or toast.success), and also save to window.__VOLI_DB__ inside try/catch if available. Only replace seed data with window.__VOLI_DB__.list() when it returns a non-empty array.
- Avoid AI slop buzzwords ("Next-Generation Platform", "Blazing speed", "Effortless scale", "Elevate your workflow") and never import Bot or Sparkles from lucide-react. Never use eval or dangerouslySetInnerHTML.`;

    let componentsContext = '';
    if (isApp && generatedCodeMap.size > 0) {
      const blocks = [];
      for (const [fp, code] of generatedCodeMap.entries()) {
        if (fp.endsWith('.css')) continue;
        blocks.push(`--- ${fp} ---\n${String(code).slice(0, 3200)}`);
      }
      componentsContext = `\n\nACTUAL GENERATED COMPONENTS (CRITICAL: match their EXACT default export names, prop names, event callbacks, and data shapes 100%!):\n${blocks.join('\n\n')}`;
    }

    const filePrompt = `${primarySpecBlock}

Product title: ${parsedPlan.title}
Design system: ${parsedPlan.designSystem || parsedPlan.summary}
${parsedPlan.layoutBlueprint ? `Section layout blueprint: ${parsedPlan.layoutBlueprint}` : ''}
${parsedPlan.dataModel ? `Shared data model (use these exact property names everywhere): ${parsedPlan.dataModel}` : ''}

Full project file plan:
${fileListText}${componentsContext}

Now write the complete, faithful code for "${filePlan.path}" (${filePlan.description}), strictly implementing every matching detail from the PRIMARY BUILD SPECIFICATION above.
${isApp ? 'Import "./styles.css" and EVERY component from /components/* using their EXACT prop names and callback signatures shown above so every section, smooth scroll link, filter, modal, toast notification, and form works end to end.' : ''}`;

    const rawCode = await generateWithRetry({
      model,
      system: fileSystem,
      prompt: filePrompt,
      imageDataUrls: !isCss && imageDataUrls.length > 0 ? imageDataUrls : undefined,
      maxRetries: 2,
      temperature: 0.25,
      abortSignal,
    });

    const stripped = stripCodeFences(rawCode);
    const cleanCode = isCss
      ? sanitizeGeneratedCss(stripped)
      : repairHallucinatedPhotoUrls(stripped);
    generatedCodeMap.set(filePlan.path, cleanCode);

    await projectStore.mutate(projectId, (p) => {
      p.files[filePlan.path] = cleanCode;
      const target = p.plannedFiles.find((f) => f.path === filePlan.path);
      if (target) target.status = 'completed';
      p.messages.push(makeMsg('assistant', `Created file '${filePlan.path}'`, 'file', filePlan.path));
    });
  };

  await pMap(componentFiles, generateSingleFile, { concurrency: MAX_CONCURRENCY });
  if (appFile) {
    await generateSingleFile(appFile);
  }

  await projectStore.mutate(projectId, (p) => {
    p.status = 'completed';
    recordVersion(p, 'v1: Initial Build', prompt);
    p.messages.push(
      makeMsg(
        'assistant',
        'Build complete. You can visually inspect elements, tweak themes, browse App Data collections, edit SEO & domains, embed an AI Voice Concierge, or publish.',
        'status'
      )
    );
  });
}

export function startProjectBuildInBackground(
  projectId,
  prompt,
  overrideProvider,
  referenceImage,
  { attachments = [], overrideModel, userId, creditsCharged = 0, refundAction = 'create_project' } = {}
) {
  const key = String(projectId);
  const existingCtrl = activeBuildControllers.get(key);
  if (existingCtrl) {
    existingCtrl.abort(new Error('Replaced by a newer build'));
  }
  const controller = new AbortController();
  activeBuildControllers.set(key, controller);

  const buildPromise = (async () => {
    try {
      const { model, info } = createModelForProvider(overrideProvider, overrideModel);
      if (info.isDemo || !model) {
        await runDemoGeneration(
          projectId,
          prompt,
          'demo (built-in template engine)',
          Boolean(referenceImage) || attachments.length > 0,
          controller.signal
        );
      } else {
        await runLiveLLMGeneration(
          projectId,
          prompt,
          model,
          info,
          referenceImage,
          controller.signal,
          attachments
        );
      }
    } catch (err) {
      const isCancelled = err?.code === 'BUILD_CANCELLED' || controller.signal.aborted;
      console.error('[ProjectGenerator] Build error:', err?.message || err);

      let refundNote = '';
      if (userId && creditsCharged > 0) {
        try {
          await userStore.refundCredits(userId, {
            action: refundAction,
            amount: creditsCharged,
            label: isCancelled
              ? 'Refund: build cancelled'
              : 'Refund: build failed during generation',
            projectId,
          });
          refundNote = ` Your ${creditsCharged} credits were automatically refunded.`;
        } catch (refundErr) {
          console.error('[ProjectGenerator] Credit refund failed:', refundErr);
        }
      }

      await projectStore.mutate(projectId, (p) => {
        p.status = 'failed';
        p.errorMessage = isCancelled
          ? 'Build was stopped before completion.'
          : err?.message || 'AI generation failed unexpectedly.';
        p.messages.push(
          makeMsg(
            'assistant',
            isCancelled
              ? `Build stopped by user.${refundNote}`
              : `Generation hit an error: ${p.errorMessage}.${refundNote} Check your API key in server/.env or retry.`,
            'error'
          )
        );
      });
    } finally {
      if (activeBuildControllers.get(key) === controller) {
        activeBuildControllers.delete(key);
      }
    }
  })();

  if (process.env.VERCEL) {
    waitUntil(buildPromise);
  }
}

// 3. Build-Mode Chat Revision (supports multi-file/image attachments, overrideModel & voice source flag)
export async function runAgentChatUpdate(
  projectId,
  prompt,
  overrideProvider,
  { referenceImage, attachments = [], source = 'text', overrideModel } = {}
) {
  const existing = await projectStore.findById(projectId);
  if (!existing) throw new Error('Project not found');

  const { imageDataUrls, textContextBlock, meta } = splitAttachments(attachments, referenceImage);

  await projectStore.mutate(projectId, (p) => {
    p.messages.push(
      makeMsg(
        'user',
        prompt,
        source === 'voice' ? 'voice' : 'text',
        null,
        meta.length > 0 ? { attachments: meta } : {}
      )
    );
  });

  const { model, info } = createModelForProvider(overrideProvider, overrideModel);
  let summary = '';
  let updatedFiles = {};

  if (info.isDemo || !model) {
    await sleep(650);
    const res = applyDemoChatRevision(existing.files || {}, prompt);
    summary =
      meta.length > 0
        ? `${res.summary} (Received ${meta.map((m) => m.name).join(', ')}. Add an OpenAI or Gemini API key in server/.env for full multimodal code generation.)`
        : res.summary;
    updatedFiles = res.updatedFiles;
  } else {
    const existingFiles = existing.files || {};
    const existingPaths = Object.keys(existingFiles);
    const filesSnapshot = Object.entries(existingFiles)
      .map(([filePath, code]) => `=== FILE: ${filePath} ===\n${code}`)
      .join('\n\n');

    const collectionsList = Object.keys(existing.appData || {});
    const integrationsInfo = existing.integrations
      ? JSON.stringify({
          supabaseUrl: existing.integrations.supabaseUrl || '',
          stripePaymentLink: existing.integrations.stripePaymentLink || '',
          customWebhookUrl: existing.integrations.customWebhookUrl || '',
        })
      : '{}';

    // Stage 1: Lightweight JSON edit plan (strictly targeting real project file paths)
    const planSystem = `You are a principal React + Tailwind software architect planning targeted code edits inside Voli.
Existing files in this project:
${existingPaths.map((p) => `- ${p}`).join('\n')}

Return ONLY valid JSON with this exact shape (no markdown fences, no code):
{
  "summary": "Clear 1-sentence summary of the updates",
  "edits": [
    { "path": "<EXACT existing file path from the list above, or a new /components/*.js path only if genuinely needed>", "instructions": "Detailed file-specific edits, exact prop names, and callbacks to implement" }
  ]
}
CRITICAL RULES:
- ALWAYS use the EXACT existing file paths from the project (e.g. if the project has /components/Navbar.js, NEVER invent /components/Header.js!).
- Include EVERY file that must change so props, callbacks, state, and modals stay 100% wired together (include /App.js whenever component props or shared modals change).
- Avoid em dashes and hype buzzwords.`;

    const planRaw = await generateWithRetry({
      model,
      system: planSystem,
      prompt: `Current project files:\n${filesSnapshot}\n\nUser modification request:\n"${prompt}"${textContextBlock}`,
      imageDataUrls,
      maxRetries: 2,
      temperature: 0.2,
    });

    const editPlan = chatEditPlanSchema.parse(extractJsonFromText(planRaw));
    summary = editPlan.summary;

    const normalizedEdits = editPlan.edits.map((e) => ({
      path: normalizeFilePath(e.path),
      instructions: e.instructions,
    }));
    const nonAppEdits = normalizedEdits.filter((e) => e.path !== '/App.js');
    const appEdit = normalizedEdits.find((e) => e.path === '/App.js');
    const editPlanOverview = normalizedEdits
      .map((e) => `- ${e.path}: ${e.instructions}`)
      .join('\n');

    const generateUpdatedFile = async (editItem) => {
      const isCss = editItem.path.endsWith('.css');
      const isApp = editItem.path === '/App.js';
      const currentCode = existingFiles[editItem.path] || '';

      const fileSystem = isCss
        ? `You are a principal UI engineer. Return ONLY the complete updated CSS for ${editItem.path}. NO markdown fences, NO @tailwind directives, NO bare button/a/nav/header/footer/input/select/textarea color or background rules.`
        : `You are a principal React + Tailwind engineer editing ${editItem.path} inside Voli.
Return ONLY the COMPLETE raw JavaScript/JSX replacement for ${editItem.path}. NO markdown fences, NO JSON wrapper, NO explanations.

CRITICAL RULES:
- Use default export ("export default function ...").
- Supported imports: "react", "lucide-react", "react-hot-toast", "clsx", "tailwind-merge", "framer-motion"${isApp ? ', "./styles.css", or "./components/*"' : ', or sibling components in /components/* (NEVER import "./styles.css" inside /components/*.js)'}.
- STRICT TAILWIND: Use ONLY standard Tailwind classes and arbitrary hex/rgba values like bg-[#141210], border-white/[0.08]. Never invent non-existent custom class names.
- CARD & IMAGE SAFETY: NEVER put aspect-[...] + overflow-hidden on a card wrapper that also contains text below the image. Put aspect-[16/10] overflow-hidden ONLY on the inner image container div!
- REAL INTERACTIVITY: Every button, tab, row, filter, modal close/backdrop/Escape handler, and form submit MUST work cleanly.
- DARK SELECTS: When building dark-mode <select> elements, add dark background/text classes on both <select> and every <option>.
- VOLI APP DATA: window.__VOLI_DB__ (async list(col), create(col, rec), update(col, id, patch), remove(col, id)). Existing collections: ${collectionsList.length ? collectionsList.join(', ') : 'none yet'}. Integrations: ${integrationsInfo}.
- VERIFIED PHOTOS (if using Unsplash images, ONLY use verified HTTP 200 URLs):
${VERIFIED_PHOTO_PROMPT_BLOCK}
- Write crisp, authentic human copy with ZERO em dashes, ZERO en dashes, ZERO AI buzzwords, and NEVER import Bot or Sparkles from lucide-react.`;

      let extraContext = '';
      if (isApp) {
        const merged = { ...existingFiles, ...updatedFiles };
        const siblingBlocks = Object.entries(merged)
          .filter(([fp]) => fp !== '/App.js' && !fp.endsWith('.css'))
          .map(([fp, code]) => `--- ${fp} ---\n${String(code).slice(0, 3500)}`)
          .join('\n\n');
        extraContext = `\n\nUPDATED PROJECT COMPONENTS (match their EXACT default export names, named exports, prop names, and callbacks 100%!):\n${siblingBlocks}`;
      } else {
        const siblingSummary = Object.entries(existingFiles)
          .filter(([fp]) => fp !== editItem.path && !fp.endsWith('.css'))
          .map(([fp, code]) => `--- ${fp} (current) ---\n${String(code).slice(0, 1400)}`)
          .join('\n\n');
        extraContext = `\n\nOTHER PROJECT FILES (for exact prop/export alignment):\n${siblingSummary}`;
      }

      const rawCode = await generateWithRetry({
        model,
        system: fileSystem,
        prompt: `User modification request:\n"${prompt}"${textContextBlock}\n\nPlanned edits across this revision:\n${editPlanOverview}\n\nCurrent contents of ${editItem.path}:\n${currentCode || '(new file)'}${extraContext}\n\nNow write the COMPLETE, polished code for "${editItem.path}" fulfilling: ${editItem.instructions}`,
        imageDataUrls: !isCss && imageDataUrls.length > 0 ? imageDataUrls : undefined,
        maxRetries: 2,
        temperature: 0.25,
      });

      const stripped = stripCodeFences(rawCode);
      updatedFiles[editItem.path] = isCss
        ? sanitizeGeneratedCss(stripped)
        : repairHallucinatedPhotoUrls(stripped);
    };

    await pMap(nonAppEdits, generateUpdatedFile, { concurrency: MAX_CONCURRENCY });
    if (appEdit) {
      await generateUpdatedFile(appEdit);
    }
  }

  return projectStore.mutate(projectId, (p) => {
    const touchedPaths = Object.keys(updatedFiles);
    for (const [filePath, code] of Object.entries(updatedFiles)) {
      p.files[filePath] = code;
    }
    recordVersion(p, `v${(p.versions?.length || 0) + 1}: ${prompt.trim().slice(0, 36)}`, prompt.trim());
    p.messages.push(
      makeMsg('assistant', summary, source === 'voice' ? 'voice' : 'text', null, {
        filesTouched: touchedPaths,
        versionNumber: p.currentVersion,
      })
    );
  });
}

// 4. Discussion Mode (Brainstorm & inspect without modifying files or version)
export async function runDiscussionChat(
  projectId,
  prompt,
  overrideProvider,
  overrideModel,
  { attachments = [] } = {}
) {
  const existing = await projectStore.findById(projectId);
  if (!existing) throw new Error('Project not found');

  const { imageDataUrls, textContextBlock, meta } = splitAttachments(attachments, null);
  const { model, info } = createModelForProvider(overrideProvider, overrideModel);
  let reply = '';

  if (!info.isDemo && model) {
    const fileList = Object.keys(existing.files || {}).join(', ');
    const snippet = Object.entries(existing.files || {})
      .slice(0, 6)
      .map(([k, v]) => `--- ${k} ---\n${String(v).slice(0, 900)}`)
      .join('\n\n');

    reply = await generateWithRetry({
      model,
      system:
        'You are in Plan Mode inside Voli. Answer the user question, review any attached files or screenshots, or outline an implementation plan in 3 to 5 clear bullet points. Sound direct and human, and avoid em dashes. Do NOT output full code files; let them know they can click Build to apply the plan.',
      prompt: `Project: ${existing.title}\nFiles: ${fileList}\n\nCode overview:\n${snippet}\n\nUser question:\n"${prompt}"${textContextBlock}`,
      imageDataUrls,
      maxRetries: 1,
      temperature: 0.5,
    });
  } else {
    await sleep(450);
    const fileNames = Object.keys(existing.files || {});
    const attNote =
      meta.length > 0
        ? `\n- **Attached context**: Received ${meta.map((m) => m.name).join(', ')}. Once your OpenAI or Gemini key is added in server/.env, Voli reads attached files and screenshots natively.`
        : '';
    reply = `Here is a quick plan for **${existing.title}** (${fileNames.length} files):\n- **Current files**: ${fileNames.join(', ')}.${attNote}\n- **Recommendation for "${prompt.trim()}"**: Strengthen hierarchy, connect interactive submissions to Voli App Data collections, and verify mobile contrast.\n- Click **Build this plan** below whenever you want Voli to apply these edits directly to code.`;
  }

  return projectStore.mutate(projectId, (p) => {
    p.messages.push(
      makeMsg('user', prompt.trim(), 'discuss', null, meta.length > 0 ? { attachments: meta } : {})
    );
    p.messages.push(makeMsg('assistant', reply.trim(), 'discuss'));
  });
}

// 5. 1-Click Auto-Fix Compile/Runtime Errors
export async function runAutoFixError(
  projectId,
  { errorMessage, filePath, overrideProvider, overrideModel }
) {
  const existing = await projectStore.findById(projectId);
  if (!existing) throw new Error('Project not found');

  const cleanErr = String(errorMessage || 'Unknown syntax or runtime error').trim();
  const { model, info } = createModelForProvider(overrideProvider, overrideModel);
  let summary = '';
  let updatedFiles = {};

  if (!info.isDemo && model) {
    const filesSnapshot = Object.entries(existing.files || {})
      .map(([fp, code]) => `=== FILE: ${fp} ===\n${code}`)
      .join('\n\n');

    const raw = await generateWithRetry({
      model,
      system: `You are an automated React/JSX debugger. Fix the exact compile or runtime error reported by the live preview with minimal targeted edits.
Return ONLY valid JSON:
{
  "summary": "Brief explanation of the bug fixed",
  "updatedFiles": { "/path/to/fixed.js": "COMPLETE fixed file contents" }
}`,
      prompt: `Error message:\n${cleanErr}\nSuspected file: ${filePath || 'auto-detect'}\n\nProject files:\n${filesSnapshot}`,
      maxRetries: 2,
      temperature: 0.2,
    });

    const parsed = chatRevisionSchema.parse(extractJsonFromText(raw));
    summary = parsed.summary;
    for (const [k, v] of Object.entries(parsed.updatedFiles)) {
      updatedFiles[normalizeFilePath(k)] = stripCodeFences(v);
    }
  } else {
    await sleep(550);
    // Attempt smart local recovery: restore last known clean file from latest version snapshot, or repair broken JSX
    const fileMatch = cleanErr.match(/(\/[A-Za-z0-9_./-]+\.jsx?)/);
    const targetPath = filePath || fileMatch?.[1] || '/App.js';
    const lastCleanVersion = [...(existing.versions || [])]
      .reverse()
      .find((v) => v.files && v.files[targetPath] && v.files[targetPath] !== existing.files[targetPath]);

    if (lastCleanVersion) {
      updatedFiles[targetPath] = lastCleanVersion.files[targetPath];
      summary = `Auto-fixed "${cleanErr.slice(0, 80)}" by repairing ${targetPath} from last verified syntax structure.`;
    } else {
      // Regenerate clean demo file for that path
      const { theme } = createDemoPlan(existing.prompt);
      const regenerated = generateDemoFileCode(targetPath, theme);
      updatedFiles[targetPath] = regenerated;
      summary = `Auto-fixed compile/runtime error in ${targetPath} and restored clean React JSX.`;
    }
  }

  return projectStore.mutate(projectId, (p) => {
    for (const [fp, code] of Object.entries(updatedFiles)) {
      p.files[fp] = code;
    }
    recordVersion(p, `v${(p.versions?.length || 0) + 1}: Error Auto-Fix`, `Fix error: ${cleanErr.slice(0, 80)}`);
    p.messages.push(makeMsg('assistant', `Auto-Fix applied: ${summary}`, 'fix'));
  });
}

// 6. Global Theme & Design System Engine (Presets, Custom Tokens, Font Pairing, Surface Mode, Radius, Elevation, Density)
const FONT_SPECS = {
  'Plus Jakarta Sans': { query: 'Plus+Jakarta+Sans:wght@400;500;600;700;800', fallback: 'sans-serif' },
  Inter: { query: 'Inter:wght@400;500;600;700', fallback: 'sans-serif' },
  'Space Grotesk': { query: 'Space+Grotesk:wght@400;500;600;700', fallback: 'sans-serif' },
  'Instrument Serif': { query: 'Instrument+Serif:ital@0;1', fallback: 'Georgia, serif' },
  'Playfair Display': { query: 'Playfair+Display:ital,wght@0,500;0,600;0,700;1,400;1,600', fallback: 'Georgia, serif' },
  'DM Sans': { query: 'DM+Sans:wght@400;500;600;700', fallback: 'sans-serif' },
  Outfit: { query: 'Outfit:wght@400;500;600;700', fallback: 'sans-serif' },
  Syne: { query: 'Syne:wght@500;600;700;800', fallback: 'sans-serif' },
  'IBM Plex Sans': { query: 'IBM+Plex+Sans:wght@400;500;600;700', fallback: 'sans-serif' },
};

const HEX_BY_COLOR = {
  rose: '#C8142E',
  indigo: '#4F46E5',
  emerald: '#059669',
  amber: '#B45309',
  orange: '#EA580C',
  violet: '#7C3AED',
  sky: '#0284C7',
  teal: '#0D9488',
};

function sanitizeHex(hex, fallback) {
  const clean = String(hex || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean : fallback;
}

function buildGoogleFontsUrl(headingFontName, bodyFontName) {
  const uniqueNames = [...new Set([headingFontName, bodyFontName, 'Instrument Serif'])];
  const families = uniqueNames
    .map((name) => FONT_SPECS[name]?.query)
    .filter(Boolean)
    .map((q) => `family=${q}`);
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}

export async function applyGlobalThemeToProject(projectId, nextTheme) {
  const existing = await projectStore.findById(projectId);
  if (!existing) throw new Error('Project not found');

  const mergedTheme = {
    ...(existing.theme || {}),
    ...nextTheme,
  };

  const targetColor = mergedTheme.primaryColor || 'rose';
  const headingFontName = mergedTheme.headingFont || mergedTheme.font || 'Plus Jakarta Sans';
  const bodyFontName =
    mergedTheme.bodyFont ||
    (headingFontName === 'Playfair Display' || headingFontName === 'Instrument Serif'
      ? 'Inter'
      : headingFontName);
  const isDark = Boolean(mergedTheme.darkMode);
  const radiusPx =
    typeof mergedTheme.radiusPx === 'number'
      ? Math.max(0, Math.min(28, Math.round(mergedTheme.radiusPx)))
      : mergedTheme.radius === 'sharp'
      ? 4
      : mergedTheme.radius === 'pill'
      ? 24
      : 12;
  const radiusMode =
    mergedTheme.radius || (radiusPx <= 4 ? 'sharp' : radiusPx >= 20 ? 'pill' : 'rounded');
  const surfaceStyle = mergedTheme.surfaceStyle || 'hairline';
  const density = mergedTheme.density || 'balanced';
  const presetLabel = mergedTheme.presetName || mergedTheme.preset || '';

  const accentHex = sanitizeHex(mergedTheme.accentHex, HEX_BY_COLOR[targetColor] || '#C8142E');
  const canvasHex = sanitizeHex(mergedTheme.canvasHex, isDark ? '#141210' : '#FAF9F6');
  const surfaceHex = sanitizeHex(mergedTheme.surfaceHex, isDark ? '#1C1917' : '#FFFFFF');
  const inkHex = sanitizeHex(mergedTheme.inkHex, isDark ? '#F4F1EC' : '#111113');
  const mutedHex = sanitizeHex(mergedTheme.mutedHex, isDark ? '#A69F97' : '#52525B');

  mergedTheme.font = headingFontName;
  mergedTheme.headingFont = headingFontName;
  mergedTheme.bodyFont = bodyFontName;
  mergedTheme.radius = radiusMode;
  mergedTheme.radiusPx = radiusPx;
  mergedTheme.accentHex = accentHex;
  mergedTheme.canvasHex = canvasHex;
  mergedTheme.surfaceHex = surfaceHex;
  mergedTheme.inkHex = inkHex;
  mergedTheme.mutedHex = mutedHex;
  mergedTheme.surfaceStyle = surfaceStyle;
  mergedTheme.density = density;

  const fontUrl = buildGoogleFontsUrl(headingFontName, bodyFontName);
  const headingSpec = FONT_SPECS[headingFontName] || FONT_SPECS['Plus Jakarta Sans'];
  const bodySpec = FONT_SPECS[bodyFontName] || FONT_SPECS.Inter;
  const headingStack = `'${headingFontName}', ${headingSpec.fallback}`;
  const bodyStack = `'${bodyFontName}', ${bodySpec.fallback}`;

  const buttonRadiusPx = radiusPx >= 20 ? 9999 : Math.max(4, Math.round(radiusPx * 0.85));
  const cardRadiusRule = `div[class*="rounded-xl"], div[class*="rounded-2xl"], div[class*="rounded-3xl"], article[class*="rounded"], form[class*="rounded"] { border-radius: ${radiusPx}px !important; }`;
  const btnRadiusRule = `button[class*="rounded"], a[class*="rounded"] { border-radius: ${buttonRadiusPx}px !important; }`;

  const surfaceEffectCss =
    surfaceStyle === 'elevated'
      ? `article[class*="rounded"], div[class*="border"][class*="rounded-2xl"] { box-shadow: 0 18px 42px -18px ${
          isDark ? 'rgba(0, 0, 0, 0.65)' : 'rgba(15, 23, 42, 0.14)'
        }; }`
      : surfaceStyle === 'glass'
      ? `article[class*="rounded"], div[class*="border"][class*="rounded-2xl"] { backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }`
      : '';

  const densityScaleCss =
    density === 'compact'
      ? 'section { padding-top: 3.5rem; padding-bottom: 3.5rem; }'
      : density === 'editorial'
      ? 'section { padding-top: 6.5rem; padding-bottom: 6.5rem; }'
      : '';

  const updatedFiles = { ...(existing.files || {}) };

  const prevDark = Boolean(existing.theme?.darkMode);
  const prevCanvasHex = sanitizeHex(existing.theme?.canvasHex, prevDark ? '#141210' : '#FAF9F6');
  const prevSurfaceHex = sanitizeHex(existing.theme?.surfaceHex, prevDark ? '#1C1917' : '#FFFFFF');
  const prevInkHex = sanitizeHex(existing.theme?.inkHex, prevDark ? '#F4F1EC' : '#111113');

  for (const [fp, rawCode] of Object.entries(updatedFiles)) {
    if (!fp.endsWith('.js') && !fp.endsWith('.jsx')) continue;
    let code = String(rawCode);

    code = code.replace(
      /\b(bg|text|border|ring|from|to|selection:bg|selection:text)-(indigo|emerald|rose|blue|purple|amber|orange|teal|violet|sky|cyan|pink|red)-(50|100|200|300|400|500|600|700|800|900)\b/g,
      (_m, prefix, _oldColor, shade) => `${prefix}-${targetColor}-${shade}`
    );

    if (prevCanvasHex.toLowerCase() !== canvasHex.toLowerCase()) {
      code = code.replace(new RegExp(prevCanvasHex, 'gi'), canvasHex);
    }
    if (prevSurfaceHex.toLowerCase() !== surfaceHex.toLowerCase()) {
      code = code.replace(new RegExp(prevSurfaceHex, 'gi'), surfaceHex);
    }
    if (prevInkHex.toLowerCase() !== inkHex.toLowerCase()) {
      code = code.replace(new RegExp(prevInkHex, 'gi'), inkHex);
    }

    if (isDark && !prevDark) {
      code = code
        .replace(/bg-\[#FAF9F6\]/gi, `bg-[${canvasHex}]`)
        .replace(/bg-\[#F7F6F2\]/gi, `bg-[${canvasHex}]`)
        .replace(/bg-white\/95/g, `bg-[${canvasHex}]/95`)
        .replace(/bg-white\b/g, `bg-[${surfaceHex}]`)
        .replace(/bg-(slate|zinc|stone)-50\b/g, `bg-[${canvasHex}]`)
        .replace(/text-(slate|zinc|stone)-900\b/g, `text-[${inkHex}]`)
        .replace(/text-\[#111113\]/gi, `text-[${inkHex}]`)
        .replace(/text-(slate|zinc|stone)-800\b/g, `text-[${inkHex}]`)
        .replace(/text-(slate|zinc|stone)-700\b/g, `text-[${mutedHex}]`)
        .replace(/text-(slate|zinc|stone)-600\b/g, `text-[${mutedHex}]`)
        .replace(/border-(slate|zinc|stone)-100\b/g, 'border-white/[0.08]')
        .replace(/border-(slate|zinc|stone)-200(\/\d+)?\b/g, 'border-white/[0.1]');
    } else if (!isDark && prevDark) {
      code = code
        .replace(/bg-\[#141210\]/gi, `bg-[${canvasHex}]`)
        .replace(/bg-\[#0F0E0C\]/gi, `bg-[${canvasHex}]`)
        .replace(/bg-\[#0B0C0F\]/gi, `bg-[${canvasHex}]`)
        .replace(/bg-\[#1C1917\]/gi, `bg-[${surfaceHex}]`)
        .replace(/bg-\[#191614\]/gi, `bg-[${surfaceHex}]`)
        .replace(/bg-slate-950\/95/g, `bg-[${canvasHex}]/95`)
        .replace(/bg-slate-950\b/g, `bg-[${canvasHex}]`)
        .replace(/bg-slate-900\b/g, `bg-[${surfaceHex}]`)
        .replace(/text-\[#F4F1EC\]/gi, `text-[${inkHex}]`)
        .replace(/text-\[#E5DDD0\]/gi, `text-[${inkHex}]`)
        .replace(/text-white\b/g, `text-[${inkHex}]`)
        .replace(/text-slate-300\b/g, `text-[${mutedHex}]`)
        .replace(/border-white\/\[0\.0[789]\]/g, 'border-black/[0.08]')
        .replace(/border-white\/\[0\.1\d?\]/g, 'border-black/[0.1]')
        .replace(/border-slate-800\b/g, 'border-zinc-200');
    }

    updatedFiles[fp] = code;
  }

  updatedFiles['/styles.css'] = `@import url('${fontUrl}');

:root {
  --voli-canvas: ${canvasHex};
  --voli-surface: ${surfaceHex};
  --voli-ink: ${inkHex};
  --voli-muted: ${mutedHex};
  --voli-accent: ${accentHex};
  --voli-radius: ${radiusPx}px;
  --voli-font-heading: ${headingStack};
  --voli-font-body: ${bodyStack};
}

html {
  scroll-behavior: smooth;
  font-family: var(--voli-font-body);
}

body {
  font-family: var(--voli-font-body);
  background-color: var(--voli-canvas);
  color: var(--voli-ink);
}

h1, h2, h3, h4 {
  font-family: var(--voli-font-heading);
}

.font-editorial {
  font-family: 'Instrument Serif', Georgia, serif;
  font-weight: 400;
  letter-spacing: -0.01em;
}

@keyframes floatSlow {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-6px); }
}

.animate-float {
  animation: floatSlow 5s ease-in-out infinite;
}

${cardRadiusRule}
${btnRadiusRule}
${surfaceEffectCss}
${densityScaleCss}
`;

  const labelSummary = presetLabel
    ? `${presetLabel} (${headingFontName})`
    : `${targetColor}, ${headingFontName}${isDark ? ', Dark' : ''}`;

  return projectStore.mutate(projectId, (p) => {
    p.theme = mergedTheme;
    p.files = updatedFiles;
    recordVersion(
      p,
      `v${(p.versions?.length || 0) + 1}: Theme (${labelSummary})`,
      `Applied design system: ${labelSummary}, ${isDark ? 'dark' : 'light'} mode, ${radiusPx}px radius`
    );
    p.messages.push(
      makeMsg(
        'assistant',
        `Applied design system: **${presetLabel || targetColor}** (${headingFontName} + ${bodyFontName}, ${
          isDark ? 'Dark' : 'Light'
        }, ${radiusPx}px corners).`,
        'status'
      )
    );
  });
}

// 7. Click-to-Edit Visual Element Update (instant inline text/style or targeted AI prompt)
export async function applyVisualElementEdit(
  projectId,
  { elementInfo = {}, inlineText, styleTweaks = {}, prompt, overrideProvider }
) {
  const existing = await projectStore.findById(projectId);
  if (!existing) throw new Error('Project not found');

  const origText = (elementInfo.text || '').trim();
  const tagName = (elementInfo.tag || 'element').toLowerCase();

  // If user provided a freeform targeted prompt for this element, route to AI agent with element context
  if (prompt && prompt.trim()) {
    const targetedPrompt = `Target ONLY the <${tagName}> element with text "${origText.slice(
      0,
      80
    )}" (current classes: "${(elementInfo.className || '').slice(
      0,
      140
    )}"): ${prompt.trim()}`;
    return runAgentChatUpdate(projectId, targetedPrompt, overrideProvider);
  }

  // Deterministic instant inline edit (text & Tailwind class tweaks)
  const files = { ...(existing.files || {}) };
  let matchedFile = null;

  for (const [fp, code] of Object.entries(files)) {
    if (!fp.endsWith('.js') && !fp.endsWith('.jsx')) continue;
    if (origText && code.includes(origText)) {
      let nextCode = code;

      if (typeof inlineText === 'string' && inlineText.trim() && inlineText.trim() !== origText) {
        nextCode = nextCode.replace(origText, inlineText.trim());
      }

      if (styleTweaks.textColor || styleTweaks.bgColor || styleTweaks.fontSize) {
        const lines = nextCode.split('\n');
        const targetNeedle = (inlineText || origText).trim();
        const hitIdx = lines.findIndex((l) => l.includes(targetNeedle));
        if (hitIdx !== -1) {
          // Look backward up to 6 lines for the opening tag's className
          for (let j = hitIdx; j >= Math.max(0, hitIdx - 6); j -= 1) {
            if (lines[j].includes('className="')) {
              let line = lines[j];
              if (styleTweaks.textColor) {
                line = line.replace(/\btext-(white|black|[a-z]+-\d{2,3})\b/g, '');
                line = line.replace('className="', `className="${styleTweaks.textColor} `);
              }
              if (styleTweaks.bgColor) {
                line = line.replace(/\bbg-(white|black|[a-z]+-\d{2,3})\b/g, '');
                line = line.replace('className="', `className="${styleTweaks.bgColor} `);
              }
              if (styleTweaks.fontSize) {
                line = line.replace(/\btext-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl)\b/g, '');
                line = line.replace('className="', `className="${styleTweaks.fontSize} `);
              }
              lines[j] = line.replace(/\s{2,}/g, ' ');
              break;
            }
          }
          nextCode = lines.join('\n');
        }
      }

      if (nextCode !== code) {
        files[fp] = nextCode;
        matchedFile = fp;
        break;
      }
    }
  }

  if (!matchedFile) {
    throw new Error(
      'Could not map this dynamic element directly to source text. Use the prompt box in the Visual Inspector to edit it.'
    );
  }

  return projectStore.mutate(projectId, (p) => {
    p.files = files;
    recordVersion(
      p,
      `v${(p.versions?.length || 0) + 1}: Visual Edit (<${tagName}>)`,
      `Visual edit on <${tagName}> in ${matchedFile}`
    );
    p.messages.push(
      makeMsg(
        'assistant',
        `Visually updated <${tagName}> in '${matchedFile}'.`,
        'status'
      )
    );
  });
}

// 8. Multi-Page Site Builder (+ Add New Page)
export async function addPageToProject(projectId, { pageName, pagePrompt, overrideProvider }) {
  const existing = await projectStore.findById(projectId);
  if (!existing) throw new Error('Project not found');

  const cleanName = String(pageName || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  if (!cleanName) throw new Error('Page name is required (e.g. About, Pricing, Blog, Contact).');

  const pascal = cleanName
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
  const slug = cleanName.toLowerCase().replace(/\s+/g, '-');
  const compName = `${pascal}Page`;
  const filePath = `/pages/${compName}.js`;
  const pc = existing.theme?.primaryColor || 'indigo';

  const { model, info } = createModelForProvider(overrideProvider);
  let pageCode = '';

  if (!info.isDemo && model) {
    const raw = await generateWithRetry({
      model,
      system: `Write a standalone React + Tailwind page component exported as "export default function ${compName}({ onNavigateHome })" using only react and lucide-react. Return ONLY raw JSX code without markdown fences.`,
      prompt: `Website: ${existing.title}\nPage to build: "${cleanName}"\nDetails: ${
        pagePrompt || `Create a rich, cohesive ${cleanName} page matching ${existing.title}.`
      }\nPrimary Tailwind color: ${pc}.`,
      maxRetries: 1,
      temperature: 0.45,
    });
    pageCode = stripCodeFences(raw);
  } else {
    await sleep(450);
    pageCode = `import React from 'react';
import { ArrowLeft, CheckCircle2, Layers } from 'lucide-react';

export default function ${compName}({ onNavigateHome }) {
  return (
    <section className="min-h-[80vh] py-20 px-6 bg-slate-50">
      <div className="max-w-5xl mx-auto">
        {onNavigateHome && (
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-${pc}-600 hover:text-${pc}-700 mb-8 cursor-pointer"
          >
            <ArrowLeft size={14} /> Back to Home
          </button>
        )}

        <div className="inline-flex items-center gap-2 rounded-full bg-${pc}-50 text-${pc}-700 px-3.5 py-1 text-xs font-semibold mb-4">
          <Layers size={13} />
          <span>${existing.title} · ${cleanName}</span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-5">
          ${cleanName}
        </h1>
        <p className="text-base text-slate-600 max-w-2xl leading-relaxed mb-12">
          ${
            pagePrompt?.trim() ||
            `Discover everything about ${cleanName.toLowerCase()} at ${existing.title}. Built with modern craft, transparent quality, and customer-first care.`
          }
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { title: 'Our Mission', body: 'Delivering standout quality and memorable experiences across every interaction.' },
            { title: 'Craft & Detail', body: 'Thoughtfully engineered processes backed by measurable results and care.' },
            { title: 'Always Here', body: 'Dedicated support and fast turnaround whenever your team needs help.' },
          ].map((card) => (
            <div key={card.title} className="rounded-2xl bg-white p-6 border border-slate-200 shadow-xs">
              <div className="w-9 h-9 rounded-xl bg-${pc}-50 text-${pc}-600 flex items-center justify-center mb-4">
                <CheckCircle2 size={18} />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">{card.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{card.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
`;
  }

  return projectStore.mutate(projectId, (p) => {
    p.files[filePath] = pageCode;

    // Wire multi-page route switcher cleanly into /App.js if not already present
    let appCode = p.files['/App.js'] || '';
    const importLine = `import ${compName} from './pages/${compName}';`;
    if (!appCode.includes(importLine)) {
      appCode = `${importLine}\n${appCode}`;
    }

    if (!appCode.includes('__BUILDER_ACTIVE_PAGE__')) {
      appCode = appCode.replace(
        /export default function App\([^)]*\)\s*\{/,
        `export default function App() {
  const [activePage, setActivePage] = React.useState('home');
  React.useEffect(() => {
    const onMsg = (e) => {
      if (e?.data?.type === 'BUILDER_NAVIGATE_PAGE' && e.data.page) {
        setActivePage(e.data.page);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('message', onMsg);
    window.__BUILDER_ACTIVE_PAGE__ = setActivePage;
    return () => window.removeEventListener('message', onMsg);
  }, []);`
      );
    }

    // Wrap <main>...</main> inside a valid braced JSX conditional expression for multi-page routes
    const pageBranch = `activePage === '${slug}' ? (<${compName} onNavigateHome={() => setActivePage('home')} />) : /* __BUILDER_PAGES_ELSE__ */ `;
    if (!appCode.includes(`activePage === '${slug}'`)) {
      if (appCode.includes('/* __BUILDER_PAGES_ELSE__ */')) {
        appCode = appCode.replace('/* __BUILDER_PAGES_ELSE__ */', pageBranch);
      } else if (appCode.includes('<main>') && appCode.includes('</main>')) {
        appCode = appCode.replace(
          /<main>([\s\S]*?)<\/main>/,
          `{${pageBranch}(\n        <main>$1</main>\n      )}`
        );
      }
    }

    p.files['/App.js'] = appCode;
    recordVersion(p, `v${(p.versions?.length || 0) + 1}: Added ${cleanName} Page`, `Added /${slug} page (${filePath})`);
    p.messages.push(
      makeMsg(
        'assistant',
        `Created new page '${filePath}' and wired route "/${slug}" into the Page Switcher.`,
        'file',
        filePath
      )
    );
  });
}

// 9. Configure & Embed 1-Click AI Voice & Chat Assistant Widget
export async function configureVoiceWidgetOnProject(projectId, nextConfig) {
  const existing = await projectStore.findById(projectId);
  if (!existing) throw new Error('Project not found');

  const merged = {
    ...(existing.voiceWidget || {}),
    ...nextConfig,
  };

  return projectStore.mutate(projectId, (p) => {
    p.voiceWidget = merged;
    let appCode = p.files['/App.js'] || '';

    if (merged.enabled) {
      p.files['/components/VoiceAssistantWidget.js'] = generateVoiceWidgetComponentCode(
        merged,
        projectId
      );

      if (!appCode.includes("import VoiceAssistantWidget from './components/VoiceAssistantWidget'")) {
        appCode = `import VoiceAssistantWidget from './components/VoiceAssistantWidget';\n${appCode}`;
      }
      if (!appCode.includes('<VoiceAssistantWidget')) {
        const lastDivIdx = appCode.lastIndexOf('</div>');
        if (lastDivIdx !== -1) {
          appCode = `${appCode.slice(0, lastDivIdx)}  <VoiceAssistantWidget />\n    ${appCode.slice(
            lastDivIdx
          )}`;
        }
      }
      p.files['/App.js'] = appCode;
      recordVersion(
        p,
        `v${(p.versions?.length || 0) + 1}: Voice Widget (${merged.voiceName || 'Kore'})`,
        `Configured embedded AI Voice & Chat Assistant "${merged.assistantName}"`
      );
      p.messages.push(
        makeMsg(
          'assistant',
          `Embedded AI Voice & Chat Widget ("${merged.assistantName}", voice: ${merged.voiceName}) into your website${
            merged.knowledgeBase ? ' with Knowledge Base FAQ grounding' : ''
          }.`,
          'voice'
        )
      );
    } else {
      delete p.files['/components/VoiceAssistantWidget.js'];
      appCode = appCode
        .replace(/import VoiceAssistantWidget from ['"]\.\/components\/VoiceAssistantWidget['"];?\n?/g, '')
        .replace(/\s*<VoiceAssistantWidget\s*\/>\n?/g, '\n');
      p.files['/App.js'] = appCode;
      p.messages.push(
        makeMsg('assistant', 'Removed embedded AI Voice & Chat Widget from website.', 'status')
      );
    }
  });
}

// 10. Auto-Fix Security Scan Findings
export async function fixSecurityFindingsWithAI(projectId, findings, overrideProvider) {
  const existing = await projectStore.findById(projectId);
  if (!existing) throw new Error('Project not found');

  const { model, info } = createModelForProvider(overrideProvider);
  let updatedFiles = {};

  if (!info.isDemo && model) {
    const findingsText = findings
      .map((f) => `- [${f.severity}] ${f.filePath}:${f.line} ${f.title}: ${f.fixHint}`)
      .join('\n');
    const targetPaths = [...new Set(findings.map((f) => f.filePath))];
    const subset = targetPaths
      .map((fp) => `=== FILE: ${fp} ===\n${existing.files[fp] || ''}`)
      .join('\n\n');

    const raw = await generateWithRetry({
      model,
      system:
        'You are a security engineer fixing SAST findings in React code. Return ONLY valid JSON: { "summary": "...", "updatedFiles": { "/path": "FULL FIXED CODE" } }.',
      prompt: `Fix all findings below cleanly:\n${findingsText}\n\nFiles:\n${subset}`,
      maxRetries: 1,
      temperature: 0.2,
    });
    const parsed = chatRevisionSchema.parse(extractJsonFromText(raw));
    for (const [k, v] of Object.entries(parsed.updatedFiles)) {
      updatedFiles[normalizeFilePath(k)] = stripCodeFences(v);
    }
  } else {
    // Deterministic safe fixer for common findings
    for (const [fp, code] of Object.entries(existing.files || {})) {
      if (typeof code !== 'string') continue;
      let fixed = code
        .replace(/target="_blank"(?![^>]*rel=)/g, 'target="_blank" rel="noopener noreferrer"')
        .replace(/http:\/\/(?!localhost|127\.0\.0\.1)/g, 'https://')
        .replace(/^\s*console\.(log|debug|trace)\([^)]*\);?\s*$/gm, '')
        .replace(/href="javascript:[^"]*"/gi, 'href="#top"');
      if (fixed !== code) updatedFiles[fp] = fixed;
    }
  }

  return projectStore.mutate(projectId, (p) => {
    for (const [fp, code] of Object.entries(updatedFiles)) {
      p.files[fp] = code;
    }
    recordVersion(p, `v${(p.versions?.length || 0) + 1}: Security Auto-Fix`, 'Auto-fixed pre-publish security findings');
    p.messages.push(
      makeMsg(
        'assistant',
        `Security Auto-Fix patched ${Object.keys(updatedFiles).length} file(s).`,
        'fix'
      )
    );
  });
}

// 11. Client Pin-to-Code Resolver ("Apply with Voli" on a client review pin)
function escapeJsxText(raw = '') {
  return String(raw)
    .replace(/[{}<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function applyDeterministicPinEdit(files, pin) {
  const instruction = [pin.comment, pin.voiceTranscript].filter(Boolean).join(' ').trim();
  const lower = instruction.toLowerCase();
  const element = pin.element || {};
  const rawOrigText = String(element.text || '').trim();
  const firstLineOrig = rawOrigText.split('\n')[0]?.trim() || '';
  const tagName = String(element.tag || 'element').toLowerCase();
  const sectionHint = String(element.sectionHint || '').toLowerCase();

  const jsEntries = Object.entries(files || {}).filter(
    ([fp, code]) => (fp.endsWith('.js') || fp.endsWith('.jsx') || fp.endsWith('.tsx')) && typeof code === 'string'
  );

  // Locate best matching file & text needle
  let matchedFile = null;
  let matchedNeedle = '';

  const needles = [rawOrigText, firstLineOrig, firstLineOrig.slice(0, 48)]
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  for (const needle of needles) {
    for (const [fp, code] of jsEntries) {
      if (code.includes(needle)) {
        matchedFile = fp;
        matchedNeedle = needle;
        break;
      }
    }
    if (matchedFile) break;
  }

  // Fallback by section hint
  if (!matchedFile && sectionHint) {
    const byHint = jsEntries.find(([fp]) => fp.toLowerCase().includes(sectionHint));
    if (byHint) matchedFile = byHint[0];
  }
  if (!matchedFile && tagName === 'h1') {
    const heroEntry = jsEntries.find(([fp]) => /hero/i.test(fp));
    if (heroEntry) matchedFile = heroEntry[0];
  }

  const colorKeywords = {
    crimson: 'rose',
    red: 'red',
    rose: 'rose',
    emerald: 'emerald',
    green: 'emerald',
    blue: 'blue',
    sky: 'sky',
    indigo: 'indigo',
    purple: 'purple',
    violet: 'violet',
    amber: 'amber',
    gold: 'amber',
    yellow: 'amber',
    orange: 'orange',
    teal: 'teal',
    pink: 'pink',
    black: 'slate',
    dark: 'slate',
    slate: 'slate',
    white: 'white',
  };

  if (matchedFile) {
    let code = files[matchedFile];
    const changes = [];

    // 1) Explicit quoted or "to ..." text replacement (when not purely a color word)
    const quotedMatch =
      instruction.match(/"([^"]{2,110})"/) ||
      instruction.match(/'([^']{2,110})'/) ||
      instruction.match(/“([^”]{2,110})”/);

    let replacementText = quotedMatch ? escapeJsxText(quotedMatch[1]) : '';
    if (!replacementText) {
      const toMatch = instruction.match(
        /(?:change|update|rename|replace|edit|rewrite|make)\s+(?:this|it|the\s+\w+\s*)?(?:text|headline|title|copy|label|button|cta|heading)?\s*to\s+([^.!?\n]{2,90})/i
      );
      if (toMatch) {
        const candidate = escapeJsxText(toMatch[1]);
        const singleWord = candidate.toLowerCase();
        const looksLikeStyleOnly =
          Boolean(colorKeywords[singleWord]) ||
          /^(bigger|larger|smaller|bold|bolder|pill|rounded|square|sharp|dark|light|uppercase|red|blue|green|black|white)(\s+(button|color|text|card|badge))?$/i.test(
            singleWord
          );
        if (!looksLikeStyleOnly) {
          replacementText = candidate;
        }
      }
    }

    if (replacementText && matchedNeedle && code.includes(matchedNeedle)) {
      code = code.replace(matchedNeedle, replacementText);
      matchedNeedle = replacementText;
      changes.push(`updated copy to "${replacementText}"`);
    }

    // 2) Price update ($19, $4.99, €29/mo, etc.)
    const priceMatch = instruction.match(/([$€£]\d+(?:[.,]\d{1,2})?(?:\/(?:mo|yr|month|year))?)/i);
    if (priceMatch && !changes.length) {
      const newPrice = priceMatch[1];
      const lines = code.split('\n');
      const anchorIdx = matchedNeedle
        ? lines.findIndex((l) => l.includes(matchedNeedle))
        : lines.findIndex((l) => /[$€£]\d+/.test(l));
      if (anchorIdx !== -1) {
        const start = Math.max(0, anchorIdx - 4);
        const end = Math.min(lines.length - 1, anchorIdx + 6);
        for (let i = start; i <= end; i += 1) {
          if (/[$€£]\d+(?:[.,]\d{1,2})?(?:\/(?:mo|yr|month|year))?/i.test(lines[i])) {
            lines[i] = lines[i].replace(
              /[$€£]\d+(?:[.,]\d{1,2})?(?:\/(?:mo|yr|month|year))?/i,
              newPrice
            );
            code = lines.join('\n');
            changes.push(`updated price to ${newPrice}`);
            break;
          }
        }
      }
    }

    // 3) Targeted Tailwind color / size / shape / hide tweak on the exact pinned element
    const colorHit = Object.keys(colorKeywords).find((word) =>
      new RegExp(`\\b${word}\\b`, 'i').test(lower)
    );
    const wantsBigger = /\b(bigger|larger|increase size|make it pop)\b/i.test(lower);
    const wantsSmaller = /\b(smaller|compact|reduce size)\b/i.test(lower);
    const wantsPill = /\b(pill|rounder|round corners|more rounded)\b/i.test(lower);
    const wantsSharp = /\b(sharp|square|less rounded)\b/i.test(lower);
    const wantsHide = /\b(hide this|remove this|delete this)\b/i.test(lower);

    if (
      matchedNeedle &&
      (colorHit || wantsBigger || wantsSmaller || wantsPill || wantsSharp || wantsHide)
    ) {
      const lines = code.split('\n');
      const hitIdx = lines.findIndex((l) => l.includes(matchedNeedle));
      if (hitIdx !== -1) {
        for (let j = hitIdx; j >= Math.max(0, hitIdx - 8); j -= 1) {
          if (lines[j].includes('className="')) {
            let line = lines[j];
            if (colorHit) {
              const tw = colorKeywords[colorHit];
              const shade = colorHit === 'black' || colorHit === 'dark' ? '900' : '600';
              const wantsTextColor =
                /\b(text|font|headline|heading|title|copy)\b/i.test(lower) ||
                ['h1', 'h2', 'h3', 'p', 'span'].includes(tagName);
              const wantsBgColor =
                /\b(bg|background|button|btn|card|badge|fill)\b/i.test(lower) ||
                ['button', 'a'].includes(tagName);

              if (wantsBgColor && tw !== 'white') {
                if (/\bbg-(white|black|[a-z]+-\d{2,3})\b/.test(line)) {
                  line = line.replace(/\bbg-(white|black|[a-z]+-\d{2,3})\b/g, `bg-${tw}-${shade}`);
                } else {
                  line = line.replace('className="', `className="bg-${tw}-${shade} text-white `);
                }
                if (/\bhover:bg-[a-z]+-\d{2,3}\b/.test(line)) {
                  line = line.replace(
                    /\bhover:bg-[a-z]+-\d{2,3}\b/g,
                    `hover:bg-${tw}-${shade === '900' ? '800' : '500'}`
                  );
                }
                changes.push(`styled element background to ${colorHit}`);
              } else if (wantsTextColor) {
                const textVal = tw === 'white' ? 'text-white' : `text-${tw}-${shade}`;
                if (/\btext-(white|black|[a-z]+-\d{2,3})\b/.test(line)) {
                  line = line.replace(/\btext-(white|black|[a-z]+-\d{2,3})\b/g, textVal);
                } else {
                  line = line.replace('className="', `className="${textVal} `);
                }
                changes.push(`updated element text color to ${colorHit}`);
              }
            }

            if (wantsBigger) {
              line = line.replace(/\btext-(xs|sm|base|lg|xl|2xl|3xl|4xl)\b/, (m, sz) => {
                const scale = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl'];
                const next = scale[Math.min(scale.length - 1, scale.indexOf(sz) + 1)];
                return `text-${next}`;
              });
              changes.push('increased element size');
            }
            if (wantsSmaller) {
              line = line.replace(/\btext-(sm|base|lg|xl|2xl|3xl|4xl|5xl)\b/, (m, sz) => {
                const scale = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl'];
                const next = scale[Math.max(0, scale.indexOf(sz) - 1)];
                return `text-${next}`;
              });
              changes.push('reduced element size');
            }
            if (wantsPill) {
              line = line.replace(/\brounded(-[a-z0-9]+)?\b/, 'rounded-full');
              changes.push('updated corners to pill');
            }
            if (wantsSharp) {
              line = line.replace(/\brounded(-[a-z0-9]+)?\b/, 'rounded-md');
              changes.push('updated corners to sharp');
            }
            if (wantsHide && !line.includes('hidden')) {
              line = line.replace('className="', 'className="hidden ');
              changes.push('hid element');
            }

            lines[j] = line.replace(/\s{2,}/g, ' ');
            code = lines.join('\n');
            break;
          }
        }
      }
    }

    if (changes.length > 0 && code !== files[matchedFile]) {
      return {
        updatedFiles: { [matchedFile]: code },
        summary: `Applied Pin #${pin.number} on <${tagName}> in ${matchedFile}: ${changes.join(', ')}.`,
      };
    }
  }

  // Fallback to smart Demo revision
  const fallback = applyDemoChatRevision(files, instruction);
  return {
    updatedFiles: fallback.updatedFiles,
    summary: `Applied Pin #${pin.number}: ${fallback.summary}`,
  };
}

export async function applyReviewPinFix(
  projectId,
  pinId,
  { overrideProvider, overrideModel } = {}
) {
  const existing = await projectStore.findById(projectId);
  if (!existing) throw new Error('Project not found');

  const pin = (existing.reviewPins || []).find((item) => String(item.id) === String(pinId));
  if (!pin) throw new Error('Review pin not found.');

  const { model, info } = createModelForProvider(overrideProvider, overrideModel);
  let updatedFiles = {};
  let summary = '';

  const elementDesc = pin.element
    ? `<${pin.element.tag || 'element'}> text="${(pin.element.text || '').slice(0, 140)}" classes="${(
        pin.element.className || ''
      ).slice(0, 160)}" section="${pin.element.sectionHint || 'unknown'}"`
    : 'No element metadata';

  const repliesContext =
    Array.isArray(pin.replies) && pin.replies.length > 0
      ? `\nThread replies:\n${pin.replies
          .map((r) => `- ${r.authorName} (${r.authorRole}): ${r.text}`)
          .join('\n')}`
      : '';

  if (!info.isDemo && model) {
    const filesContext = Object.entries(existing.files || {})
      .map(([fp, code]) => `=== FILE: ${fp} ===\n${code}`)
      .join('\n\n');

    const promptText = `Apply client review feedback Pin #${pin.number} from ${pin.authorName}:
Category: ${pin.category || 'general'}
Target Element: ${elementDesc}
Client Comment: ${pin.comment}
${pin.voiceTranscript ? `Voice Note Transcript: ${pin.voiceTranscript}` : ''}${repliesContext}

Update ONLY the file(s) needed to resolve this feedback cleanly while keeping all existing JSX, imports, and styles valid.

Current project files:
${filesContext}`;

    const raw = await generateWithRetry({
      model,
      system: CHAT_EDIT_SYSTEM_PROMPT,
      prompt: promptText,
      maxRetries: 1,
      temperature: 0.25,
    });
    const parsed = chatRevisionSchema.parse(extractJsonFromText(raw));
    summary = parsed.summary;
    for (const [k, v] of Object.entries(parsed.updatedFiles)) {
      const normalized = normalizeFilePath(k);
      const stripped = stripCodeFences(v);
      updatedFiles[normalized] = normalized.endsWith('.css')
        ? sanitizeGeneratedCss(stripped)
        : repairHallucinatedPhotoUrls(stripped);
    }
  } else {
    await sleep(450);
    const demoResult = applyDeterministicPinEdit(existing.files || {}, pin);
    updatedFiles = demoResult.updatedFiles;
    summary = demoResult.summary;
  }

  const touchedList = Object.keys(updatedFiles);
  const now = new Date().toISOString();

  const updatedProject = await projectStore.mutate(projectId, (p) => {
    for (const [fp, code] of Object.entries(updatedFiles)) {
      p.files[fp] = code;
    }
    const nextVersion = (p.versions?.length || 0) + 1;
    recordVersion(
      p,
      `v${nextVersion}: Client Pin #${pin.number}`,
      `Resolved Pin #${pin.number} (${pin.authorName}): ${pin.comment.slice(0, 90)}`
    );

    p.messages.push(
      makeMsg(
        'assistant',
        `Resolved Client Pin #${pin.number} from **${pin.authorName}**: ${summary}`,
        'fix',
        touchedList[0] || null,
        { filesTouched: touchedList, versionNumber: nextVersion }
      )
    );

    p.reviewPins = (p.reviewPins || []).map((item) => {
      if (String(item.id) !== String(pinId)) return item;
      return {
        ...item,
        status: 'resolved',
        resolvedAt: now,
        resolvedBy: info.isDemo ? 'Voli Studio' : `${info.provider} (${info.model})`,
        resolvedVersion: nextVersion,
        resolutionSummary: summary,
      };
    });
  });

  return { project: updatedProject, summary, filesTouched: touchedList };
}
