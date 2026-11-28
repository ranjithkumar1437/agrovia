// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../client/src/App.js';
import { detectVoiceCapabilities } from '../client/src/voice/voiceManager.js';
import { SttAdapter, SttCallbacks, TtsAdapter } from '../client/src/voice/voiceTypes.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function createMockStt(supported: boolean, simulatedFinal?: string): SttAdapter & {
  startedLangs: string[];
} {
  const startedLangs: string[] = [];
  return {
    providerName: 'web-speech',
    startedLangs,
    isSupported: () => supported,
    start(lang, callbacks: SttCallbacks) {
      startedLangs.push(lang);
      if (simulatedFinal) {
        callbacks.onInterim(simulatedFinal.slice(0, 12));
        callbacks.onFinal(simulatedFinal);
        callbacks.onEnd();
      }
    },
    stop: vi.fn(),
  };
}

function createMockTts(opts: {
  supported: boolean;
  supportedLangs?: string[];
}): TtsAdapter & {
  spokenCalls: Array<{ text: string; lang: string; rate: number }>;
} {
  const spokenCalls: Array<{ text: string; lang: string; rate: number }> = [];
  return {
    providerName: 'web-speech',
    spokenCalls,
    isSupported: () => opts.supported,
    hasVoiceForLanguage: (lang) => (opts.supportedLangs ?? []).includes(lang),
    speak(text, lang, rate, callbacks) {
      spokenCalls.push({ text, lang, rate });
      callbacks?.onStart?.();
    },
    stop: vi.fn(),
  };
}

describe('Voice capability detection & fallbacks', () => {
  it('detects missing STT and missing Telugu/Hindi TTS voice gracefully', () => {
    const caps = detectVoiceCapabilities(
      'te',
      createMockStt(false),
      createMockTts({ supported: true, supportedLangs: ['en'] })
    );

    expect(caps.sttSupported).toBe(false);
    expect(caps.sttProvider).toBe('none');
    expect(caps.ttsSupported).toBe(false);
    expect(caps.ttsVoiceAvailableForLang).toBe(false);
    expect(caps.ttsFallbackReason).toContain('TE TTS voice');
  });

  it('supports speech-to-confirmation-card and confirm-before-calculate across Telugu, Hindi, and English', async () => {
    const sttTe = createMockStt(
      true,
      'నా దగ్గర 20 క్వింటాళ్ల వరి ఉంది, వ్యాపారి క్వింటాల్‌కు 2300 రూపాయలు ఇస్తామంటున్నాడు'
    );
    const ttsAll = createMockTts({ supported: true, supportedLangs: ['te', 'hi', 'en'] });

    // Force offline mode so evaluateOfferWithFallback uses on-device deterministic calculator cleanly
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });

    render(<App sttAdapter={sttTe} ttsAdapter={ttsAll} />);

    // Switch to Telugu ('te'): Start Speaking -> populates confirmation card
    fireEvent.click(screen.getByRole('button', { name: 'తెలుగు' }));
    fireEvent.click(screen.getByRole('button', { name: 'మాట్లాడండి' }));
    expect(sttTe.startedLangs).toEqual(['te']);

    // Confirmation card appears, but results MUST NOT appear before explicit confirmation (Rule 4)
    await waitFor(() => {
      expect(screen.getByDisplayValue('Paddy')).toBeInTheDocument();
    });
    expect(screen.queryByText(/₹46000\.00/)).not.toBeInTheDocument();

    // Load sample deductions and verify required Rule 7 notice
    fireEvent.click(
      screen.getByRole('button', { name: /నమూనా ఖర్చులు చూడండి/ })
    );
    expect(screen.getAllByText(/Sample – edit to match your trader/).length).toBeGreaterThan(0);

    // Explicitly confirm & calculate
    fireEvent.click(screen.getByRole('button', { name: 'నిర్ధారించి నికర మొత్తం లెక్కించు' }));
    await waitFor(() => {
      // Gross 46000 - 2% (920) - 100 = 44980.00
      expect(screen.getByTestId('net-payment-value')).toHaveTextContent('₹44980.00');
    });

    // Change speed and play TTS in Telugu
    fireEvent.change(screen.getByLabelText('వేగం'), { target: { value: '1.25' } });
    fireEvent.click(screen.getByRole('button', { name: 'వినండి' }));
    expect(ttsAll.spokenCalls[0]).toMatchObject({ lang: 'te', rate: 1.25 });

    // Switch to Hindi and test typed/parsed flow
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    fireEvent.change(screen.getByLabelText('जो समझा गया'), {
      target: { value: 'गेहूं 10 क्विंटल 2400 प्रति क्विंटल' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'विवरण पढ़ें' }));
    await waitFor(() => {
      expect(screen.getByDisplayValue('Wheat')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'पुष्टि करें और शुद्ध राशि निकालें' }));
    await waitFor(() => {
      expect(screen.getByTestId('net-payment-value')).toHaveTextContent('₹24000.00');
    });

    // Switch to English and test clarifying question on ambiguous price ("2300")
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    fireEvent.change(screen.getByLabelText('What Was Understood'), {
      target: { value: '15 quintals cotton trader offering 6800' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Read Offer' }));
    await waitFor(() => {
      expect(screen.getByText(/Please confirm the price unit/i)).toBeInTheDocument();
    });
  });

  it('switches gracefully to text input and text readout when STT and TTS are unavailable (no dead UI)', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    const sttNone = createMockStt(false);
    const ttsNone = createMockTts({ supported: false });

    render(<App sttAdapter={sttNone} ttsAdapter={ttsNone} />);

    // Switch to English
    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    // STT fallback notice visible, no Start Speaking button
    expect(screen.getByText(/Voice microphone is unavailable/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start Speaking' })).not.toBeInTheDocument();

    // User types offer instead
    fireEvent.change(screen.getByLabelText('What Was Understood'), {
      target: { value: '10 quintals paddy at 2300 per quintal' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Read Offer' }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('Paddy')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Calculate Net Payment' }));

    await waitFor(() => {
      expect(screen.getByTestId('net-payment-value')).toHaveTextContent('₹23000.00');
    });

    // TTS fallback notice visible, no dead Play button
    expect(screen.getByText(/No spoken voice installed/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
  });
});
