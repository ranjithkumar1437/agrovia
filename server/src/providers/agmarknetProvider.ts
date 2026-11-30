import { Decimal } from 'decimal.js';
import { z } from 'zod';
import {
  CROP_DICTIONARY,
  DataStatus,
  DataValue,
  GetMandiPricesInput,
  GetMandiPricesOutput,
  MandiPriceRecord,
  classifyMarketDataStatus,
  formatDateIsoDay,
  parseMarketDateToUtcMs,
} from '@mandimitra/shared';
import { MandiPriceProvider } from '../agent/tools.js';

const AgmarknetRawRecordSchema = z.object({
  state: z.string().min(1),
  district: z.string().min(1),
  market: z.string().min(1),
  commodity: z.string().min(1),
  variety: z.string().optional().nullable(),
  arrival_date: z.string().optional().nullable(),
  min_price: z.union([z.string(), z.number()]),
  max_price: z.union([z.string(), z.number()]),
  modal_price: z.union([z.string(), z.number()]),
});

const AgmarknetApiResponseSchema = z.object({
  records: z.array(z.unknown()),
});

const COMMODITY_TO_AGMARKNET: Record<string, string[]> = {
  Paddy: ['Paddy(Dhan)(Common)', 'Paddy'],
  Cotton: ['Cotton'],
  Chilli: ['Chilli Red', 'Dry Chillies', 'Green Chilli'],
  Maize: ['Maize'],
  Jowar: ['Jowar(Sorghum)'],
  Wheat: ['Wheat'],
  Groundnut: ['Groundnut'],
  Turmeric: ['Turmeric'],
  Soybean: ['Soyabean', 'Soybean'],
  'Red Gram (Tur)': ['Arhar (Tur/Red Gram)(Whole)', 'Red Gram'],
  'Bengal Gram (Chana)': ['Bengal Gram(Gram)(Whole)', 'Gram'],
  'Green Gram (Moong)': ['Green Gram (Moong)(Whole)', 'Moong'],
  'Black Gram (Urad)': ['Black Gram (Urad Beans)(Whole)', 'Urad'],
  Onion: ['Onion'],
  Tomato: ['Tomato'],
  Sugarcane: ['Sugarcane'],
  Bajra: ['Bajra(Pearl Millet/Cumbu)'],
  Mustard: ['Mustard'],
};

interface CachedMandiEntry {
  fetchedAt: string;
  rawRecords: z.infer<typeof AgmarknetRawRecordSchema>[];
  crop: string;
  state: string;
  district: string | null;
}

export interface AgmarknetProviderOptions {
  apiKey?: string;
  resourceId?: string;
  fetchFn?: typeof fetch;
  nowFn?: () => number;
  timeoutMs?: number;
}

function normalizeCrop(cropInput: string): string {
  const lower = cropInput.trim().toLowerCase();
  for (const entry of CROP_DICTIONARY) {
    if (
      entry.canonical.toLowerCase() === lower ||
      entry.aliases.some((a) => a.toLowerCase() === lower)
    ) {
      return entry.canonical;
    }
  }
  return cropInput.trim();
}

function parsePositivePrice(raw: string | number): number | null {
  const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Decimal(n).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export class AgmarknetMandiPriceProvider implements MandiPriceProvider {
  private readonly apiKey: string;
  private readonly resourceId: string;
  private readonly fetchFn: typeof fetch;
  private readonly nowFn: () => number;
  private readonly timeoutMs: number;
  private readonly cache = new Map<string, CachedMandiEntry>();

  constructor(options: AgmarknetProviderOptions = {}) {
    this.apiKey = (options.apiKey ?? process.env.DATA_GOV_IN_API_KEY ?? '').trim();
    this.resourceId = (
      options.resourceId ??
      process.env.AGMARKNET_RESOURCE_ID ??
      '9ef84268-d588-465a-a308-a864a43d0070'
    ).trim();
    this.fetchFn = options.fetchFn ?? fetch;
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.timeoutMs = options.timeoutMs ?? 8000;
  }

  private getCacheKey(crop: string, state: string, district?: string): string {
    return `${crop.toLowerCase()}|${state.trim().toLowerCase()}|${(district ?? '').trim().toLowerCase()}`;
  }

  private buildUnavailable(
    crop: string,
    state: string,
    district: string | null,
    message: string
  ): GetMandiPricesOutput {
    return {
      crop,
      state,
      district,
      records: [],
      summary: {
        lowestModal: null,
        highestModal: null,
        averageModal: null,
      },
      status: 'UNAVAILABLE',
      message,
    };
  }

  private buildOutputFromRawRecords(params: {
    rawRecords: z.infer<typeof AgmarknetRawRecordSchema>[];
    crop: string;
    state: string;
    district: string | null;
    fetchedAt: string;
    fromCache: boolean;
    warningPrefix?: string;
  }): GetMandiPricesOutput {
    const nowMs = this.nowFn();
    const sourceUrl = `https://www.data.gov.in/resource/${this.resourceId}`;
    const sourceName = 'Agmarknet (data.gov.in)';

    const normalized: MandiPriceRecord[] = [];
    for (const r of params.rawRecords) {
      const minVal = parsePositivePrice(r.min_price);
      const modalVal = parsePositivePrice(r.modal_price);
      const maxVal = parsePositivePrice(r.max_price);
      if (minVal === null || modalVal === null || maxVal === null) {
        continue;
      }

      const parsedDateMs = parseMarketDateToUtcMs(r.arrival_date);
      const isoReportDate = parsedDateMs !== null ? formatDateIsoDay(parsedDateMs) : null;
      const status = classifyMarketDataStatus({
        reportingDate: isoReportDate,
        fetchedAt: params.fetchedAt,
        fromCache: params.fromCache,
        nowMs,
      });

      const makeDv = (value: number): DataValue => ({
        value,
        unit: 'INR/quintal',
        source: sourceName,
        sourceUrl,
        reportingDate: isoReportDate,
        fetchedAt: params.fetchedAt,
        status,
      });

      normalized.push({
        state: r.state.trim(),
        district: r.district.trim(),
        mandi: r.market.trim(),
        commodity: r.commodity.trim(),
        variety: r.variety?.trim() || null,
        minPrice: makeDv(minVal),
        modalPrice: makeDv(modalVal),
        maxPrice: makeDv(maxVal),
      });
    }

    if (normalized.length === 0) {
      return this.buildUnavailable(
        params.crop,
        params.state,
        params.district,
        'Agmarknet returned no valid price records for this crop and location.'
      );
    }

    // Determine aggregate freshness status conservatively
    const statuses = normalized.map((n) => n.modalPrice.status);
    let overallStatus: DataStatus;
    if (statuses.every((s) => s === 'STALE')) {
      overallStatus = 'STALE';
    } else if (params.fromCache) {
      overallStatus = statuses.some((s) => s === 'CACHED') ? 'CACHED' : 'STALE';
    } else {
      overallStatus = statuses.some((s) => s === 'LIVE') ? 'LIVE' : 'STALE';
    }

    const sortedByModal = [...normalized].sort(
      (a, b) => (a.modalPrice.value ?? 0) - (b.modalPrice.value ?? 0)
    );
    const lowestModal = sortedByModal[0]!.modalPrice;
    const highestModal = sortedByModal[sortedByModal.length - 1]!.modalPrice;

    const sumModal = normalized.reduce(
      (acc, r) => acc.plus(r.modalPrice.value ?? 0),
      new Decimal(0)
    );
    const avgModalVal = sumModal
      .div(normalized.length)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toNumber();

    const latestReportingDate =
      normalized
        .map((r) => r.modalPrice.reportingDate)
        .filter((d): d is string => Boolean(d))
        .sort()
        .pop() ?? null;

    const averageModal: DataValue = {
      value: avgModalVal,
      unit: 'INR/quintal',
      source: sourceName,
      sourceUrl,
      reportingDate: latestReportingDate,
      fetchedAt: params.fetchedAt,
      status: overallStatus,
    };

    const baseMsg =
      overallStatus === 'STALE'
        ? `${normalized.length} Agmarknet record(s) found, but data is STALE (>3 days old or cache >24h).`
        : overallStatus === 'CACHED'
          ? `${normalized.length} Agmarknet record(s) served from cache (fetched ${params.fetchedAt}).`
          : `${normalized.length} live Agmarknet record(s) found.`;

    return {
      crop: params.crop,
      state: params.state,
      district: params.district,
      records: normalized,
      summary: {
        lowestModal,
        highestModal,
        averageModal,
      },
      status: overallStatus,
      message: params.warningPrefix ? `${params.warningPrefix} ${baseMsg}` : baseMsg,
    };
  }

  private async queryAgmarknet(
    commodityFilter: string,
    state: string,
    district?: string
  ): Promise<
    | { ok: true; records: z.infer<typeof AgmarknetRawRecordSchema>[] }
    | { ok: false; code: 'RATE_LIMITED' | 'SCHEMA_ERROR' | 'HTTP_ERROR' | 'NETWORK_ERROR'; message: string }
  > {
    const url = new URL(`https://api.data.gov.in/resource/${this.resourceId}`);
    url.searchParams.set('api-key', this.apiKey);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', '50');
    url.searchParams.set('filters[state]', state.trim());
    url.searchParams.set('filters[commodity]', commodityFilter);
    if (district?.trim()) {
      url.searchParams.set('filters[district]', district.trim());
    }

    let response: Response;
    try {
      response = await this.fetchFn(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      const cause =
        err instanceof Error && 'cause' in err
          ? (err as Error & { cause?: unknown }).cause
          : undefined;

      console.error('[Agmarknet] Network failure:', {
        name: err instanceof Error ? err.name : 'Unknown',
        message: err instanceof Error ? err.message : String(err),
        cause:
          cause instanceof Error
            ? { name: cause.name, message: cause.message }
            : cause,
      });

      return {
        ok: false,
        code: 'NETWORK_ERROR',
        message: err instanceof Error ? `Agmarknet request failed: ${err.message}` : 'Network error',
      };
    }

    if (response.status === 429) {
      return {
        ok: false,
        code: 'RATE_LIMITED',
        message: 'Agmarknet API rate limit exceeded (HTTP 429).',
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        code: 'HTTP_ERROR',
        message: `Agmarknet API returned HTTP ${response.status}.`,
      };
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      return {
        ok: false,
        code: 'SCHEMA_ERROR',
        message: 'Agmarknet returned invalid JSON.',
      };
    }

    const parsedOuter = AgmarknetApiResponseSchema.safeParse(json);
    if (!parsedOuter.success) {
      return {
        ok: false,
        code: 'SCHEMA_ERROR',
        message: 'Agmarknet API response schema changed (missing records array).',
      };
    }

    const validRecords: z.infer<typeof AgmarknetRawRecordSchema>[] = [];
    for (const item of parsedOuter.data.records) {
      const parsedRec = AgmarknetRawRecordSchema.safeParse(item);
      if (parsedRec.success) {
        validRecords.push(parsedRec.data);
      }
    }

    if (parsedOuter.data.records.length > 0 && validRecords.length === 0) {
      return {
        ok: false,
        code: 'SCHEMA_ERROR',
        message: 'Agmarknet record schema changed; no records matched expected fields.',
      };
    }

    return { ok: true, records: validRecords };
  }

  async fetchPrices(input: GetMandiPricesInput): Promise<GetMandiPricesOutput> {
    const canonicalCrop = normalizeCrop(input.crop);
    const cacheKey = this.getCacheKey(canonicalCrop, input.state, input.district);
    const cached = this.cache.get(cacheKey);
    const district = input.district?.trim() || null;

    // Serve fresh cache within 24h if cached entry exists AND API key is missing
    if (!this.apiKey) {
      if (cached) {
        return this.buildOutputFromRawRecords({
          rawRecords: cached.rawRecords,
          crop: canonicalCrop,
          state: input.state,
          district,
          fetchedAt: cached.fetchedAt,
          fromCache: true,
        });
      }
      return this.buildUnavailable(
        canonicalCrop,
        input.state,
        district,
        'Agmarknet API key (DATA_GOV_IN_API_KEY) is not configured on the server; live mandi prices are unavailable.'
      );
    }

    // Check fresh cache (< 24h) before hitting external rate-limited API
    if (cached) {
      const cacheAgeHours = (this.nowFn() - Date.parse(cached.fetchedAt)) / (3600 * 1000);
      if (Number.isFinite(cacheAgeHours) && cacheAgeHours < 24) {
        return this.buildOutputFromRawRecords({
          rawRecords: cached.rawRecords,
          crop: canonicalCrop,
          state: input.state,
          district,
          fetchedAt: cached.fetchedAt,
          fromCache: true,
        });
      }
    }

    const candidates = COMMODITY_TO_AGMARKNET[canonicalCrop] ?? [canonicalCrop];
    let lastError: { code: string; message: string } | null = null;

    for (const commodityCandidate of candidates) {
      const res = await this.queryAgmarknet(commodityCandidate, input.state, input.district);
      if (!res.ok) {
        lastError = res;
        break;
      }
      if (res.records.length > 0) {
        const fetchedAt = new Date(this.nowFn()).toISOString();
        this.cache.set(cacheKey, {
          fetchedAt,
          rawRecords: res.records,
          crop: canonicalCrop,
          state: input.state,
          district,
        });
        return this.buildOutputFromRawRecords({
          rawRecords: res.records,
          crop: canonicalCrop,
          state: input.state,
          district,
          fetchedAt,
          fromCache: false,
        });
      }
    }

    // On rate limit or network failure, fall back to cache ONLY with honest CACHED/STALE labeling
    if (lastError && cached) {
      return this.buildOutputFromRawRecords({
        rawRecords: cached.rawRecords,
        crop: canonicalCrop,
        state: input.state,
        district,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
        warningPrefix: `${lastError.message} Showing previously cached data:`,
      });
    }

    if (lastError) {
      return this.buildUnavailable(canonicalCrop, input.state, district, lastError.message);
    }

    return this.buildUnavailable(
      canonicalCrop,
      input.state,
      district,
      `No Agmarknet mandi price records found for ${canonicalCrop} in ${district ? `${district}, ` : ''}${input.state}.`
    );
  }
}
