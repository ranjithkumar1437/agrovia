import {
  DataStatus,
  GetApplicableMSPOutput,
  GetMandiPricesOutput,
  MspCatalog,
  classifyMarketDataStatus,
} from '@mandimitra/shared';
import { HistoryItem, UserSettings } from '../types/navigation.js';
import { idbClearAllStores, idbGet, idbSet } from './idb.js';

const SETTINGS_KEY = 'mandimitra_settings_v1';
const HISTORY_KEY = 'mandimitra_history_v1';
const MANDI_CACHE_PREFIX = 'mandimitra_mandi_cache_';
const MSP_CACHE_PREFIX = 'mandimitra_msp_cache_';
const MSP_CATALOG_KEY = 'mandimitra_msp_catalog_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  language: 'en',
  defaultState: '',
  defaultDistrict: '',
  defaultTtsRate: 1,
  theme: 'light',
  textSize: 'normal',
};

function sanitizeSettings(parsed: Partial<UserSettings> | null): UserSettings {
  if (!parsed) return DEFAULT_SETTINGS;
  return {
    language:
      parsed.language === 'hi' || parsed.language === 'te' || parsed.language === 'en'
        ? parsed.language
        : 'en',
    defaultState: typeof parsed.defaultState === 'string' ? parsed.defaultState : '',
    defaultDistrict: typeof parsed.defaultDistrict === 'string' ? parsed.defaultDistrict : '',
    defaultTtsRate:
      typeof parsed.defaultTtsRate === 'number' && parsed.defaultTtsRate >= 0.5
        ? parsed.defaultTtsRate
        : 1,
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
    textSize:
      parsed.textSize === 'large' || parsed.textSize === 'xlarge' ? parsed.textSize : 'normal',
  };
}

export function loadUserSettings(): UserSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return sanitizeSettings(JSON.parse(raw) as Partial<UserSettings>);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function loadUserSettingsAsync(): Promise<UserSettings> {
  const fromIdb = await idbGet<Partial<UserSettings>>('kv', SETTINGS_KEY);
  if (fromIdb) return sanitizeSettings(fromIdb);
  return loadUserSettings();
}

export function saveUserSettings(settings: UserSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
  void idbSet('kv', SETTINGS_KEY, settings);
}

export function loadHistory(): HistoryItem[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function loadHistoryAsync(): Promise<HistoryItem[]> {
  const fromIdb = await idbGet<HistoryItem[]>('history', 'items');
  if (Array.isArray(fromIdb) && fromIdb.length > 0) {
    return fromIdb;
  }
  return loadHistory();
}

export function saveHistory(items: HistoryItem[]): void {
  const trimmed = items.slice(0, 50);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
  void idbSet('history', 'items', trimmed);
}

export interface CachedPayload<T> {
  cachedAt: string;
  data: T;
}

function makeMandiKey(crop: string, state: string, district?: string): string {
  return `${crop.trim().toLowerCase()}|${state.trim().toLowerCase()}|${(district ?? '').trim().toLowerCase()}`;
}

export async function cacheMandiPrices(
  crop: string,
  state: string,
  district: string | undefined,
  payload: GetMandiPricesOutput,
  nowIso = new Date().toISOString()
): Promise<void> {
  if (payload.status === 'UNAVAILABLE' || payload.status === 'SAMPLE') return;
  const key = makeMandiKey(crop, state, district);
  const record: CachedPayload<GetMandiPricesOutput> = { cachedAt: nowIso, data: payload };
  await idbSet('mandiCache', key, record);
  try {
    window.localStorage.setItem(`${MANDI_CACHE_PREFIX}${key}`, JSON.stringify(record));
  } catch {
    // Ignore
  }
}

export async function getCachedMandiPrices(
  crop: string,
  state: string,
  district?: string,
  nowMs = Date.now()
): Promise<GetMandiPricesOutput | null> {
  const key = makeMandiKey(crop, state, district);
  let record = await idbGet<CachedPayload<GetMandiPricesOutput>>('mandiCache', key);
  if (!record) {
    try {
      const raw = window.localStorage.getItem(`${MANDI_CACHE_PREFIX}${key}`);
      if (raw) record = JSON.parse(raw) as CachedPayload<GetMandiPricesOutput>;
    } catch {
      record = null;
    }
  }
  if (!record) return null;

  const cachedTimeLabel = new Date(record.cachedAt).toLocaleString();
  const rehydratedRecords = record.data.records.map((rec) => {
    const status = classifyMarketDataStatus({
      reportingDate: rec.modalPrice.reportingDate,
      fetchedAt: record!.cachedAt,
      fromCache: true,
      isOffline: true,
      nowMs,
    });
    return {
      ...rec,
      minPrice: { ...rec.minPrice, fetchedAt: record!.cachedAt, status },
      modalPrice: { ...rec.modalPrice, fetchedAt: record!.cachedAt, status },
      maxPrice: { ...rec.maxPrice, fetchedAt: record!.cachedAt, status },
    };
  });

  const anyStale =
    rehydratedRecords.length === 0 ||
    rehydratedRecords.every((r) => r.modalPrice.status === 'STALE');
  const overallStatus: DataStatus = anyStale ? 'STALE' : 'CACHED';

  const avg = record.data.summary.averageModal
    ? {
        ...record.data.summary.averageModal,
        fetchedAt: record.cachedAt,
        status: overallStatus,
      }
    : null;

  return {
    ...record.data,
    records: rehydratedRecords,
    summary: {
      lowestModal: record.data.summary.lowestModal
        ? { ...record.data.summary.lowestModal, fetchedAt: record.cachedAt, status: overallStatus }
        : null,
      highestModal: record.data.summary.highestModal
        ? { ...record.data.summary.highestModal, fetchedAt: record.cachedAt, status: overallStatus }
        : null,
      averageModal: avg,
    },
    status: overallStatus,
    message:
      overallStatus === 'STALE'
        ? `Offline cache from ${cachedTimeLabel} is STALE (>24h old or arrival date >3 days). Verify current mandi rates before selling.`
        : `Offline cached data (cached at ${cachedTimeLabel}). Verify current arrivals when online.`,
  };
}

export async function cacheMspCatalog(
  catalog: MspCatalog,
  nowIso = new Date().toISOString()
): Promise<void> {
  const record: CachedPayload<MspCatalog> = { cachedAt: nowIso, data: catalog };
  await idbSet('mspCache', MSP_CATALOG_KEY, record);
  try {
    window.localStorage.setItem(MSP_CATALOG_KEY, JSON.stringify(record));
  } catch {
    // Ignore
  }
}

export async function getCachedMspCatalog(): Promise<CachedPayload<MspCatalog> | null> {
  const idbVal = await idbGet<CachedPayload<MspCatalog>>('mspCache', MSP_CATALOG_KEY);
  if (idbVal) return idbVal;
  try {
    const raw = window.localStorage.getItem(MSP_CATALOG_KEY);
    return raw ? (JSON.parse(raw) as CachedPayload<MspCatalog>) : null;
  } catch {
    return null;
  }
}

export async function cacheApplicableMsp(
  crop: string,
  payload: GetApplicableMSPOutput,
  nowIso = new Date().toISOString()
): Promise<void> {
  if (payload.msp.status === 'UNAVAILABLE' || payload.msp.status === 'SAMPLE') return;
  const key = crop.trim().toLowerCase();
  const record: CachedPayload<GetApplicableMSPOutput> = { cachedAt: nowIso, data: payload };
  await idbSet('mspCache', key, record);
  try {
    window.localStorage.setItem(`${MSP_CACHE_PREFIX}${key}`, JSON.stringify(record));
  } catch {
    // Ignore
  }
}

export async function getCachedApplicableMsp(
  crop: string
): Promise<GetApplicableMSPOutput | null> {
  const key = crop.trim().toLowerCase();
  let record = await idbGet<CachedPayload<GetApplicableMSPOutput>>('mspCache', key);
  if (!record) {
    try {
      const raw = window.localStorage.getItem(`${MSP_CACHE_PREFIX}${key}`);
      if (raw) record = JSON.parse(raw) as CachedPayload<GetApplicableMSPOutput>;
    } catch {
      record = null;
    }
  }
  if (!record) return null;

  return {
    ...record.data,
    msp: {
      ...record.data.msp,
      status: record.data.msp.status === 'STALE' ? 'STALE' : 'CACHED',
      reason: `Cached on ${new Date(record.cachedAt).toLocaleString()}`,
    },
  };
}

export async function deleteAllUserData(): Promise<void> {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('mandimitra_')) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore
  }
  await idbClearAllStores();
}
