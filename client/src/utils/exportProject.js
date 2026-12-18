import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { normalizeProjectFiles } from './sandpackUtils';

function slugify(text = 'voli-project') {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'voli-project'
  );
}

export async function exportProjectAsZip(project) {
  const zip = new JSZip();
  const slug = slugify(project?.title);
  const files = normalizeProjectFiles(project?.files || {});

  // Add complete runnable Vite + React scaffold around generated files
  zip.file(
    'package.json',
    JSON.stringify(
      {
        name: slug,
        private: true,
        version: '1.0.0',
        type: 'module',
        scripts: {
          dev: 'vite',
          build: 'vite build',
          preview: 'vite preview',
        },
        dependencies: {
          'lucide-react': '^0.487.0',
          react: '^19.0.0',
          'react-dom': '^19.0.0',
        },
        devDependencies: {
          '@vitejs/plugin-react': '^4.3.4',
          vite: '^6.2.2',
        },
      },
      null,
      2
    )
  );

  zip.file(
    'vite.config.js',
    `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  esbuild: {
    loader: 'jsx',
    include: /src\\/.*\\.jsx?$/,
    exclude: [],
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: { '.js': 'jsx' },
    },
  },
});
`
  );

  zip.file(
    'index.html',
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${project?.title || 'Voli Website'}</title>
    <script src="https://cdn.tailwindcss.com"></script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`
  );

  zip.file(
    'src/main.jsx',
    `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.js';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`
  );

  for (const [filePath, code] of Object.entries(files)) {
    const cleanRel = filePath.replace(/^\/+/, '');
    if (cleanRel === 'public/index.html' || cleanRel === 'index.js') continue;
    zip.file(`src/${cleanRel}`, code);
  }

  zip.file(
    'README.md',
    `# ${project?.title || 'Voli Website'}

Generated with **Voli**.

## Run Locally

\`\`\`bash
npm install
npm run dev
\`\`\`
`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  saveAs(blob, `${slug}.zip`);
}
