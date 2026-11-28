# AGROVIA

**"Every Farmer's Voice. Every Fair Price."**

AGROVIA is an India-first, voice-first agricultural market companion designed for small and marginal farmers. It helps answer one practical question: **"Is this trader's offer fair, and what will I actually receive?"**

## Key Principles
- **Zero fabricated prices**: Every external price or MSP figure carries a strict freshness/provenance status (`LIVE`, `CACHED`, `STALE`, `SAMPLE`, `UNAVAILABLE`). Missing data shows `UNAVAILABLE`, never a guessed number.
- **Deterministic decimal-safe math**: All currency and unit conversions (`kg`, `quintal`, `tonne`, `bag`, `khandi`) use `decimal.js` with `ROUND_HALF_UP` paise-level accounting. Local bag/khandi weights are never assumed.
- **Confirm before calculating**: Spoken or typed numbers, units, and deductions are displayed in an editable confirmation card and explicitly confirmed before calculation.
- **Farmer stays in control**: Comparisons against Agmarknet mandi rates and Government of India MSP never tell the farmer to accept or reject an offer; MSP is always labeled as a government reference/procurement price, not a guaranteed local selling price.
- **Privacy & guest-first**: Works with zero login, stores no raw voice audio, keeps all API keys on the server, and includes a one-tap **Delete My Data** control.

## Monorepo Structure
```text
mandimitra-ai 2/
├── client/        # React 19 + Vite + Tailwind v4 + Lucide PWA (te / hi / en)
├── server/        # Express API, 6-tool orchestrating agent, Agmarknet & MSP providers
├── shared/        # Shared Zod schemas, decimal-safe calculator, multilingual parser, security helpers
├── data/          # Curated official msp.json + 36 multilingual parser evaluation fixtures
├── tests/         # Vitest unit, integration, React UI, offline/demo, and security test suites
└── docs/          # Testing report, deployment guide, security checklist, and 3-minute demo script
```

## Quick Start
```powershell
# 1. Install dependencies
npm install

# 2. Configure environment (optional; guest mode & deterministic parser/calculator work with empty keys)
Copy-Item .env.example .env

# 3. Typecheck, build all workspaces, and run tests
npm run typecheck
npm run build
npm test

# 4. Run parser evaluation across 36 te/hi/en/mixed fixtures
npm run eval:parser

# 5. Start backend and frontend dev servers
npm run dev:server   # http://localhost:4000
npm run dev:client   # http://localhost:5173
```

## Updating Curated MSP Data
```powershell
npm run msp:update -- --crop "Paddy" --season "Kharif 2026-27" --price 2441 --title "CCEA MSP Kharif 2026-27" --url "https://desagri.gov.in/document-category/minimum-support-prices/" --effectiveDate 2026-10-01
```

## Documentation
- [Testing Report](docs/testing-report.md)
- [Deployment Guide](docs/deployment.md)
- [Security Checklist](docs/security-checklist.md)
- [3-Minute Demo Script](docs/demo-script.md)
