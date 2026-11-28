import React, { useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import {
  CROP_DICTIONARY,
  GetMandiPricesOutput,
  STATE_ALIASES,
} from '@mandimitra/shared';
import { I18nMessages } from '../i18n/index.js';
import { getDemoMandiPrices } from '../data/demoScenario.js';
import { cacheMandiPrices, getCachedMandiPrices } from '../utils/storage.js';
import { DataStatusBadge } from './ResultsCard.js';

interface MandiPricesViewProps {
  messages: I18nMessages;
  initialCrop?: string;
  initialState?: string;
  initialDistrict?: string;
  isOnline: boolean;
  isDemoMode?: boolean;
}

export const MandiPricesView: React.FC<MandiPricesViewProps> = ({
  messages,
  initialCrop = 'Paddy',
  initialState = 'Andhra Pradesh',
  initialDistrict = '',
  isOnline,
  isDemoMode = false,
}) => {
  const [crop, setCrop] = useState(initialCrop);
  const [state, setState] = useState(initialState);
  const [district, setDistrict] = useState(initialDistrict);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GetMandiPricesOutput | null>(() =>
    isDemoMode ? getDemoMandiPrices() : null
  );

  useEffect(() => {
    if (isDemoMode) {
      setResult(getDemoMandiPrices());
    }
  }, [isDemoMode]);

  useEffect(() => {
    if (initialCrop) setCrop(initialCrop);
    if (initialState) setState(initialState);
    if (initialDistrict !== undefined) setDistrict(initialDistrict);
  }, [initialCrop, initialState, initialDistrict]);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (isDemoMode) {
      setResult(getDemoMandiPrices());
      return;
    }
    if (!state.trim()) {
      setError(messages.mandiPage.stateRequired);
      return;
    }

    const queryCrop = crop.trim() || 'Paddy';
    const queryState = state.trim();
    const queryDistrict = district.trim() || undefined;

    if (!isOnline) {
      const cached = await getCachedMandiPrices(queryCrop, queryState, queryDistrict);
      setResult(
        cached ?? {
          crop: queryCrop,
          state: queryState,
          district: queryDistrict ?? null,
          records: [],
          summary: { lowestModal: null, highestModal: null, averageModal: null },
          status: 'UNAVAILABLE',
          message: 'Device is offline and no cached mandi data was found for this crop/location.',
        }
      );
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams({
        crop: queryCrop,
        state: queryState,
      });
      if (queryDistrict) params.set('district', queryDistrict);
      const res = await fetch(`/api/mandi-prices?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as GetMandiPricesOutput;
      await cacheMandiPrices(queryCrop, queryState, queryDistrict, data);
      setResult(data);
    } catch {
      const cached = await getCachedMandiPrices(queryCrop, queryState, queryDistrict);
      setResult(
        cached ?? {
          crop: queryCrop,
          state: queryState,
          district: queryDistrict ?? null,
          records: [],
          summary: { lowestModal: null, highestModal: null, averageModal: null },
          status: 'UNAVAILABLE',
          message: 'Could not reach market data service. No fallback price is guessed.',
        }
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="mandi-page-heading" className="space-y-5">
      <div className="card p-4 sm:p-6 space-y-4">
        <div>
          <h2 id="mandi-page-heading" className="text-xl font-bold text-forest">
            {messages.mandiPage.title}
          </h2>
          <p className="text-sm text-ink-soft mt-1">{messages.mandiPage.subtitle}</p>
        </div>

        <form onSubmit={(e) => void handleSearch(e)} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="mandi-crop" className="field-label">
              {messages.cropLabel}
            </label>
            <input
              id="mandi-crop"
              list="mandi-crop-list"
              value={crop}
              onChange={(e) => setCrop(e.target.value)}
              className="field-input"
            />
            <datalist id="mandi-crop-list">
              {CROP_DICTIONARY.map((c) => (
                <option key={c.canonical} value={c.canonical} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="mandi-state" className="field-label">
              {messages.stateLabel}
            </label>
            <input
              id="mandi-state"
              list="mandi-state-list"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="field-input"
            />
            <datalist id="mandi-state-list">
              {STATE_ALIASES.map((s) => (
                <option key={s.canonical} value={s.canonical} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="mandi-district"
              className="field-label"
            >
              {messages.districtLabel}
            </label>
            <input
              id="mandi-district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="Guntur, Warangal..."
              className="field-input"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full sm:w-auto"
            >
              {loading ? (
                <RefreshCw aria-hidden="true" className="h-5 w-5 animate-spin" />
              ) : (
                <Search aria-hidden="true" className="h-5 w-5" />
              )}
              <span>{loading ? messages.mandiPage.loading : messages.mandiPage.searchButton}</span>
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" className="sr-status sr-status-error">
            {error}
          </p>
        )}
      </div>

      {result && (
        <div className="card p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-forest break-words">
                {result.crop} — {result.state}
                {result.district ? ` (${result.district})` : ''}
              </h3>
              <p className="text-sm text-ink-soft">{result.message}</p>
            </div>
            <DataStatusBadge status={result.status} />
          </div>

          {result.summary.averageModal && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-brand-50 border border-brand-200 p-3">
              <div>
                <div className="text-xs font-semibold text-ink-soft">Lowest Modal</div>
                <div className="text-lg font-bold text-forest">
                  ₹{result.summary.lowestModal?.value ?? '--'}/qtl
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-ink-soft">Average Modal</div>
                <div className="text-lg font-extrabold text-brand-700">
                  ₹{result.summary.averageModal.value}/qtl
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-ink-soft">Highest Modal</div>
                <div className="text-lg font-bold text-forest">
                  ₹{result.summary.highestModal?.value ?? '--'}/qtl
                </div>
              </div>
            </div>
          )}

          {result.records.length > 0 && (
            <div className="space-y-2">
              {result.records.map((rec, idx) => (
                <div
                  key={`${rec.mandi}-${idx}`}
                  className="rounded-xl border border-glass-edge bg-white p-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-forest break-words">
                      {rec.mandi} ({rec.district})
                    </div>
                    <div className="text-xs text-ink-faint break-words">
                      {rec.commodity}
                      {rec.variety ? ` • ${rec.variety}` : ''} • Arrival:{' '}
                      {rec.modalPrice.reportingDate ?? 'Unknown'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right text-sm">
                      <div className="font-extrabold text-brand-700">
                        {messages.mandiPage.modalLabel}: ₹{rec.modalPrice.value}/qtl
                      </div>
                      <div className="text-xs text-ink-faint">
                        {messages.mandiPage.minLabel} ₹{rec.minPrice.value} –{' '}
                        {messages.mandiPage.maxLabel} ₹{rec.maxPrice.value}
                      </div>
                    </div>
                    <DataStatusBadge status={rec.modalPrice.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
