// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../client/src/App.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('Premium Login, Registration & Guest Mode Integration', () => {
  it('renders Welcome/Login & Registration pages with show/hide password, remember me, forgot password, and multilingual labels', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/auth/status')) {
        return new Response(JSON.stringify({ configured: true }), { status: 200 });
      }
      if (url.includes('/api/auth/forgot-password')) {
        return new Response(
          JSON.stringify({
            error: 'PASSWORD_RESET_NOT_CONFIGURED',
            message: 'Automated OTP/email password reset is not configured on this server yet.',
          }),
          { status: 501 }
        );
      }
      if (url.includes('/api/voice/capabilities')) {
        return new Response(JSON.stringify({ sttAvailable: false, ttsAvailable: false }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(<App initialScreen="login" />);

    // Switch to English on auth page
    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByText('AGROVIA')).toBeInTheDocument();
    expect(screen.getByText("Every Farmer's Voice. Every Fair Price.")).toBeInTheDocument();

    // Show/hide password toggle works
    const pwdInput = screen.getByLabelText('Password') as HTMLInputElement;
    expect(pwdInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(pwdInput.type).toBe('text');

    // Remember me checkbox works
    const rememberBox = screen.getByLabelText('Remember me on this device') as HTMLInputElement;
    expect(rememberBox.checked).toBe(false);
    fireEvent.click(rememberBox);
    expect(rememberBox.checked).toBe(true);

    // Forgot password shows honest notice (never fakes OTP)
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    await waitFor(() => {
      expect(screen.getByText(/not configured on this server yet/i)).toBeInTheDocument();
    });

    // Switch to Registration view and verify all fields exist
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(screen.getByLabelText('Full Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Mobile Number (10 digits)')).toBeInTheDocument();
    expect(screen.getByLabelText('Email Address')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByLabelText('Confirm Password')).toBeInTheDocument();
    expect(screen.getByLabelText('Preferred Language')).toBeInTheDocument();

    // Switch to Telugu and verify localized registration labels
    fireEvent.click(screen.getByRole('button', { name: 'తెలుగు' }));
    expect(screen.getByLabelText('పూర్తి పేరు')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'ఖాతా సృష్టించండి' }).length).toBeGreaterThanOrEqual(2);

    // Continue as Guest enters dashboard (from login view)
    fireEvent.click(screen.getByRole('button', { name: 'లాగిన్' }));
    fireEvent.click(screen.getByRole('button', { name: /అతిథిగా కొనసాగండి/ }));
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument();
  });

  it('registers, logs in, logs out, and preserves existing Guest Mode history', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/auth/status')) {
        return new Response(JSON.stringify({ configured: true }), { status: 200 });
      }
      if (url.includes('/api/auth/register')) {
        return new Response(
          JSON.stringify({
            user: {
              id: 'usr_1',
              fullName: 'Suresh Reddy',
              mobileNumber: '9876543210',
              email: 'suresh@example.com',
              preferredLanguage: 'en',
              createdAt: '2026-11-26T12:00:00Z',
            },
            token: 'tok_test_123',
            expiresAt: '2026-12-26T12:00:00Z',
          }),
          { status: 201 }
        );
      }
      if (url.includes('/api/auth/logout')) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url.includes('/api/voice/capabilities')) {
        return new Response(JSON.stringify({ sttAvailable: false, ttsAvailable: false }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({}), { status: 404 });
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    // 1. Save a Guest Mode calculation first
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    fireEvent.click(screen.getByRole('button', { name: 'Calculator' }));
    fireEvent.change(screen.getByLabelText('Crop'), { target: { value: 'Cotton' } });
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Quantity Unit'), { target: { value: 'quintal' } });
    fireEvent.change(screen.getByLabelText("Trader's Offered Price (₹)"), {
      target: { value: '8000' },
    });
    fireEvent.change(screen.getByLabelText('Price Unit'), { target: { value: 'per_quintal' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm & Calculate Net Payment' }));

    await waitFor(() => {
      expect(screen.getByTestId('net-payment-value')).toHaveTextContent('₹40000.00');
    });

    // 2. Open Login / Register from header
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    fireEvent.click(screen.getByRole('button', { name: 'Login / Register' }));

    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    fireEvent.change(screen.getByLabelText('Full Name'), { target: { value: 'Suresh Reddy' } });
    fireEvent.change(screen.getByLabelText('Mobile Number (10 digits)'), {
      target: { value: '9876543210' },
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'suresh@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'StrongPass123' } });
    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'StrongPass123' },
    });
    fireEvent.change(screen.getByLabelText('Preferred Language'), { target: { value: 'en' } });

    const submitButtons = screen.getAllByRole('button', { name: 'Create Account' });
    fireEvent.click(submitButtons[submitButtons.length - 1]!);

    await waitFor(() => {
      expect(screen.getByText('Suresh Reddy')).toBeInTheDocument();
    });

    // 3. Logout and confirm guest history is preserved
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Login / Register' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'History' }));
    expect(screen.getByText(/Cotton • 5 quintal/)).toBeInTheDocument();
  });

  it('honestly informs user when auth backend is not configured while keeping Guest Mode working', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/api/auth/status')) {
        return new Response(JSON.stringify({ configured: false }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(<App initialScreen="login" />);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    await waitFor(() => {
      expect(screen.getByText(/Account login is not configured on this server/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Continue as Guest' }));
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument();
  });
});
