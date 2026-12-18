# Voli

Full-stack AI product and website builder powered by React, Express, MongoDB (with local JSON fallback), and multi-provider AI (OpenAI, Google Gemini, OpenRouter, and an offline Demo Engine).

## What It Includes

- **Multimodal AI Builder:** Describe a product, attach screenshots or spec files, and watch Voli plan the architecture and build modular React + Tailwind files in real time.
- **Live Studio Workspace:** Floating desktop, tablet, and mobile preview sandbox, file tree, inline code editor, side-by-side code diff viewer, and version history with 1-click restore.
- **Click-to-Edit Visual Inspector:** Select any element directly inside the live preview to rewrite text, adjust styling, or run targeted edits.
- **Built-in App Data & Integrations:** Per-project database collections (`window.__VOLI_DB__`), SEO and Open Graph drawer, and public integration settings.
- **Gemini Live Voice Co-Builder & Voice Widgets:** Talk directly to Voli while building, or embed an interactive AI voice and FAQ widget into generated sites.
- **Client Pin Review Portal:** Share `/review/:id` links so clients can drop visual feedback pins directly on the rendered app and apply pins straight into code.
- **Credits, Plans & Publishing:** Built-in credit ledger (Free, Pro, Scale), sandbox billing checkout, security scan, instant `/publish/:id` sharing, ZIP export, and Vercel deployment configs.

## Local Development

```bash
# Install dependencies
cd server && npm install
cd ../client && npm install

# Configure environment variables
cp server/.env.example server/.env
cp client/.env.example client/.env

# Start API server (http://127.0.0.1:5050)
cd server && npm run dev

# Start Vite client (http://localhost:5173)
cd client && npm run dev
```

## Deploying to Vercel

Both `client/vercel.json` (Vite SPA rewrites) and `server/vercel.json` (Express serverless function with Fluid Compute) are included.

1. Deploy `server/` as a Vercel project and configure `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and your AI keys (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `OPENROUTER_API_KEY`).
2. Deploy `client/` as a Vercel project and set `VITE_API_URL` to your deployed backend URL.
