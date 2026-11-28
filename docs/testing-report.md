# AGROVIA — Testing Report

## 1. Automated Verification Summary
All automated checks run via `npm run typecheck`, `npm run build`, `npm run eval:parser`, and `npm test` (Vitest v3).

| Suite | File | Scope | Result |
|---|---|---|---|
| Calculator (Decimal-Safe) | `tests/calculator.test.ts` | Unit conversions (`kg`, `quintal`, `tonne`, `bag`, `khandi`), percentage/flat/per-unit deductions, `ROUND_HALF_UP` paise invariant, sample deduction badge, unconfirmed/missing-weight rejection, zero/negative/NaN/huge bounds | 7 / 7 passed |
| Multilingual Parser | `tests/parser.test.ts` | 36-utterance `te`/`hi`/`en`/`mixed` fixture gate (≥90% required), `"2300"` price-unit ambiguity prompt, Telugu missing bag-weight prompt, prompt-injection detection | 4 / 4 passed |
| Agent & Typed Tools | `tests/agent.test.ts` | `DataValueSchema` `UNAVAILABLE` invariants, end-to-end 6-tool pipeline with `UNAVAILABLE` and `LIVE` providers, `assertNoInventedNumbers` hallucination guard, `confirmed: true` enforcement | 5 / 5 passed |
| Market Data & MSP | `tests/marketAndMsp.test.ts` | `data/msp.json` mandatory source URL validation, `JsonMspProvider` alias resolution & `STALE`/`UNAVAILABLE` handling, `upsertMspEntry`, `classifyMarketDataStatus`, `AgmarknetMandiPriceProvider` caching/429/empty/schema failures, unit normalisation | 10 / 10 passed |
| Express HTTP API | `tests/serverApi.test.ts` | `/api/health`, `/api/parse`, `/api/evaluate` confirmation gate, `/api/voice/stt` `501` unconfigured fallback | 4 / 4 passed |
| Voice & Multilingual UI | `tests/voiceAndFlow.test.tsx` | Runtime STT/TTS capability detection, speech-to-confirmation-card flow in `te`/`hi`/`en`, confirm-before-calculate gate, TTS speed control, graceful text fallbacks with zero dead buttons | 3 / 3 passed |
| 7-Section Dashboard | `tests/dashboard.test.tsx` | Semantic landmarks, skip link, `aria-current="page"` across all 7 tabs, standalone calculator, 5 follow-ups, Mandi Prices, MSP Info, History, Settings & Delete My Data | 1 / 1 passed |
| Offline, Cache & Demo | `tests/offlineAndDemo.test.tsx` | PWA manifest & `sw.js`, timestamped `CACHED`/`STALE` offline cache (never `LIVE`), airplane-mode calculation & persisted history, seeded `SAMPLE` Demo Mode | 4 / 4 passed |
| Security & Secret Isolation | `tests/security.test.ts` | Helmet headers, CORS origin allowlist, oversized payload rejection, zero secret keys in `client/src` | 3 / 3 passed |

## 2. Multilingual Parser Evaluation
Executed via `npm run eval:parser` against `data/fixtures/parser-utterances.json`:
- **Total Utterances**: 36 (`en`, `te`, `hi`, `mixed`, including Telugu/Devanagari numerals, spoken number words, missing bag weights, price-unit ambiguity, and prompt injection)
- **Checks Passed**: **252 / 252 (100%)** (threshold: ≥ 90%)
- **Known Scope Boundaries**: Single-offer utterances across 18 core crops; multi-crop sentences or unlisted transliterated crop spellings fall back to `null` and trigger a targeted clarifying question.

## 3. Production Bundle Metrics (`npm run build`)
Measured from `vite build` for `@mandimitra/client`:
- `dist/index.html`: `0.83 kB` (`0.46 kB` gzipped)
- CSS bundle: `23.95 kB` (`5.35 kB` gzipped)
- JS bundle: `454.31 kB` (`135.27 kB` gzipped — within the `< 250 KB` gzipped budget)

## 4. Manual Device & Browser Verification Matrix
*(To be completed on physical hardware / Chrome DevTools before public rollout)*

| Check | Target Environment | Verification Steps |
|---|---|---|
| Mobile Layout (360px) | Chrome DevTools 360×640 & budget Android | Verify zero horizontal scroll, 48px+ tap targets, 16px+ text across all 7 tabs |
| Voice STT/TTS (`te-IN`, `hi-IN`, `en-IN`) | Chrome on Android (2–3 GB RAM) | Speak offer in Telugu, Hindi, and mixed Tenglish; confirm card edits; test TTS speed (`0.75x`, `1x`, `1.25x`); disable device Telugu TTS to verify fallback banner |
| Airplane Mode PWA | Installed Chrome PWA offline | Enable Airplane Mode, reload app, calculate net payment, verify Offline banner and `CACHED`/`STALE` labels on prior lookups |
| Lighthouse Mobile Audit | Chrome DevTools Lighthouse (Mobile, Slow 4G/3G) | Verify Performance ≥ 90 and Accessibility ≥ 90 |
