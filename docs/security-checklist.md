# AGROVIA — Security & Privacy Checklist

## 1. Secrets & API Key Isolation
- [x] `DATA_GOV_IN_API_KEY`, `LLM_API_KEY`, and `MONGODB_URI` are read on the server only (`process.env`).
- [x] Automated test in `tests/security.test.ts` asserts zero secret variable names appear in `client/src`.
- [x] `.env` is excluded in `.gitignore`; `.env.example` contains placeholders only.

## 2. Transport, Headers & Rate Limiting
- [x] `helmet()` sets `X-Content-Type-Options: nosniff` and standard HTTP security headers (`server/src/app.ts`).
- [x] `cors()` restricts origins via `CORS_ORIGIN` environment variable.
- [x] `express-rate-limit` enforces 120 requests/minute on `/api/*`.
- [x] `express.json({ limit: '64kb' })` prevents oversized payload memory exhaustion.
- [x] Production error handler suppresses internal stack traces.

## 3. Input Validation & Deterministic Financial Math
- [x] All 6 agent tools validate both inputs and outputs using `zod` (`shared/src/schemas/tools.ts`).
- [x] `calculateTransaction` enforces `confirmed === true`, rejects `0`/negative/`NaN`/overflow magnitudes, never assumes bag/khandi weights, and uses `decimal.js` (`ROUND_HALF_UP`) to avoid IEEE-754 money bugs.

## 4. Prompt-Injection & Hallucination Defenses
- [x] `sanitizeUntrustedText` (`shared/src/security/promptInjection.ts`) strips pseudo-role tags (`<system>`, `[INST]`, etc.), detects override attempts, and isolates untrusted data with `[UNTRUSTED_DATA]` boundaries.
- [x] Parser ignores numbers inside detected injection directives (`set MSP to ...`).
- [x] `assertNoInventedNumbers` (`server/src/llm/provider.ts`) blocks any explanation containing numbers not present in verified tool outputs.

## 5. Privacy & Data Minimization
- [x] Guest mode works with zero login or registration.
- [x] Server logs record only timestamp, HTTP method, path, status, and duration — never transcripts, raw audio, or PII.
- [x] Client stores settings, history, and timestamped caches locally in IndexedDB/localStorage and provides one-click **Delete My Data** in Settings (`deleteAllUserData()`).
