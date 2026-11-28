/**
 * SupabaseMspProvider — reads MSP data from the `msp_entries` Supabase table.
 *
 * Falls back to JsonMspProvider if Supabase is not configured or if the
 * table returns no rows for a given crop (so the JSON file acts as a cache
 * seed and the DB is the source of truth going forward).
 */

import {
  CROP_DICTIONARY,
  GetApplicableMSPInput,
  GetApplicableMSPOutput,
  MspCatalog,
} from '@mandimitra/shared';
import { MspProvider } from '../agent/tools.js';
import { getMspEntries } from '../db/repository.js';
import { isSupabaseConfigured } from '../db/supabaseClient.js';
import { JsonMspProvider } from './mspProvider.js';

const MSP_DISCLAIMER =
  'MSP is a government reference/procurement price, not a guaranteed local selling price.';

const MS_PER_DAY = 24 * 3600 * 1000;
const MSP_STALE_DAYS = 180;

function normalizeCropName(cropInput: string): string {
  const lower = cropInput.trim().toLowerCase();
  for (const entry of CROP_DICTIONARY) {
    if (entry.canonical.toLowerCase() === lower) return entry.canonical;
    if (entry.aliases.some((a) => a.toLowerCase() === lower)) return entry.canonical;
  }
  return cropInput.trim();
}

export class SupabaseMspProvider implements MspProvider {
  private readonly fallback: JsonMspProvider;
  private readonly nowFn: () => number;

  constructor(options: { nowFn?: () => number } = {}) {
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.fallback = new JsonMspProvider({ nowFn: this.nowFn });
  }

  /** getCatalog returns the JSON fallback catalog — only used by /api/msp/catalog */
  getCatalog(): MspCatalog {
    return this.fallback.getCatalog();
  }

  async getMSP(input: GetApplicableMSPInput): Promise<GetApplicableMSPOutput> {
    // If Supabase isn't configured, fall through to the JSON file immediately
    if (!isSupabaseConfigured()) {
      return this.fallback.getMSP(input);
    }

    const canonicalCrop = normalizeCropName(input.crop);

    let rows;
    try {
      rows = await getMspEntries(canonicalCrop);
    } catch (err) {
      console.warn('[SupabaseMspProvider] DB fetch failed, falling back to JSON:', err);
      return this.fallback.getMSP(input);
    }

    // No DB rows → fall back to JSON
    if (!rows || rows.length === 0) {
      return this.fallback.getMSP(input);
    }

    // Season filter
    let selected = rows[0]; // rows already ordered by effective_date desc
    if (input.season) {
      const targetSeason = input.season.trim().toLowerCase();
      const match = rows.find((r) => r.season.toLowerCase() === targetSeason);
      if (!match) {
        return {
          crop: canonicalCrop,
          season: input.season,
          msp: {
            value: null,
            unit: 'INR/quintal',
            source: 'Government of India MSP Schedule',
            sourceUrl: null,
            reportingDate: null,
            fetchedAt: new Date().toISOString(),
            status: 'UNAVAILABLE',
            reason: `No MSP entry found for "${canonicalCrop}" in season "${input.season}".`,
          },
          notificationTitle: null,
          effectiveDate: null,
          lastVerifiedOn: null,
          disclaimer: MSP_DISCLAIMER,
        };
      }
      selected = match;
    } else {
      // Choose most recent entry whose effectiveDate <= today
      const todayIso = new Date(this.nowFn()).toISOString().slice(0, 10);
      selected = rows.find((r) => r.effective_date <= todayIso) ?? rows[0];
    }

    if (!selected) {
      return this.fallback.getMSP(input);
    }

    const verifiedMs = Date.parse(selected.last_verified_on);
    const verifiedAgeDays = Number.isFinite(verifiedMs)
      ? (this.nowFn() - verifiedMs) / MS_PER_DAY
      : Infinity;
    const status = verifiedAgeDays > MSP_STALE_DAYS ? 'STALE' : 'CACHED';

    return {
      crop: selected.crop,
      season: selected.season,
      msp: {
        value: selected.price_per_quintal,
        unit: 'INR/quintal',
        source: selected.notification_title,
        sourceUrl: selected.source_url,
        reportingDate: selected.effective_date,
        fetchedAt: new Date().toISOString(),
        status,
        reason:
          status === 'STALE'
            ? `Last verified on ${selected.last_verified_on} (>180 days ago); verify latest GoI notification.`
            : `Curated official MSP schedule (verified ${selected.last_verified_on}).`,
      },
      notificationTitle: selected.notification_title,
      effectiveDate: selected.effective_date,
      lastVerifiedOn: selected.last_verified_on,
      disclaimer: MSP_DISCLAIMER,
    };
  }
}
