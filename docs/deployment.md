# AGROVIA — Deployment Guide

## 1. Architecture Overview
- **Frontend (`client/dist`)**: Static React + Vite + Tailwind PWA bundle served over HTTPS (required for Web Speech API and Service Worker registration).
- **Backend (`server/dist`)**: Node.js 22+ Express API server proxying Agmarknet (`data.gov.in`), serving curated `data/msp.json`, running the 6-tool orchestrator, and hosting optional cloud STT/TTS/LLM adapters.
- **Shared (`shared/dist`)**: TypeScript workspace compiled before `server` and `client`.

## 2. Environment Variables (Server-Only)
Configure `.env` on the backend host (never embed these in `client` or `VITE_*` variables):

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `PORT` | No | `4000` | Express HTTP port |
| `NODE_ENV` | Yes (prod) | `development` | Set to `production` |
| `CORS_ORIGIN` | Yes (prod) | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed frontend origins |
| `DATA_GOV_IN_API_KEY` | Recommended | `""` | data.gov.in API key for live Agmarknet mandi rates (`UNAVAILABLE` if unset) |
| `AGMARKNET_RESOURCE_ID` | No | `9ef84268-d588-465a-a308-a864a43d0070` | data.gov.in Agmarknet dataset resource UUID |
| `LLM_PROVIDER` | No | `deterministic` | `deterministic` (zero external cost), `openai`, or `gemini` |
| `LLM_API_KEY` | Optional | `""` | Server-only API key when external LLM provider is enabled |
| `LLM_MODEL` | Optional | `""` | Model identifier for external LLM adapter |
| `MONGODB_URI` | Optional | `""` | Optional MongoDB connection (guest mode works without DB) |

## 3. Build & Start Commands
```powershell
npm ci
npm run build
npm test

# Start production Express backend
$env:NODE_ENV="production"
$env:PORT="4000"
$env:CORS_ORIGIN="https://your-domain.example"
node server/dist/server.js
```

## 4. Hosting & Reverse Proxy Setup
1. **Deploy Frontend**: Upload `client/dist/` to CDN/static host (Netlify, Vercel, Cloudflare Pages, or Nginx).
   - Serve `/sw.js` with `Cache-Control: no-cache` so browser updates pick up new Service Worker versions immediately.
   - Serve `/assets/*` with long-lived immutable caching (`Cache-Control: public, max-age=31536000, immutable`).
2. **Deploy Backend**: Run `node server/dist/server.js` on Render, Railway, Fly.io, or a VPS behind Nginx/Caddy TLS.
3. **Proxy `/api/*`**: Route `/api/*` from the frontend domain to the backend port (`4000`) so browser fetches stay same-origin and avoid CORS round-trips on slow 2G/3G networks.
4. **Verify Health**: Confirm `GET /api/health` returns `{ "ok": true }` and `GET /api/msp/catalog` returns curated entries.
