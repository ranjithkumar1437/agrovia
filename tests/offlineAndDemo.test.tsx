// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { GetMandiPricesOutput } from '@mandimitra/shared';
import App from '../client/src/App.js';
import { cacheMandiPrices, getCachedMandiPrices } from '../client/src/utils/storage.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('Stage 5 Offline, IndexedDB Cache, History, Demo Mode & PWA', () => {
  it('validates PWA manifest.webmanifest and sw.js exist', () => {
    const manifestPath = path.resolve(process.cwd(), 'client/public/manifest.webmanifest');
    const swPath = path.resolve(process.cwd(), 'client/public/sw.js');
    expect(fs.existsSync(manifestPath)).toBe(true);
    expect(fs.existsSync(swPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
      name: string;
      display: string;
      icons: unknown[];
    };
    expect(manifest.name).toBe('AGROVIA');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThan(0);
  });

  it('never presents offline cached mandi data as LIVE and flags STALE after 24h', async () => {
    const t0 = Date.UTC(2026, 10, 26, 10, 0, 0);
    const livePayload: GetMandiPricesOutput = {
      crop: 'Paddy',
      state: 'Andhra Pradesh',
      district: 'Guntur',
      records: [
        {
          state: 'Andhra Pradesh',
          district: 'Guntur',
          mandi: 'Guntur APMC',
          commodity: 'Paddy',
          variety: 'BPT-5204',
          minPrice: {
            value: 2300,
            unit: 'INR/quintal',
            source: 'Agmarknet',
            sourceUrl: 'https://data.gov.in',
            reportingDate: '2026-11-26',
            fetchedAt: new Date(t0).toISOString(),
            status: 'LIVE',
          },
          modalPrice: {
            value: 2420,
            unit: 'INR/quintal',
            source: 'Agmarknet',
            sourceUrl: 'https://data.gov.in',
            reportingDate: '2026-11-26',
            fetchedAt: new Date(t0).toISOString(),
            status: 'LIVE',
          },
          maxPrice: {
            value: 2520,
            unit: 'INR/quintal',
            source: 'Agmarknet',
            sourceUrl: 'https://data.gov.in',
            reportingDate: '2026-11-26',
            fetchedAt: new Date(t0).toISOString(),
            status: 'LIVE',
          },
        },
      ],
      summary: {
        lowestModal: null,
        highestModal: null,
        averageModal: {
          value: 2420,
          unit: 'INR/quintal',
          source: 'Agmarknet',
          sourceUrl: 'https://data.gov.in',
          reportingDate: '2026-11-26',
          fetchedAt: new Date(t0).toISOString(),
          status: 'LIVE',
        },
      },
      status: 'LIVE',
      message: 'Live fetch',
    };

    await cacheMandiPrices(
      'Paddy',
      'Andhra Pradesh',
      'Guntur',
      livePayload,
      new Date(t0).toISOString()
    );

    // 2 hours later offline => CACHED (never LIVE!), with timestamp in message
    const cached2h = await getCachedMandiPrices(
      'Paddy',
      'Andhra Pradesh',
      'Guntur',
      t0 + 2 * 3600 * 1000
    );
    expect(cached2h?.status).toBe('CACHED');
    expect(cached2h?.records[0]?.modalPrice.status).toBe('CACHED');
    expect(cached2h?.message).toMatch(/cached at/i);

    // 26 hours later offline => STALE (>24h cache)
    const stale26h = await getCachedMandiPrices(
      'Paddy',
      'Andhra Pradesh',
      'Guntur',
      t0 + 26 * 3600 * 1000
    );
    expect(stale26h?.status).toBe('STALE');
    expect(stale26h?.message).toMatch(/STALE/i);
  });

  it('persists history across remounts and supports offline airplane-mode calculation', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });

    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    fireEvent.click(screen.getByRole('button', { name: 'Calculator' }));

    fireEvent.change(screen.getByLabelText('Crop'), { target: { value: 'Maize' } });
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Quantity Unit'), { target: { value: 'quintal' } });
    fireEvent.change(screen.getByLabelText("Trader's Offered Price (₹)"), {
      target: { value: '2400' },
    });
    fireEvent.change(screen.getByLabelText('Price Unit'), { target: { value: 'per_quintal' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Calculate Net Payment' }));

    await waitFor(() => {
      expect(screen.getByTestId('net-payment-value')).toHaveTextContent('₹24000.00');
    });

    // Unmount and remount to verify persistence
    unmount();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    fireEvent.click(screen.getByRole('button', { name: 'History' }));

    expect(screen.getByText(/Maize • 10 quintal/)).toBeInTheDocument();
  });

  it('runs Demo Mode with persistent SAMPLE badges and exits cleanly', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    fireEvent.click(screen.getByRole('button', { name: /Try Demo Scenario/i }));

    // Persistent Sample Data banner active
    expect(screen.getByText(/Demo Mode Active/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Paddy')).toBeInTheDocument();
    expect(screen.getAllByText(/Sample – edit to match your trader/).length).toBeGreaterThan(0);

    // Confirm seeded scenario (40 bags * 50kg = 20 qtl * 2300 = 46000 - 2% (920) - 100 = 44980.00)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Calculate Net Payment' }));
    await waitFor(() => {
      expect(screen.getByTestId('net-payment-value')).toHaveTextContent('₹44980.00');
    });
    expect(screen.getAllByText('Sample Data').length).toBeGreaterThanOrEqual(2);

    // Exit Demo Mode
    fireEvent.click(screen.getByRole('button', { name: 'Exit Demo Mode' }));
    expect(screen.queryByText(/Demo Mode Active/i)).not.toBeInTheDocument();

    // Demo run should not pollute History
    fireEvent.click(screen.getByRole('button', { name: 'History' }));
    expect(screen.getByText(/No confirmed calculations saved yet/i)).toBeInTheDocument();
  });
});
