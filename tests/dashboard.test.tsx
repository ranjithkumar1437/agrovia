// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../client/src/App.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('Stage 4 7-section Dashboard & Accessibility', () => {
  it('navigates across all 7 sections with semantic landmarks and aria-current', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/msp/catalog')) {
        return new Response(
          JSON.stringify({
            version: '2026.11.1',
            updatedAt: '2026-11-26T15:00:00Z',
            entries: [
              {
                crop: 'Paddy',
                season: 'Kharif 2026-27',
                marketingYear: '2026-27',
                pricePerQuintal: 2441,
                notificationTitle: 'CCEA MSP Kharif 2026-27',
                url: 'https://desagri.gov.in/document-category/minimum-support-prices/',
                effectiveDate: '2026-10-01',
                lastVerifiedOn: '2026-11-26',
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/mandi-prices')) {
        return new Response(
          JSON.stringify({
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
                  fetchedAt: '2026-11-26T15:00:00Z',
                  status: 'LIVE',
                },
                modalPrice: {
                  value: 2450,
                  unit: 'INR/quintal',
                  source: 'Agmarknet',
                  sourceUrl: 'https://data.gov.in',
                  reportingDate: '2026-11-26',
                  fetchedAt: '2026-11-26T15:00:00Z',
                  status: 'LIVE',
                },
                maxPrice: {
                  value: 2550,
                  unit: 'INR/quintal',
                  source: 'Agmarknet',
                  sourceUrl: 'https://data.gov.in',
                  reportingDate: '2026-11-26',
                  fetchedAt: '2026-11-26T15:00:00Z',
                  status: 'LIVE',
                },
              },
            ],
            summary: {
              lowestModal: null,
              highestModal: null,
              averageModal: {
                value: 2450,
                unit: 'INR/quintal',
                source: 'Agmarknet',
                sourceUrl: 'https://data.gov.in',
                reportingDate: '2026-11-26',
                fetchedAt: '2026-11-26T15:00:00Z',
                status: 'LIVE',
              },
            },
            status: 'LIVE',
            message: '1 live Agmarknet record(s) found.',
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    render(<App />);

    // Switch UI to English for clear assertions
    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    // Landmark checks
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument();

    // 1. Home active by default
    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page');

    // 2. Calculator tab: standalone calculation without voice
    fireEvent.click(screen.getByRole('button', { name: 'Calculator' }));
    expect(screen.getByRole('button', { name: 'Calculator' })).toHaveAttribute(
      'aria-current',
      'page'
    );

    fireEvent.change(screen.getByLabelText('Crop'), { target: { value: 'Paddy' } });
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Quantity Unit'), { target: { value: 'quintal' } });
    fireEvent.change(screen.getByLabelText("Trader's Offered Price (₹)"), {
      target: { value: '2300' },
    });
    fireEvent.change(screen.getByLabelText('Price Unit'), { target: { value: 'per_quintal' } });

    // Force offline fallback for quick local evaluate test, then back online for Mandi/MSP tabs
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Calculate Net Payment' }));

    await waitFor(() => {
      expect(screen.getByTestId('net-payment-value')).toHaveTextContent('₹23000.00');
    });

    // Follow-up buttons work
    fireEvent.click(screen.getByRole('button', { name: 'Explain deductions' }));
    expect(screen.getByText(/No deductions were entered/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Explain MSP' }));
    expect(screen.getByText(/MSP for Paddy/i)).toBeInTheDocument();

    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });

    // 3. Mandi Prices tab
    fireEvent.click(screen.getByRole('button', { name: 'Mandi Prices' }));
    fireEvent.click(screen.getByRole('button', { name: 'Check Mandi Prices' }));
    await waitFor(() => {
      expect(screen.getByText(/Guntur APMC/)).toBeInTheDocument();
      expect(screen.getAllByText('LIVE').length).toBeGreaterThan(0);
    });

    // 4. MSP Info tab
    fireEvent.click(screen.getByRole('button', { name: 'MSP Info' }));
    await waitFor(() => {
      expect(screen.getByText(/CCEA MSP Kharif 2026-27/)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/MSP is a government reference\/procurement price/i)
    ).toBeInTheDocument();

    // 5. History tab shows saved calculation
    fireEvent.click(screen.getByRole('button', { name: 'History' }));
    expect(screen.getByText(/Paddy • 10 quintal/)).toBeInTheDocument();

    // 6. Settings tab & Delete My Data privacy control
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete My Data' }));

    // Re-check History after deletion (language reset to default 'en')
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'History' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'History' }));
    expect(screen.getByText('No confirmed calculations saved yet.')).toBeInTheDocument();

    // 7. Voice tab
    fireEvent.click(screen.getByRole('button', { name: 'Voice' }));
    expect(screen.getByRole('button', { name: 'Voice' })).toHaveAttribute('aria-current', 'page');
  });
});
