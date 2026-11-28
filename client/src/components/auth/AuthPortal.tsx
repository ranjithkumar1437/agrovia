import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { SupportedLanguage } from '@mandimitra/shared';
import { I18nMessages } from '../../i18n/index.js';
import { AgroviaLogo } from '../AgroviaLogo.js';
import {
  AuthSession,
  fetchAuthStatus,
  loginWithBackend,
  registerWithBackend,
  requestForgotPasswordInfo,
} from '../../utils/authClient.js';

export type AuthMode = 'login' | 'register';

interface AuthPortalProps {
  initialMode?: AuthMode;
  language: SupportedLanguage;
  messages: I18nMessages;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onAuthenticated: (session: AuthSession) => void;
  onContinueAsGuest: () => void;
  onBack: () => void;
}

const LANG_OPTIONS = [
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'English' },
] as const;

export const AuthPortal: React.FC<AuthPortalProps> = ({
  initialMode = 'login',
  language,
  messages,
  onLanguageChange,
  onAuthenticated,
  onContinueAsGuest,
  onBack,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [authConfigured, setAuthConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Registration state
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(language);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setPreferredLanguage(language);
  }, [language]);

  useEffect(() => {
    let active = true;
    void fetchAuthStatus().then((status) => {
      if (active) {
        setAuthConfigured(status.configured && status.reachable);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setForgotNotice(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setForgotNotice(null);

    if (!identifier.trim()) {
      setError('Please enter your email address or 10-digit mobile number.');
      return;
    }
    if (!loginPassword) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    const result = await loginWithBackend({
      identifier: identifier.trim(),
      password: loginPassword,
      rememberMe,
    });
    setLoading(false);

    if (result.ok === false) {
      const errorResult = result as { ok: false; notConfigured?: boolean; message: string };
      if (errorResult.notConfigured) setAuthConfigured(false);
      setError(errorResult.message);
      return;
    }
    onAuthenticated(result.session);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    const cleanDigits = mobileNumber.replace(/\D/g, '');
    const normalizedDigits =
      cleanDigits.length === 12 && cleanDigits.startsWith('91')
        ? cleanDigits.slice(2)
        : cleanDigits;
    if (!/^\d{10}$/.test(normalizedDigits)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const result = await registerWithBackend({
      fullName: fullName.trim(),
      mobileNumber: normalizedDigits,
      email: email.trim(),
      password: regPassword,
      confirmPassword,
      preferredLanguage,
    });
    setLoading(false);

    if (result.ok === false) {
      const errorResult = result as { ok: false; notConfigured?: boolean; message: string };
      if (errorResult.notConfigured) setAuthConfigured(false);
      setError(errorResult.message);
      return;
    }
    onLanguageChange(result.session.user.preferredLanguage);
    onAuthenticated(result.session);
  };

  const handleForgotPassword = async () => {
    setError(null);
    const notice = await requestForgotPasswordInfo();
    setForgotNotice(notice);
  };

  return (
    <div className="mesh-bg min-h-screen overflow-x-hidden flex flex-col text-ink">
      {/* Top Bar */}
      <div className="mx-auto w-full max-w-6xl px-4 pt-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="btn btn-ghost btn-sm"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          <span>{messages.auth.backToApp}</span>
        </button>

        <div
          role="group"
          aria-label={messages.languageLabel}
          className="flex items-center gap-1 rounded-full border border-forest/15 bg-white/80 p-1 backdrop-blur-md"
        >
          {LANG_OPTIONS.map((opt) => (
            <button
              key={opt.code}
              type="button"
              aria-pressed={language === opt.code}
              onClick={() => onLanguageChange(opt.code)}
              className={`rounded-full px-3 py-1.5 text-xs sm:text-sm font-bold transition ${
                language === opt.code
                  ? 'bg-forest text-white shadow-sm'
                  : 'text-forest/80 hover:bg-brand-500/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Split-Screen Auth Container */}
      <div className="mx-auto w-full max-w-6xl flex-1 px-3 sm:px-4 py-5 sm:py-8 flex items-center">
        <div className="glass-solid w-full grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-3xl shadow-lift animate-rise">
          {/* Left Hero Brand Panel */}
          <aside className="lg:col-span-5 relative bg-gradient-to-br from-forest via-brand-800 to-brand-600 text-white p-6 sm:p-8 flex flex-col justify-between overflow-hidden">
            {/* Decorative agricultural glow */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <div className="absolute -bottom-20 -right-16 h-64 w-64 rounded-full bg-gold/25 blur-3xl animate-float" />
              <div className="absolute -left-16 top-10 h-52 w-52 rounded-full bg-brand-400/30 blur-3xl animate-float [animation-delay:1.8s]" />
            </div>

            <div className="relative z-10 space-y-5">
              <div className="flex items-center gap-3.5">
                <AgroviaLogo size="lg" className="drop-shadow-md" />
                <div>
                  <div className="text-2xl font-extrabold tracking-tight">{messages.appTitle}</div>
                  <p className="text-sm text-brand-100">{messages.tagline}</p>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                {[messages.auth.heroPoint1, messages.auth.heroPoint2, messages.auth.heroPoint3].map(
                  (pt, i) => (
                    <div
                      key={i}
                      className="glass-dark flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm text-brand-100"
                    >
                      <CheckCircle2
                        aria-hidden="true"
                        className="h-5 w-5 text-gold shrink-0 mt-0.5"
                      />
                      <span>{pt}</span>
                    </div>
                  )
                )}
              </div>
            </div>

            <div className="relative z-10 mt-6 pt-4 border-t border-white/20 flex items-start gap-2 text-xs text-brand-100/90">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-gold mt-0.5" />
              <span>{messages.settingsPage.privacyBody}</span>
            </div>
          </aside>

          {/* Right White Form Card */}
          <main className="lg:col-span-7 p-5 sm:p-8 md:p-10 bg-white/95 backdrop-blur-xl transition-all duration-200">
            {/* Mode Tabs */}
            <div
              role="group"
              aria-label={messages.auth.loginButton}
              className="grid grid-cols-2 gap-2 rounded-2xl bg-brand-50 p-1.5 mb-6 border border-brand-100"
            >
              <button
                type="button"
                aria-pressed={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`rounded-xl py-2.5 px-3 text-sm sm:text-base font-bold transition ${
                  mode === 'login'
                    ? 'bg-white text-forest shadow-soft'
                    : 'text-brand-700 hover:text-forest'
                }`}
              >
                {messages.auth.loginButton}
              </button>
              <button
                type="button"
                aria-pressed={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`rounded-xl py-2.5 px-3 text-sm sm:text-base font-bold transition ${
                  mode === 'register'
                    ? 'bg-white text-forest shadow-soft'
                    : 'text-brand-700 hover:text-forest'
                }`}
              >
                {messages.auth.createAccountButton}
              </button>
            </div>

            {authConfigured === false && (
              <div
                role="status"
                className="sr-status sr-status-warning mb-5"
              >
                <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{messages.auth.notConfiguredBanner}</span>
              </div>
            )}

            {error && (
              <div role="alert" className="sr-status sr-status-error mb-4">
                <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {forgotNotice && (
              <div role="status" className="sr-status sr-status-info mb-4">
                {forgotNotice}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
                <div>
                  <h2 className="text-title text-forest">
                    {messages.auth.welcomeTitle}
                  </h2>
                  <p className="text-sm text-ink-soft mt-1">{messages.auth.welcomeSubtitle}</p>
                </div>

                <div>
                  <label htmlFor="auth-identifier" className="field-label">
                    {messages.auth.identifierLabel}
                  </label>
                  <input
                    id="auth-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={messages.auth.identifierPlaceholder}
                    className="field-input"
                  />
                </div>

                <div>
                  <label htmlFor="auth-login-password" className="field-label">
                    {messages.auth.passwordLabel}
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="auth-login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="field-input pr-12"
                    />
                    <button
                      type="button"
                      aria-label={
                        showLoginPassword ? messages.auth.hidePassword : messages.auth.showPassword
                      }
                      onClick={() => setShowLoginPassword((s) => !s)}
                      className="absolute right-1.5 inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:text-brand-700 hover:bg-brand-50"
                    >
                      {showLoginPassword ? (
                        <EyeOff aria-hidden="true" className="h-5 w-5" />
                      ) : (
                        <Eye aria-hidden="true" className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink cursor-pointer min-h-[48px]">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-5 w-5 rounded border-brand-300 text-brand-600 focus:ring-brand-500"
                    />
                    <span>{messages.auth.rememberMe}</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    className="text-sm font-semibold text-brand-700 underline hover:text-forest px-1"
                  >
                    {messages.auth.forgotPassword}
                  </button>
                </div>

                <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
                  {loading ? (
                    <>
                      <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
                      <span>{messages.auth.loggingIn}</span>
                    </>
                  ) : (
                    <>
                      <LogIn aria-hidden="true" className="h-5 w-5" />
                      <span>{messages.auth.loginButton}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onContinueAsGuest}
                  className="btn btn-secondary btn-lg w-full"
                >
                  {messages.auth.continueGuestButton}
                </button>

                <p className="text-center text-sm text-ink-soft pt-1">
                  {messages.auth.noAccountPrompt}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-bold text-brand-700 underline hover:text-forest"
                  >
                    {messages.auth.goToRegister}
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-3.5">
                <div>
                  <h2 className="text-title text-forest">
                    {messages.auth.registerTitle}
                  </h2>
                  <p className="text-sm text-ink-soft mt-1">{messages.auth.registerSubtitle}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-fullname" className="field-label">
                      {messages.auth.fullNameLabel}
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={messages.auth.fullNamePlaceholder}
                      className="field-input"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-mobile" className="field-label">
                      {messages.auth.mobileLabel}
                    </label>
                    <input
                      id="reg-mobile"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder={messages.auth.mobilePlaceholder}
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-email" className="field-label">
                      {messages.auth.emailLabel}
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={messages.auth.emailPlaceholder}
                      className="field-input"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-language" className="field-label">
                      {messages.auth.preferredLanguageLabel}
                    </label>
                    <select
                      id="reg-language"
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
                      className="field-input"
                    >
                      <option value="te">తెలుగు (Telugu)</option>
                      <option value="hi">हिन्दी (Hindi)</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-password" className="field-label">
                      {messages.auth.passwordLabel}
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="reg-password"
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="field-input pr-12"
                      />
                      <button
                        type="button"
                        aria-label={
                          showRegPassword ? messages.auth.hidePassword : messages.auth.showPassword
                        }
                        onClick={() => setShowRegPassword((s) => !s)}
                        className="absolute right-1.5 inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:text-brand-700 hover:bg-brand-50"
                      >
                        {showRegPassword ? (
                          <EyeOff aria-hidden="true" className="h-5 w-5" />
                        ) : (
                          <Eye aria-hidden="true" className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-confirm-password" className="field-label">
                      {messages.auth.confirmPasswordLabel}
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="reg-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="field-input pr-12"
                      />
                      <button
                        type="button"
                        aria-label={
                          showConfirmPassword
                            ? messages.auth.hidePassword
                            : messages.auth.showPassword
                        }
                        onClick={() => setShowConfirmPassword((s) => !s)}
                        className="absolute right-1.5 inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:text-brand-700 hover:bg-brand-50"
                      >
                        {showConfirmPassword ? (
                          <EyeOff aria-hidden="true" className="h-5 w-5" />
                        ) : (
                          <Eye aria-hidden="true" className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
                  {loading ? (
                    <>
                      <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
                      <span>{messages.auth.creatingAccount}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus aria-hidden="true" className="h-5 w-5" />
                      <span>{messages.auth.createAccountButton}</span>
                    </>
                  )}
                </button>

                <p className="text-center text-sm text-ink-soft pt-1">
                  {messages.auth.haveAccountPrompt}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-bold text-brand-700 underline hover:text-forest"
                  >
                    {messages.auth.goToLogin}
                  </button>
                </p>
              </form>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
