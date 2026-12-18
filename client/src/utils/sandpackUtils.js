const DEFAULT_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Voli Preview</title>
    <script src="https://cdn.tailwindcss.com"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

const DEFAULT_INDEX_JS = `import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

const root = createRoot(document.getElementById('root'));
root.render(
  <StrictMode>
    <App />
  </StrictMode>
);
`;

const FALLBACK_APP_JS = `import React from 'react';

export default function App() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-800 p-8">
      <div className="text-center max-w-md">
        <h1 className="text-2xl font-bold mb-2">Ready to Preview</h1>
        <p className="text-sm text-slate-500">Your generated website files will render here.</p>
      </div>
    </div>
  );
}
`;

export function normalizeProjectFiles(rawFiles = {}) {
  const normalized = {};

  for (const [key, val] of Object.entries(rawFiles || {})) {
    const cleanKey = key.startsWith('/') ? key : `/${key}`;
    const code = typeof val === 'string' ? val : val?.code || '';
    normalized[cleanKey] = code;
  }

  return normalized;
}

export function buildSandpackFiles(rawFiles = {}) {
  const userFiles = normalizeProjectFiles(rawFiles);
  const sandpackFiles = {};

  for (const [filePath, code] of Object.entries(userFiles)) {
    sandpackFiles[filePath] = { code };
  }

  // If project uses /App.jsx instead of /App.js, provide a re-export bridge at /App.js
  if (!sandpackFiles['/App.js'] && sandpackFiles['/App.jsx']) {
    sandpackFiles['/App.js'] = {
      code: `export { default } from './App.jsx';\n`,
      hidden: true,
    };
  } else if (!sandpackFiles['/App.js']) {
    sandpackFiles['/App.js'] = { code: FALLBACK_APP_JS };
  }

  if (!sandpackFiles['/styles.css']) {
    sandpackFiles['/styles.css'] = { code: '/* Global styles */\n' };
  }

  if (!sandpackFiles['/public/index.html']) {
    sandpackFiles['/public/index.html'] = { code: DEFAULT_HTML, hidden: true };
  }

  if (!sandpackFiles['/index.js']) {
    sandpackFiles['/index.js'] = { code: DEFAULT_INDEX_JS, hidden: true };
  }

  return sandpackFiles;
}

export function getEditableFilePaths(rawFiles = {}) {
  return Object.keys(normalizeProjectFiles(rawFiles))
    .filter((p) => p !== '/public/index.html' && p !== '/index.js')
    .sort((a, b) => {
      if (a === '/App.js' || a === '/App.jsx') return -1;
      if (b === '/App.js' || b === '/App.jsx') return 1;
      if (a === '/styles.css') return -1;
      if (b === '/styles.css') return 1;
      return a.localeCompare(b);
    });
}

export const SANDPACK_DEPENDENCIES = {
  'lucide-react': '^0.487.0',
};

export const SANDPACK_EXTERNAL_RESOURCES = ['https://cdn.tailwindcss.com'];
