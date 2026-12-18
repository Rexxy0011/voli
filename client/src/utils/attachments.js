export const MAX_ATTACHMENTS = 6;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_TEXT_CHARS = 80000;
export const LONG_PASTE_THRESHOLD = 1800;

export function createPastedTextAttachment(rawText = '', existingAttachments = []) {
  const text = String(rawText || '').trim();
  if (!text) return null;
  const clipped = text.slice(0, MAX_TEXT_CHARS);
  const existingPastedCount = (existingAttachments || []).filter((a) =>
    String(a?.name || '').startsWith('pasted-spec')
  ).length;
  const suffix = existingPastedCount > 0 ? `-${existingPastedCount + 1}` : '';
  const lineCount = clipped.split(/\r?\n/).length;
  const byteSize = new Blob([clipped]).size;
  return {
    id: `paste-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'file',
    name: `pasted-spec${suffix}.md`,
    mimeType: 'text/markdown',
    size: byteSize,
    lineCount,
    isPastedSpec: true,
    textContent: clipped,
  };
}

export const ACCEPTED_ATTACHMENTS =
  'image/*,.txt,.md,.markdown,.json,.csv,.html,.htm,.css,.js,.jsx,.ts,.tsx,.svg,.xml,.yaml,.yml,.sql,.env.example,.pdf';

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'csv',
  'html',
  'htm',
  'css',
  'js',
  'jsx',
  'ts',
  'tsx',
  'svg',
  'xml',
  'yaml',
  'yml',
  'sql',
  'py',
  'rb',
  'go',
  'java',
  'sh',
  'log',
]);

export function formatFileSize(bytes = 0) {
  if (!bytes || bytes < 1024) return `${Math.max(1, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        try {
          const maxDim = 1280;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        } catch {
          resolve(String(reader.result));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readTextFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.onload = () => {
      const raw = String(reader.result || '');
      resolve(raw.slice(0, MAX_TEXT_CHARS));
    };
    reader.readAsText(file);
  });
}

function extractReadablePdfStrings(buffer) {
  try {
    const raw = new TextDecoder('latin1').decode(buffer);
    const matches = raw.match(/\(([^()\\]{4,180})\)/g) || [];
    const cleaned = matches
      .map((m) => m.slice(1, -1).replace(/[^\x20-\x7E\n]/g, ' ').trim())
      .filter((s) => /[a-zA-Z]{2,}/.test(s))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned.slice(0, MAX_TEXT_CHARS);
  } catch {
    return '';
  }
}

function readPdfFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.onload = () => {
      const extracted = extractReadablePdfStrings(reader.result);
      resolve(
        extracted ||
          `[Attached PDF document: ${file.name} (${formatFileSize(file.size)}). Use its title and any instructions in the user prompt.]`
      );
    };
    reader.readAsArrayBuffer(file);
  });
}

export async function processFilesToAttachments(fileList, existingCount = 0) {
  const files = Array.from(fileList || []);
  const remaining = Math.max(0, MAX_ATTACHMENTS - existingCount);
  const added = [];
  const errors = [];

  if (remaining === 0) {
    return {
      added,
      errors: [`You can attach up to ${MAX_ATTACHMENTS} files or images at once.`],
    };
  }

  for (const file of files.slice(0, remaining)) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const isImage = Boolean(file.type?.startsWith('image/')) && ext !== 'svg';
    const isPdf = file.type === 'application/pdf' || ext === 'pdf';
    const isTextLike =
      file.type?.startsWith('text/') ||
      file.type === 'application/json' ||
      file.type === 'application/xml' ||
      file.type === 'image/svg+xml' ||
      TEXT_EXTENSIONS.has(ext);

    if (isImage) {
      if (file.size > MAX_IMAGE_BYTES) {
        errors.push(`${file.name} is over 5 MB.`);
        continue;
      }
      try {
        const dataUrl = await compressImageFile(file);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: 'image',
          name: file.name,
          mimeType: file.type || 'image/jpeg',
          size: file.size,
          dataUrl,
        });
      } catch (err) {
        errors.push(err.message);
      }
    } else if (isPdf) {
      if (file.size > MAX_FILE_BYTES) {
        errors.push(`${file.name} is over 2 MB.`);
        continue;
      }
      try {
        const textContent = await readPdfFile(file);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: 'file',
          name: file.name,
          mimeType: 'application/pdf',
          size: file.size,
          textContent,
        });
      } catch (err) {
        errors.push(err.message);
      }
    } else if (isTextLike) {
      if (file.size > MAX_FILE_BYTES) {
        errors.push(`${file.name} is over 2 MB.`);
        continue;
      }
      try {
        const textContent = await readTextFile(file);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: 'file',
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          textContent,
        });
      } catch (err) {
        errors.push(err.message);
      }
    } else {
      errors.push(`Unsupported file type: ${file.name}`);
    }
  }

  if (files.length > remaining) {
    errors.push(`Kept the first ${remaining} attachment${remaining === 1 ? '' : 's'} (max ${MAX_ATTACHMENTS}).`);
  }

  return { added, errors };
}

export function serializeAttachmentsForApi(attachments = []) {
  return (attachments || []).map((a) => ({
    kind: a.kind,
    name: a.name,
    mimeType: a.mimeType,
    size: a.size,
    ...(a.kind === 'image' ? { dataUrl: a.dataUrl } : { textContent: a.textContent }),
  }));
}
