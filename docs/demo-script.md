# AGROVIA — 3-Minute Live Demo Script

**Tagline:** *"Every Farmer's Voice. Every Fair Price."*

---

## 0:00 – 0:25 | Problem & Core Promise
- **Show:** Home screen (`English` / `తెలుగు` / `हिन्दी` header switcher, Guest Mode badge).
- **Say:** "When a trader offers a farmer ₹2,300 or quotes per bag, small farmers rarely know what they will actually take home after deductions, or how it compares to nearby mandis and MSP. AGROVIA answers one question honestly, in the farmer's own language, without guessing numbers."

## 0:25 – 1:10 | Voice-First Capture & Ambiguity Handling (Telugu / Mixed)
- **Action:** Switch to **తెలుగు**, tap **మాట్లాడండి (Start Speaking)** (or click sample prompt / type):
  > *"నా దగ్గర 20 క్వింటాళ్ల వరి ఉంది, వ్యాపారి క్వింటాల్‌కు 2300 రూపాయలు ఇస్తామంటున్నాడు"*
- **Highlight:**
  - Live transcript updates immediately.
  - Show a quick second utterance with missing bag weight (*"30 బస్తాల వేరుశనగ క్వింటాల్‌కు 6400"*) -> point out the **single targeted clarifying question** asking kg per bag ("We never guess bag weight").
  - Also show ambiguous *"2300"* without unit -> asks per quintal vs per kg.

## 1:10 – 1:55 | Confirm Before Calculating + Sample Deductions
- **Action:** On the **Confirmation Card**, enter `50` kg/bag (or use the `20 quintals paddy` card) and tap **"Load Sample Charges"**.
- **Highlight:**
  - Every sample charge shows the mandatory badge: **`Sample – edit to match your trader`**.
  - Calculation does **not** run until the farmer explicitly clicks **Confirm & Calculate Net Payment** (Rule 4).
  - Show itemised Gross → Deductions → Net Payment (`₹44,980.00`) computed deterministically with `decimal.js`.

## 1:55 – 2:30 | Market Reference, MSP Honesty & Voice Playback
- **Action:** Point to **Mandi Price Reference** (`LIVE` / `CACHED` / `UNAVAILABLE` badge) and **MSP Reference** (`CACHED`, GoI Kharif 2026-27 `₹2,441/qtl` with official source link + *"MSP is a government reference/procurement price, not a guaranteed local selling price"*).
- **Action:** Click **Play** (and toggle speed `0.75x` / `1.0x` / `1.25x`) and click **Explain MSP** / **Nearby better-priced mandi** follow-ups.
- **Say:** "Notice the app never tells the farmer to accept or reject — the farmer stays in control."

## 2:30 – 3:00 | Offline Mode, Privacy & Fallback Plan
- **Action:** Toggle browser **Offline** (Airplane Mode) -> show persistent **Offline Banner**, run a calculation in **Calculator**, show **History** persistence and **Settings → Delete My Data**.

---

## Fallback Plan (If Live APIs or Browser Mic Fail During Demo)
1. **If `data.gov.in` / Agmarknet API times out or has no key:**
   - The app honestly displays `UNAVAILABLE` (or `CACHED` with timestamp if previously queried).
   - Click **"Try Demo Scenario (Sample Data)"** on Home: activates persistent purple **`Sample Data`** (`SAMPLE`) banner with seeded `Guntur APMC (Sample)` and `Paddy` scenario so the full comparison flow can be demonstrated without misrepresenting sample data as live!
2. **If Browser Microphone (`Web Speech API`) is blocked or offline:**
   - The UI automatically shows the fallback notice and keeps the **typed input bar + sample phrase chips** active in `te`, `hi`, and `en`.
3. **If Device lacks Telugu/Hindi TTS voice:**
   - The UI hides the Play button (no dead UI) and displays the localized fallback notice alongside the plain-language bullet summary.
