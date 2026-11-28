import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  HelpCircle,
  History as HistoryIcon,
  Home as HomeIcon,
  LineChart,
  LogIn,
  LogOut,
  MapPin,
  Mic,
  MicOff,
  Radar,
  Send,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import {
  CalculatorError,
  ParseFarmerRequestOutput,
  SupportedLanguage,
} from '@mandimitra/shared';
import { AuthMode, AuthPortal } from './components/auth/AuthPortal.js';
import { LandingPage } from './components/landing/LandingPage.js';
import { LandingTabTarget } from './components/landing/LandingFooter.js';
import { ConfirmationCard, ConfirmationFormState } from './components/ConfirmationCard.js';
import { HistoryView } from './components/HistoryView.js';
import { AgroviaLogo } from './components/AgroviaLogo.js';
import { MandiPricesView } from './components/MandiPricesView.js';
import { MspInfoView } from './components/MspInfoView.js';
import { ResultsCard } from './components/ResultsCard.js';
import { SettingsView } from './components/SettingsView.js';
import { getMessages } from './i18n/index.js';
import { HistoryItem, TabId, UserSettings } from './types/navigation.js';
import {
  AuthSession,
  clearSavedAuthSession,
  loadSavedAuthSession,
  logoutFromBackend,
  syncTransactionToAccount,
  verifySessionWithBackend,
} from './utils/authClient.js';
import {
  ClientEvaluationResult,
  evaluateOfferWithFallback,
  parseUtteranceWithFallback,
} from './utils/evaluateOffer.js';
import {
  DEFAULT_SETTINGS,
  deleteAllUserData,
  loadHistory,
  loadHistoryAsync,
  loadUserSettings,
  loadUserSettingsAsync,
  saveHistory,
  saveUserSettings,
} from './utils/storage.js';
import {
  DEMO_SCENARIO_FORM,
  DEMO_TRANSCRIPT_BY_LANG,
  evaluateDemoTransaction,
} from './data/demoScenario.js';
import { detectVoiceCapabilities } from './voice/voiceManager.js';
import { CloudVoiceStatus, SttAdapter, TtsAdapter } from './voice/voiceTypes.js';
import { WebSpeechSttAdapter, WebSpeechTtsAdapter } from './voice/webSpeechAdapters.js';

export interface AppProps {
  sttAdapter?: SttAdapter;
  ttsAdapter?: TtsAdapter;
  initialScreen?: 'dashboard' | 'login' | 'register';
}

type AppScreen = 'landing' | 'app';

/**
 * Public landing page is the front door for real visitors; tests and
 * explicit `#app` deep links land straight on the dashboard so existing
 * behaviour and the UI test suites stay exactly as they are.
 */
function resolveInitialScreen(): AppScreen {
  if (import.meta.env.MODE === 'test') return 'app';
  if (typeof window === 'undefined') return 'app';
  const hash = window.location.hash.toLowerCase();
  if (
    hash === '#app' ||
    hash === '#/app' ||
    hash === '#login' ||
    hash === '#/login' ||
    hash === '#register' ||
    hash === '#/register'
  ) {
    return 'app';
  }
  return 'landing';
}

function resolveInitialAuthScreen(
  propScreen?: 'dashboard' | 'login' | 'register'
): AuthMode | null {
  if (propScreen === 'login' || propScreen === 'register') return propScreen;
  if (typeof window !== 'undefined') {
    const hash = window.location.hash.toLowerCase();
    if (hash === '#login' || hash === '#/login') return 'login';
    if (hash === '#register' || hash === '#/register') return 'register';
  }
  return null;
}

function createEmptyForm(settings: UserSettings): ConfirmationFormState {
  return {
    crop: '',
    quantity: '',
    quantityUnit: '',
    kgPerLocalUnit: '',
    offerPrice: '',
    priceUnit: '',
    state: settings.defaultState,
    district: settings.defaultDistrict,
    deductions: [],
  };
}

function parsedToFormState(
  parsed: ParseFarmerRequestOutput,
  settings: UserSettings
): ConfirmationFormState {
  return {
    crop: parsed.fields.crop.value ?? '',
    quantity: parsed.fields.quantity.value !== null ? String(parsed.fields.quantity.value) : '',
    quantityUnit: parsed.fields.quantityUnit.value ?? '',
    kgPerLocalUnit:
      parsed.fields.kgPerLocalUnit.value !== null ? String(parsed.fields.kgPerLocalUnit.value) : '',
    offerPrice: parsed.fields.offerPrice.value !== null ? String(parsed.fields.offerPrice.value) : '',
    priceUnit: parsed.fields.priceUnit.value ?? '',
    state: parsed.fields.state.value ?? settings.defaultState,
    district: parsed.fields.district.value ?? settings.defaultDistrict,
    deductions: parsed.fields.deductionsMentioned.value.map((d, i) => ({
      id: `parsed-ded-${i}`,
      label: d.label,
      type: d.type,
      rate: String(d.rate),
      isSample: false,
    })),
  };
}

export const App: React.FC<AppProps> = ({ sttAdapter, ttsAdapter, initialScreen }) => {
  const sttRef = useRef<SttAdapter>(sttAdapter ?? new WebSpeechSttAdapter());
  const ttsRef = useRef<TtsAdapter>(ttsAdapter ?? new WebSpeechTtsAdapter());
  const confirmSectionRef = useRef<HTMLDivElement | null>(null);

  const [authScreen, setAuthScreen] = useState<AuthMode | null>(() =>
    resolveInitialAuthScreen(initialScreen)
  );
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    loadSavedAuthSession()
  );

  const [settings, setSettings] = useState<UserSettings>(() => loadUserSettings());
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [screen, setScreen] = useState<AppScreen>(() => resolveInitialScreen());
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [voicesVersion, setVoicesVersion] = useState(0);
  const [cloudVoiceStatus, setCloudVoiceStatus] = useState<CloudVoiceStatus | undefined>(undefined);

  const [isListening, setIsListening] = useState(false);
  const [sttError, setSttError] = useState<string | null>(null);
  const [transcriptInput, setTranscriptInput] = useState('');
  const [parsedResult, setParsedResult] = useState<ParseFarmerRequestOutput | null>(null);

  const [form, setForm] = useState<ConfirmationFormState>(() => createEmptyForm(settings));
  const [hasConfirmedCard, setHasConfirmedCard] = useState(false);
  const [isDirtySinceCalc, setIsDirtySinceCalc] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<ClientEvaluationResult | null>(null);

  const [isSpeakingTts, setIsSpeakingTts] = useState(false);
  const [ttsRate, setTtsRate] = useState<number>(settings.defaultTtsRate);

  const language = settings.language;
  const messages = useMemo(() => getMessages(language), [language]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.dataset.textSize = settings.textSize || 'normal';
  }, [settings.theme, settings.textSize]);

  useEffect(() => {
    let mounted = true;
    void loadUserSettingsAsync().then((loaded) => {
      if (mounted) {
        setSettings(loaded);
        setTtsRate(loaded.defaultTtsRate);
      }
    });
    void loadHistoryAsync().then((loaded) => {
      if (mounted && loaded.length > 0) {
        setHistory(loaded);
      }
    });

    const savedSession = loadSavedAuthSession();
    if (savedSession && (typeof navigator === 'undefined' || navigator.onLine)) {
      void verifySessionWithBackend(savedSession.token).then((verifiedUser) => {
        if (!mounted) return;
        if (!verifiedUser) {
          clearSavedAuthSession();
          setAuthSession(null);
        }
      });
    }

    if (typeof navigator === 'undefined' || navigator.onLine) {
      fetch('/api/voice/capabilities')
        .then((res) => (res.ok ? (res.json() as Promise<CloudVoiceStatus>) : null))
        .then((caps) => {
          if (mounted && caps) setCloudVoiceStatus(caps);
        })
        .catch(() => {
          // Ignore when backend isn't reachable
        });
    }

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    const onVoicesChanged = () => setVoicesVersion((v) => v + 1);
    if (synth && typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', onVoicesChanged);
    }

    return () => {
      mounted = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if (synth && typeof synth.removeEventListener === 'function') {
        synth.removeEventListener('voiceschanged', onVoicesChanged);
      }
      sttRef.current.stop();
      ttsRef.current.stop();
    };
  }, []);

  const voiceCaps = useMemo(
    () => detectVoiceCapabilities(language, sttRef.current, ttsRef.current, cloudVoiceStatus),
    [language, voicesVersion, cloudVoiceStatus]
  );

  const updateSettings = (next: UserSettings) => {
    setSettings(next);
    setTtsRate(next.defaultTtsRate);
    saveUserSettings(next);
  };

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    sttRef.current.stop();
    ttsRef.current.stop();
    setIsListening(false);
    setIsSpeakingTts(false);
    updateSettings({ ...settings, language: nextLang });
  };

  const runParse = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setValidationError(null);
    const parsed = await parseUtteranceWithFallback(trimmed, language);
    setParsedResult(parsed);
    setForm(parsedToFormState(parsed, settings));
    setHasConfirmedCard(true);
    setEvaluation(null);
    setIsDirtySinceCalc(false);
    if (activeTab === 'home') {
      setActiveTab('voice');
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      sttRef.current.stop();
      setIsListening(false);
      return;
    }

    setSttError(null);
    setIsListening(true);
    sttRef.current.start(language, {
      onInterim: (interim) => {
        setTranscriptInput(interim);
      },
      onFinal: (finalText) => {
        setTranscriptInput(finalText);
        void runParse(finalText);
      },
      onError: (_code, msg) => {
        setSttError(msg);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  };

  const handleFormChange = (next: ConfirmationFormState) => {
    setForm(next);
    setValidationError(null);
    if (evaluation) {
      setIsDirtySinceCalc(true);
    }
  };

  const handleConfirmAndCalculate = async () => {
    setValidationError(null);

    if (!form.crop.trim()) {
      setValidationError('Please enter or select the crop name.');
      return;
    }
    if (!form.quantity || Number(form.quantity) <= 0) {
      setValidationError('Quantity must be greater than zero.');
      return;
    }
    if (!form.quantityUnit) {
      setValidationError('Please confirm the quantity unit.');
      return;
    }
    const usesLocalUnit =
      form.quantityUnit === 'bag' ||
      form.quantityUnit === 'khandi' ||
      form.priceUnit === 'per_bag' ||
      form.priceUnit === 'per_khandi' ||
      form.deductions.some((d) => d.type === 'per_bag');

    if (usesLocalUnit && (!form.kgPerLocalUnit || Number(form.kgPerLocalUnit) <= 0)) {
      setValidationError(
        'Please enter exact kg per bag/khandi (we never guess local unit weight).'
      );
      return;
    }
    if (!form.offerPrice || Number(form.offerPrice) <= 0) {
      setValidationError('Offered price must be greater than zero.');
      return;
    }
    if (!form.priceUnit) {
      setValidationError(
        'Please select the price unit (per quintal, per kg, per bag, etc.) before calculating.'
      );
      return;
    }

    try {
      const txInput = {
        crop: form.crop.trim(),
        quantity: form.quantity,
        quantityUnit: form.quantityUnit,
        kgPerLocalUnit: form.kgPerLocalUnit ? form.kgPerLocalUnit : undefined,
        offerPrice: form.offerPrice,
        priceUnit: form.priceUnit,
        deductions: form.deductions.map((d) => ({
          id: d.id,
          label: d.label.trim() || 'Deduction',
          type: d.type,
          rate: d.rate || '0',
          isSample: d.isSample,
        })),
      };

      const result = isDemoMode
        ? evaluateDemoTransaction(txInput, language)
        : await evaluateOfferWithFallback({
            language,
            state: form.state,
            district: form.district,
            transaction: txInput,
          });
      setEvaluation(result);
      setIsDirtySinceCalc(false);

      if (!isDemoMode) {
        const newEntry: HistoryItem = {
          id: `hist-${Date.now()}`,
          createdAt: new Date().toISOString(),
          language,
          form: { ...form },
          evaluation: result,
        };
        const updatedHistory = [newEntry, ...history].slice(0, 50);
        setHistory(updatedHistory);
        saveHistory(updatedHistory);

        if (authSession) {
          void syncTransactionToAccount(authSession.token, {
            crop: result.calculation.crop,
            quantity: result.calculation.inputQuantity,
            unit: result.calculation.inputUnit,
            netPaymentFormatted: result.calculation.netPaymentFormatted,
            grossAmountFormatted: result.calculation.grossAmountFormatted,
          });
        }
      }
    } catch (err) {
      if (err instanceof CalculatorError) {
        setValidationError(err.message);
      } else {
        setValidationError('Could not calculate. Please check all numbers and units.');
      }
    }
  };

  const handleLogout = async () => {
    const token = authSession?.token;
    setAuthSession(null);
    await logoutFromBackend(token);
  };

  /** Leave the marketing surface and enter the application. */
  const startAppFromLanding = (tab?: LandingTabTarget) => {
    setScreen('app');
    setAuthScreen('register');
    if (tab === 'calculator') {
      setHasConfirmedCard(true);
    }
    if (tab) {
      setActiveTab(tab);
    }
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
    }
  };

  const loginFromLanding = () => {
    setScreen('app');
    setAuthScreen('login');
  };

  if (authScreen) {
    return (
      <AuthPortal
        initialMode={authScreen}
        language={language}
        messages={messages}
        onLanguageChange={handleLanguageChange}
        onAuthenticated={(session) => {
          setAuthSession(session);
          setAuthScreen(null);
          setScreen('app');
          setActiveTab('home');
          if (typeof window !== 'undefined' && window.location.hash) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
        onContinueAsGuest={() => {
          setAuthScreen(null);
          setScreen('app');
          if (typeof window !== 'undefined' && window.location.hash) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
        onBack={() => {
          setAuthScreen(null);
          setScreen('landing');
          if (typeof window !== 'undefined' && window.location.hash) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
      />
    );
  }

  if (screen === 'landing') {
    return (
      <LandingPage
        language={language}
        onLanguageChange={handleLanguageChange}
        onStartApp={startAppFromLanding}
        onLogin={loginFromLanding}
      />
    );
  }

  const handleStartDemoMode = () => {
    setIsDemoMode(true);
    setTranscriptInput(DEMO_TRANSCRIPT_BY_LANG[language]);
    setParsedResult(null);
    setForm(DEMO_SCENARIO_FORM);
    setHasConfirmedCard(true);
    setEvaluation(null);
    setIsDirtySinceCalc(false);
    setValidationError(null);
    setActiveTab('voice');
  };

  const handleExitDemoMode = () => {
    setIsDemoMode(false);
    setTranscriptInput('');
    setParsedResult(null);
    setForm(createEmptyForm(settings));
    setEvaluation(null);
    setHasConfirmedCard(false);
    setIsDirtySinceCalc(false);
    setValidationError(null);
  };

  const handlePlayVoice = () => {
    if (!evaluation) return;
    ttsRef.current.speak(
      `${evaluation.explanation.plainLanguageSummary} ${evaluation.explanation.disclaimer}`,
      language,
      ttsRate,
      {
        onStart: () => setIsSpeakingTts(true),
        onEnd: () => setIsSpeakingTts(false),
        onError: () => setIsSpeakingTts(false),
      }
    );
  };

  const handleStopVoice = () => {
    ttsRef.current.stop();
    setIsSpeakingTts(false);
  };

  const handleOpenCalculatorTab = () => {
    setHasConfirmedCard(true);
    setActiveTab('calculator');
  };

  const handleReopenHistory = (item: HistoryItem) => {
    setIsDemoMode(false);
    setForm(item.form);
    setEvaluation(item.evaluation);
    setHasConfirmedCard(true);
    setIsDirtySinceCalc(false);
    setActiveTab('calculator');
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  const handleDeleteAllData = async () => {
    await deleteAllUserData();
    setIsDemoMode(false);
    setHistory([]);
    setSettings(DEFAULT_SETTINGS);
    setTtsRate(DEFAULT_SETTINGS.defaultTtsRate);
    setForm(createEmptyForm(DEFAULT_SETTINGS));
    setEvaluation(null);
    setParsedResult(null);
    setHasConfirmedCard(false);
  };

  const clarifyingText = parsedResult?.clarifyingQuestion
    ? language === 'te'
      ? parsedResult.clarifyingQuestion.questionTe
      : language === 'hi'
        ? parsedResult.clarifyingQuestion.questionHi
        : parsedResult.clarifyingQuestion.questionEn
    : null;

  const lastHistoryItem = history[0] ?? null;
  const prevHistoryItem = history[1] ?? null;
  const lastNetNum = lastHistoryItem
    ? Number(String(lastHistoryItem.evaluation.calculation.netPayment).replace(/,/g, ''))
    : null;
  const prevNetNum = prevHistoryItem
    ? Number(String(prevHistoryItem.evaluation.calculation.netPayment).replace(/,/g, ''))
    : null;
  const netTrend =
    lastNetNum !== null && prevNetNum !== null && prevNetNum !== 0
      ? Math.round(((lastNetNum - prevNetNum) / prevNetNum) * 100)
      : null;
  const totalEvaluatedValue = history.reduce((sum, item) => {
    const v = Number(String(item.evaluation.calculation.netPayment ?? 0).replace(/,/g, ''));
    return sum + (Number.isFinite(v) ? v : 0);
  }, 0);
  const offersBelowMsp = history.filter((item) => {
    const diff = item.evaluation.analysis?.mspComparison?.differenceNetPerQuintal;
    return typeof diff === 'number' && diff < 0;
  }).length;
  const marketGaps = history
    .map((item) => item.evaluation.analysis?.mandiComparison?.differenceNetPerQuintal)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const avgMarketGap = marketGaps.length
    ? marketGaps.reduce((a, b) => a + b, 0) / marketGaps.length
    : null;

  const dashboardStats = {
    savedCalculations: history.length,
    lastNet: lastHistoryItem?.evaluation.calculation.netPaymentFormatted ?? null,
    lastCrop: lastHistoryItem?.evaluation.calculation.crop ?? null,
    lastQty: lastHistoryItem
      ? `${lastHistoryItem.evaluation.calculation.inputQuantity} ${lastHistoryItem.evaluation.calculation.inputUnit}`
      : null,
    location:
      settings.defaultDistrict || settings.defaultState
        ? [settings.defaultDistrict, settings.defaultState].filter(Boolean).join(', ')
        : null,
    lastUpdated: lastHistoryItem ? new Date(lastHistoryItem.createdAt).toLocaleString() : null,
    netTrend,
    totalEvaluatedValue,
    offersBelowMsp,
    avgMarketGap,
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: messages.nav.home, icon: <HomeIcon className="h-4 w-4 shrink-0" /> },
    { id: 'voice', label: messages.nav.voice, icon: <Mic className="h-4 w-4 shrink-0" /> },
    {
      id: 'calculator',
      label: messages.nav.calculator,
      icon: <Calculator className="h-4 w-4 shrink-0" />,
    },
    { id: 'mandi', label: messages.nav.mandi, icon: <Store className="h-4 w-4 shrink-0" /> },
    { id: 'msp', label: messages.nav.msp, icon: <BookOpen className="h-4 w-4 shrink-0" /> },
    {
      id: 'history',
      label: messages.nav.history,
      icon: <HistoryIcon className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'settings',
      label: messages.nav.settings,
      icon: <SettingsIcon className="h-4 w-4 shrink-0" />,
    },
  ];

  const renderVoiceAndInputBox = () => (
    <section className="glass-tint rounded-2xl p-4 sm:p-6 space-y-4">
      {voiceCaps.sttSupported ? (
        <div className="flex flex-col items-center text-center gap-3">
          <button
            type="button"
            onClick={handleToggleMic}
            className={`btn btn-lg w-full sm:w-auto min-w-[220px] ${
              isListening ? 'btn-danger animate-listen' : 'btn-primary'
            }`}
          >
            {isListening ? (
              <>
                <MicOff aria-hidden="true" className="h-6 w-6" />
                <span>{messages.stopListening}</span>
              </>
            ) : (
              <>
                <Mic aria-hidden="true" className="h-6 w-6" />
                <span>{messages.startSpeaking}</span>
              </>
            )}
          </button>
          {isListening && (
            <p role="status" className="text-sm font-semibold text-brand-700">
              {messages.listeningStatus}
            </p>
          )}
        </div>
      ) : (
        <div role="status" className="sr-status sr-status-warning">
          <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{messages.sttUnavailableBanner}</span>
        </div>
      )}

      {sttError && (
        <div role="alert" className="sr-status sr-status-warning">
          {sttError}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runParse(transcriptInput);
        }}
        className="flex flex-col sm:flex-row gap-2"
      >
        <input
          aria-label={messages.liveTranscriptLabel}
          value={transcriptInput}
          onChange={(e) => setTranscriptInput(e.target.value)}
          placeholder={messages.typePlaceholder}
          className="field-input flex-1 min-w-0"
        />
        <button type="submit" className="btn btn-primary shrink-0">
          <Send aria-hidden="true" className="h-4 w-4" />
          <span>{messages.analyzeButton}</span>
        </button>
      </form>

      <div>
        <p className="text-xs font-semibold text-ink-soft mb-1.5">
          {messages.samplePromptsTitle}:
        </p>
        <div className="flex flex-wrap gap-2">
          {[messages.samplePrompt1, messages.samplePrompt2, messages.samplePrompt3].map(
            (sample, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setTranscriptInput(sample);
                  void runParse(sample);
                }}
                className="btn btn-secondary btn-sm text-left whitespace-normal"
              >
                {sample}
              </button>
            )
          )}
        </div>
      </div>
    </section>
  );

  return (
    <div className="command-bg min-h-screen text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] rounded-xl bg-brand-800 px-4 py-2.5 text-sm font-bold text-white shadow-lift"
      >
        {messages.skipToMain}
      </a>

      {!isOnline && (
        <div role="status" className="bg-warning-bg border-b border-warning/40 px-4 py-2 text-center text-sm font-semibold text-warning-ink flex items-center justify-center gap-2">
          <WifiOff aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{messages.offlineBanner}</span>
        </div>
      )}

      {isDemoMode && (
        <div role="status" className="bg-brand-100 border-b border-brand-200 px-4 py-2 text-sm font-bold text-brand-800 flex flex-wrap items-center justify-center gap-3">
          <span className="badge badge-sample">Sample Data</span>
          <span>{messages.demoBanner}</span>
          <button type="button" onClick={handleExitDemoMode} className="rounded-lg border border-brand-300 bg-white px-3 py-1 text-xs font-bold text-brand-800 hover:bg-brand-50">
            {messages.exitDemoButton}
          </button>
        </div>
      )}

      <div className="grid min-h-screen xl:grid-cols-[280px_minmax(0,1fr)_340px] md:grid-cols-[88px_minmax(0,1fr)] grid-cols-1">
        {/* Left Sidebar / Mobile Bottom Nav - single Primary navigation for test + a11y */}
        <aside className="md:sticky md:top-0 md:h-screen md:border-r md:border-border bg-white/90 dark:bg-slate-900/90 backdrop-blur z-40 order-last md:order-none">
          <div className="md:flex md:h-full md:flex-col md:p-3 lg:p-4 md:gap-4">
            <div className="hidden md:flex items-center gap-3 px-2 py-1">
              <AgroviaLogo size="sm" />
              <div className="min-w-0 hidden lg:block">
                <p className="text-base font-extrabold text-brand-800 dark:text-brand-100 truncate">{messages.appTitle}</p>
                <p className="text-[11px] text-ink-faint truncate">{messages.tagline}</p>
              </div>
            </div>

            <nav aria-label="Primary navigation" className="fixed bottom-0 inset-x-0 z-50 border-t border-border bg-white/95 dark:bg-slate-900/95 backdrop-blur px-2 py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:static md:z-auto md:border-0 md:bg-transparent md:p-0 md:pb-0 md:backdrop-blur-none md:flex-1 md:overflow-y-auto">
              <div className="grid grid-cols-7 gap-1 md:flex md:flex-col md:gap-1.5">
                {navItems.map((item) => {
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => {
                        if (item.id === 'calculator') handleOpenCalculatorTab();
                        else setActiveTab(item.id);
                      }}
                      className={`flex flex-col md:flex-row items-center md:items-center justify-center md:justify-start gap-0.5 md:gap-3 rounded-xl min-h-[52px] md:min-h-[48px] px-1 md:px-3 md:py-3 text-[10px] md:text-sm font-bold transition ${
                        active
                          ? 'text-brand-800 bg-brand-50 md:bg-brand-800 md:text-white md:shadow-soft'
                          : 'text-ink-faint md:text-ink-soft md:hover:bg-brand-50 md:hover:text-brand-800 dark:md:hover:bg-slate-800'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate max-w-full md:max-w-none md:sr-only lg:not-sr-only">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>

            <div className="hidden md:block space-y-3 px-1">
              <div className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${isOnline ? 'bg-success-bg text-success-ink' : 'bg-warning-bg text-warning-ink'}`}>
                <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${isOnline ? 'bg-success' : 'bg-warning'}`} />
                <span className="hidden lg:inline">{isOnline ? 'Online' : 'Offline'}</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Workspace */}
        <div className="min-w-0 flex flex-col">
          <header className="sticky top-0 z-30 border-b border-border/70 bg-canvas/85 dark:bg-slate-950/80 backdrop-blur px-4 sm:px-6 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="md:hidden"><AgroviaLogo size="sm" /></div>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-200">AGROVIA Workspace</p>
                  <h1 className="text-lg sm:text-xl font-extrabold text-ink truncate">{messages.appTitle}</h1>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div role="group" aria-label={messages.languageLabel} className="flex items-center gap-1 rounded-full border border-border bg-white dark:bg-slate-900 p-1">
                  {([{ code: 'te', label: 'తెలుగు' }, { code: 'hi', label: 'हिन्दी' }, { code: 'en', label: 'English' }] as const).map((opt) => (
                    <button key={opt.code} type="button" aria-pressed={language === opt.code} onClick={() => handleLanguageChange(opt.code)}
                      className={`rounded-full px-2.5 py-1.5 text-xs sm:text-sm font-bold transition ${language === opt.code ? 'bg-brand-800 text-white' : 'text-ink-soft hover:bg-brand-50 dark:hover:bg-slate-800'}`}>{opt.label}</button>
                  ))}
                </div>
                {authSession ? (
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-brand-50 border border-brand-200 px-3 py-1.5 text-xs font-bold text-brand-800"><UserCheck aria-hidden="true" className="h-3.5 w-3.5" />{authSession.user.fullName}</span>
                    <button type="button" onClick={() => void handleLogout()} className="btn btn-secondary btn-sm"><LogOut aria-hidden="true" className="h-4 w-4" /><span className="hidden sm:inline">{messages.auth.logoutButton}</span></button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline rounded-full bg-brand-50 border border-brand-200 px-3 py-1.5 text-xs font-semibold text-brand-800">{messages.guestBadge}</span>
                    <button type="button" onClick={() => setAuthScreen('login')} className="btn btn-primary btn-sm"><LogIn aria-hidden="true" className="h-4 w-4" /><span>{messages.auth.signInHeaderButton}</span></button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main id="main-content" className="flex-1 px-4 sm:px-6 py-5 pb-28 md:pb-8 space-y-6">
        {activeTab === 'home' && (
          <div className="space-y-6">
            {/* Hero / Command Center */}
            <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-forest via-brand-800 to-brand-950 p-6 sm:p-8 text-white shadow-lift">
              <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                <div className="absolute -top-24 -right-16 h-72 w-72 rounded-full bg-brand-400/20 blur-3xl" />
                <div className="absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-gold/15 blur-3xl" />
                <div className="absolute inset-0 data-grid-fade opacity-40" />
              </div>

              <div className="relative grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-end">
                <div>
                  <p className="section-kicker text-brand-200">
                    <Radar aria-hidden="true" className="h-3.5 w-3.5" />
                    AGROVIA Intelligence Dashboard
                  </p>
                  <h2 className="mt-3 text-display max-w-4xl text-white">
                    {messages.homeHeroTitle}
                  </h2>
                  <p className="mt-3 max-w-3xl text-base sm:text-lg text-brand-100/90 leading-relaxed">
                    {messages.homeHeroSubtitle}
                  </p>

                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${
                        isOnline
                          ? 'border-emerald-300/30 bg-emerald-400/10 text-emerald-100'
                          : 'border-amber-300/30 bg-amber-400/10 text-amber-100'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-300' : 'bg-amber-300'}`}
                      />
                      {isOnline ? 'Live Market Mode' : 'Offline Mode'}
                    </span>
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-brand-100">
                      <Database aria-hidden="true" className="h-3.5 w-3.5" />
                      {history.length} saved on device
                    </span>
                    {authSession ? (
                      <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 text-xs font-bold text-gold-soft">
                        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                        Account synced
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-brand-100">
                        <UserCheck aria-hidden="true" className="h-3.5 w-3.5" />
                        Guest workspace
                      </span>
                    )}
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleOpenCalculatorTab}
                      className="btn btn-gold"
                    >
                      <Calculator aria-hidden="true" className="h-4 w-4" />
                      <span>{messages.openCalculatorButton}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleStartDemoMode}
                      className="btn border-white/25 bg-white/10 text-white hover:bg-white/15"
                    >
                      <Sparkles aria-hidden="true" className="h-4 w-4" />
                      <span>{messages.tryDemoButton}</span>
                    </button>
                  </div>
                </div>

                <div className="surface-panel-dark rounded-2xl p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand-200/80">
                    Workspace Snapshot
                  </p>
                  <div className="mt-4 space-y-4">
                    <div>
                      <p className="text-sm text-brand-100/70">Last net payment</p>
                      <p className="text-3xl font-extrabold text-white tabular-nums break-words">
                        {dashboardStats.lastNet ? `₹${dashboardStats.lastNet}` : '—'}
                      </p>
                      <p className="text-xs text-brand-100/70 break-words">
                        {dashboardStats.lastCrop
                          ? `${dashboardStats.lastCrop} • ${dashboardStats.lastQty}`
                          : 'No calculation yet'}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <p className="text-[11px] uppercase tracking-wide text-brand-100/60">Location</p>
                        <p className="mt-1 text-sm font-bold text-white break-words">
                          {dashboardStats.location ?? 'Not set'}
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <p className="text-[11px] uppercase tracking-wide text-brand-100/60">Trend</p>
                        <p className="mt-1 text-sm font-bold text-white">
                          {dashboardStats.netTrend === null
                            ? '—'
                            : `${dashboardStats.netTrend > 0 ? '+' : ''}${dashboardStats.netTrend}%`}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-brand-100/60">
                      {dashboardStats.lastUpdated
                        ? `Last activity: ${dashboardStats.lastUpdated}`
                        : 'Run a calculation to generate insights'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* KPI Metrics */}
            <section aria-label="Dashboard metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <article className="kpi-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">Total evaluated value</p>
                    <p className="mt-2 text-3xl font-extrabold text-forest tabular-nums">₹{dashboardStats.totalEvaluatedValue.toLocaleString('en-IN')}</p>
                    <p className="mt-1 text-xs text-ink-soft">From your saved history only</p>
                  </div>
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><TrendingUp aria-hidden="true" className="h-5 w-5" /></span>
                </div>
              </article>

              <article className="kpi-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">Offers checked</p>
                    <p className="mt-2 text-3xl font-extrabold text-forest tabular-nums">{dashboardStats.savedCalculations}</p>
                    <p className="mt-1 text-xs text-ink-soft">Confirmed calculations</p>
                  </div>
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><HistoryIcon aria-hidden="true" className="h-5 w-5" /></span>
                </div>
              </article>

              <article className="kpi-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">Offers below MSP</p>
                    <p className="mt-2 text-3xl font-extrabold text-forest tabular-nums">{dashboardStats.offersBelowMsp}</p>
                    <p className="mt-1 text-xs text-ink-soft flex items-center gap-1">
                      {dashboardStats.offersBelowMsp > 0 ? <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 text-error" /> : <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-success" />}
                      <span>{dashboardStats.offersBelowMsp > 0 ? 'Needs attention' : 'None in saved history'}</span>
                    </p>
                  </div>
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-warning-bg text-warning-ink"><ShieldCheck aria-hidden="true" className="h-5 w-5" /></span>
                </div>
              </article>

              <article className="kpi-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-ink-faint">Average gap vs market</p>
                    <p className="mt-2 text-3xl font-extrabold text-forest tabular-nums">
                      {dashboardStats.avgMarketGap === null ? '—' : `${dashboardStats.avgMarketGap > 0 ? '+' : ''}₹${Math.round(dashboardStats.avgMarketGap).toLocaleString('en-IN')}`}
                    </p>
                    <p className="mt-1 text-xs text-ink-soft">
                      {dashboardStats.avgMarketGap === null ? 'No market comparison yet' : 'Per quintal, from saved history'}
                    </p>
                  </div>
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky/15 text-brand-700"><BarChart3 aria-hidden="true" className="h-5 w-5" /></span>
                </div>
              </article>
            </section>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="space-y-6">
                {/* Voice / Input */}
                <section className="surface-panel rounded-2xl p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <p className="section-kicker"><Mic aria-hidden="true" className="h-3.5 w-3.5" /> Voice Workspace</p>
                      <h3 className="mt-1 text-xl font-extrabold text-forest">Voice & Smart Input</h3>
                      <p className="text-sm text-ink-soft">Speak, review, confirm, then calculate. No hidden assumptions.</p>
                    </div>
                    <span className="badge badge-info">Multimodal</span>
                  </div>
                  {renderVoiceAndInputBox()}
                </section>

                {/* Quick Actions */}
                <section aria-label="Quick actions" className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <button type="button" onClick={handleOpenCalculatorTab} className="surface-panel card-hover rounded-2xl p-5 text-left group">
                    <div className="flex items-center justify-between gap-3">
                      <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-600"><Calculator aria-hidden="true" className="h-5 w-5" /></span>
                      <ArrowRight aria-hidden="true" className="h-5 w-5 text-ink-faint group-hover:text-brand-600 transition-colors" />
                    </div>
                    <p className="mt-4 font-extrabold text-forest">{messages.openCalculatorButton}</p>
                    <p className="text-sm text-ink-soft mt-1">Gross, deductions, and net with transparent math.</p>
                  </button>

                  <button type="button" onClick={() => setActiveTab('mandi')} className="surface-panel card-hover rounded-2xl p-5 text-left group">
                    <div className="flex items-center justify-between gap-3">
                      <span className="grid h-12 w-12 place-items-center rounded-xl bg-gold-soft text-forest"><Store aria-hidden="true" className="h-5 w-5" /></span>
                      <ArrowRight aria-hidden="true" className="h-5 w-5 text-ink-faint group-hover:text-brand-600 transition-colors" />
                    </div>
                    <p className="mt-4 font-extrabold text-forest">{messages.openMandiButton}</p>
                    <p className="text-sm text-ink-soft mt-1">Verified Agmarknet references with data status labels.</p>
                  </button>

                  <button type="button" onClick={() => setActiveTab('msp')} className="surface-panel card-hover rounded-2xl p-5 text-left group">
                    <div className="flex items-center justify-between gap-3">
                      <span className="grid h-12 w-12 place-items-center rounded-xl bg-sky/15 text-forest"><BookOpen aria-hidden="true" className="h-5 w-5" /></span>
                      <ArrowRight aria-hidden="true" className="h-5 w-5 text-ink-faint group-hover:text-brand-600 transition-colors" />
                    </div>
                    <p className="mt-4 font-extrabold text-forest">{messages.openMspButton}</p>
                    <p className="text-sm text-ink-soft mt-1">Official MSP reference, never a guaranteed local price.</p>
                  </button>
                </section>

                {/* Recent Calculations */}
                <section className="surface-panel rounded-2xl p-5 sm:p-6 xl:hidden">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div>
                      <p className="section-kicker"><Clock aria-hidden="true" className="h-3.5 w-3.5" /> Activity</p>
                      <h3 className="mt-1 text-xl font-extrabold text-forest">Recent Calculations</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className="text-sm font-bold text-brand-700 hover:text-forest inline-flex items-center gap-1"
                    >
                      View all <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>

                  {history.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-brand-300 bg-brand-50/50 p-6 text-center">
                      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-white text-brand-600 shadow-soft">
                        <Calculator aria-hidden="true" className="h-5 w-5" />
                      </div>
                      <p className="font-bold text-forest">No calculations yet</p>
                      <p className="text-sm text-ink-soft mt-1">Your saved calculations will appear here for quick access.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {history.slice(0, 4).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleReopenHistory(item)}
                          className="w-full rounded-xl border border-glass-edge bg-white/80 p-4 text-left hover:border-brand-300 hover:bg-brand-50/40 transition"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-bold text-forest break-words">
                                {item.evaluation.calculation.crop} • {item.evaluation.calculation.inputQuantity}{' '}
                                {item.evaluation.calculation.inputUnit}
                              </p>
                              <p className="text-xs text-ink-faint mt-0.5">{new Date(item.createdAt).toLocaleString()}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-lg font-extrabold text-brand-700 tabular-nums">
                                ₹{item.evaluation.calculation.netPaymentFormatted}
                              </p>
                              <p className="text-xs text-ink-faint">Net payment</p>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <div className="space-y-6 xl:hidden">
                {/* Smart Insights */}
                <section className="surface-panel rounded-2xl p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <p className="section-kicker"><LineChart aria-hidden="true" className="h-3.5 w-3.5" /> Insights</p>
                      <h3 className="mt-1 text-xl font-extrabold text-forest">Smart Insights</h3>
                    </div>
                    <span className="badge badge-info">Live from history</span>
                  </div>

                  {history.length > 0 ? (
                    <div className="mb-4 rounded-xl border border-border bg-brand-50/40 p-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-ink-faint mb-2">Net payment trend (your saved calculations)</p>
                      <div className="flex items-end gap-1.5 h-20">
                        {history.slice(0, 8).reverse().map((item) => {
                          const vals = history.slice(0, 8).map((h) => Number(String(h.evaluation.calculation.netPayment).replace(/,/g, '')));
                          const max = Math.max(...vals, 1);
                          const v = Number(String(item.evaluation.calculation.netPayment).replace(/,/g, ''));
                          const h = Math.max(8, Math.round((v / max) * 100));
                          return (
                            <div key={item.id} className="flex-1 flex flex-col items-center gap-1">
                              <div className="w-full rounded-t-md bg-brand-700/80" style={{ height: `${h}%` }} title={`₹${item.evaluation.calculation.netPaymentFormatted}`} />
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-ink-faint mt-2">Based on your saved calculations only. No market prices fabricated.</p>
                    </div>
                  ) : (
                    <div className="mb-4 rounded-xl border border-dashed border-border bg-brand-50/30 p-4 text-sm text-ink-soft">
                      <p className="font-semibold text-forest">No trend data yet</p>
                      <p className="mt-1">Save a calculation to see your net payment trend here.</p>
                      <button type="button" onClick={handleOpenCalculatorTab} className="btn btn-secondary btn-sm mt-3">Open Calculator</button>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <button type="button" onClick={() => setActiveTab('mandi')} className="w-full text-left rounded-xl border border-border bg-surface px-4 py-3 hover:bg-brand-50/40 transition">
                      <p className="font-bold text-forest">Compare another mandi</p>
                      <p className="text-sm text-ink-soft">Check live/cached mandi prices before you decide.</p>
                    </button>
                    <button type="button" onClick={() => setActiveTab('msp')} className="w-full text-left rounded-xl border border-border bg-surface px-4 py-3 hover:bg-brand-50/40 transition">
                      <p className="font-bold text-forest">Check MSP reference</p>
                      <p className="text-sm text-ink-soft">Compare your net offer against official MSP.</p>
                    </button>
                    <div className="rounded-xl border border-warning/30 bg-warning-bg px-4 py-3">
                      <p className="font-bold text-warning-ink">Ask for a written receipt</p>
                      <p className="text-sm text-warning-ink/90">Confirm deductions and final payment in writing.</p>
                    </div>
                  </div>
                </section>

                {/* Trust / System */}
                <section className="surface-panel rounded-2xl p-5 sm:p-6">
                  <p className="section-kicker"><ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" /> Trust Layer</p>
                  <h3 className="mt-1 text-xl font-extrabold text-forest">Data Provenance</h3>
                  <div className="mt-4 space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-50/70 px-3 py-2.5">
                      <span className="text-ink-soft">Market source</span>
                      <span className="font-bold text-forest">Agmarknet/API</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-50/70 px-3 py-2.5">
                      <span className="text-ink-soft">MSP source</span>
                      <span className="font-bold text-forest">Govt. notifications</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-50/70 px-3 py-2.5">
                      <span className="text-ink-soft">Status labels</span>
                      <span className="font-bold text-forest">LIVE/CACHED/STALE</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-50/70 px-3 py-2.5">
                      <span className="text-ink-soft">Unknown data</span>
                      <span className="font-bold text-forest">UNAVAILABLE</span>
                    </div>
                  </div>
                  <p className="mt-4 text-xs text-ink-faint">
                    AGROVIA never fabricates prices or certifications. Missing values remain unavailable.
                  </p>
                </section>
              </div>
            </div>
          </div>
        )}

        {(activeTab === 'voice' || activeTab === 'calculator') && (
          <>
            <section className="surface-panel rounded-2xl p-5 sm:p-6">
              <p className="section-kicker">
                {activeTab === 'voice' ? <Mic aria-hidden="true" className="h-3.5 w-3.5" /> : <Calculator aria-hidden="true" className="h-3.5 w-3.5" />}
                {activeTab === 'voice' ? 'Voice Workspace' : 'Calculator Workspace'}
              </p>
              <h2 className="mt-1 text-title text-forest">
                {activeTab === 'voice' ? 'Speak, Confirm, Calculate' : 'Transparent Crop Calculator'}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                {activeTab === 'voice'
                  ? 'Capture the offer, verify every field, then calculate net payment with full transparency.'
                  : 'Enter crop, quantity, and offer details. Review deductions before confirming net payment.'}
              </p>
            </section>

            {activeTab === 'voice' && renderVoiceAndInputBox()}

            {activeTab === 'voice' && parsedResult && (
              <section className="space-y-3">
                <div className="surface-panel rounded-2xl p-4 sm:p-5">
                  <div className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                    {messages.liveTranscriptLabel} ({parsedResult.detectedLanguage})
                  </div>
                  <p className="text-base font-medium text-ink mt-2 break-words">
                    {parsedResult.sanitizedTranscript}
                  </p>
                  {parsedResult.injectionDetected && (
                    <p className="mt-3 text-xs font-semibold rounded-lg px-3 py-2 bg-warning-bg text-warning-ink">
                      {messages.injectionWarning}
                    </p>
                  )}
                </div>

                {clarifyingText && (
                  <div role="status" className="sr-status sr-status-warning gap-3 p-4">
                    <HelpCircle aria-hidden="true" className="h-6 w-6 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold">{messages.clarifyTitle}</div>
                      <p className="text-base font-semibold text-ink mt-0.5 break-words">
                        {clarifyingText}
                      </p>
                    </div>
                  </div>
                )}
              </section>
            )}

            {(hasConfirmedCard || activeTab === 'calculator') && (
              <div ref={confirmSectionRef}>
                <ConfirmationCard
                  form={form}
                  messages={messages}
                  isDirtySinceCalc={isDirtySinceCalc}
                  validationError={validationError}
                  onChange={handleFormChange}
                  onConfirm={() => void handleConfirmAndCalculate()}
                />
              </div>
            )}

            {evaluation && (
              <ResultsCard
                evaluation={evaluation}
                language={language}
                messages={messages}
                voiceCaps={voiceCaps}
                isSpeakingTts={isSpeakingTts}
                ttsRate={ttsRate}
                onPlayVoice={handlePlayVoice}
                onStopVoice={handleStopVoice}
                onChangeTtsRate={setTtsRate}
                onRecalculate={() =>
                  confirmSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                }
                onCompareMandis={() => setActiveTab('mandi')}
              />
            )}
          </>
        )}

        {activeTab === 'mandi' && (
          <MandiPricesView
            messages={messages}
            initialCrop={form.crop || 'Paddy'}
            initialState={form.state || settings.defaultState || 'Andhra Pradesh'}
            initialDistrict={form.district || settings.defaultDistrict}
            isOnline={isOnline}
            isDemoMode={isDemoMode}
          />
        )}

        {activeTab === 'msp' && <MspInfoView messages={messages} />}

        {activeTab === 'history' && (
          <HistoryView
            items={history}
            messages={messages}
            onReopen={handleReopenHistory}
            onClear={handleClearHistory}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            messages={messages}
            authUser={authSession?.user ?? null}
            onUpdateSettings={updateSettings}
            onDeleteAllData={handleDeleteAllData}
            onOpenAuth={() => setAuthScreen('login')}
            onLogout={() => void handleLogout()}
          />
        )}
      </main>

      {/* Mobile floating mic */}
      {voiceCaps.sttSupported && (
        <button
          type="button"
          onClick={() => {
            setActiveTab('voice');
            setTimeout(() => {
              if (!isListening) void handleToggleMic();
            }, 150);
          }}
          className="md:hidden fixed right-4 bottom-24 z-40 h-14 w-14 rounded-full bg-accent text-white shadow-gold flex items-center justify-center"
          aria-label={messages.quickVoiceLabel}
        >
          <Mic aria-hidden="true" className="h-6 w-6" />
        </button>
      )}
    </div>

    {/* Right Insights Panel */}
    <aside className="hidden xl:block border-l border-border bg-white/70 dark:bg-slate-900/60 backdrop-blur px-4 py-5 space-y-4 overflow-y-auto">
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-soft">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-700">Live Insights</p>
        <h2 className="text-lg font-extrabold text-ink mt-1">Market & Activity</h2>
        <p className="text-xs text-ink-faint mt-1">Real data from your saved calculations and current connection.</p>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-soft space-y-3">
        <div className="flex items-center gap-2 font-bold text-ink"><Database aria-hidden="true" className="h-4 w-4 text-brand-700" />Data Freshness</div>
        <div className="text-sm space-y-2">
          <div className="flex justify-between gap-3"><span className="text-ink-soft">Connection</span><span className={`font-bold ${isOnline ? 'text-success-ink' : 'text-warning-ink'}`}>{isOnline ? 'Online' : 'Offline'}</span></div>
          <div className="flex justify-between gap-3"><span className="text-ink-soft">Last activity</span><span className="font-semibold text-ink text-right">{dashboardStats.lastUpdated ?? 'No calculations yet'}</span></div>
          <div className="flex justify-between gap-3"><span className="text-ink-soft">Price source</span><span className="font-semibold text-ink">Agmarknet/API</span></div>
          <div className="flex justify-between gap-3"><span className="text-ink-soft">MSP source</span><span className="font-semibold text-ink">Govt. notifications</span></div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-soft space-y-3">
        <div className="flex items-center gap-2 font-bold text-ink"><Bell aria-hidden="true" className="h-4 w-4 text-brand-700" />Alerts</div>
        {history.length === 0 ? (
          <p className="text-sm text-ink-soft">No alerts yet. Calculate an offer to see price and MSP insights.</p>
        ) : (
          <div className="space-y-2">
            {history.slice(0, 3).map((item) => {
              const belowMsp = item.evaluation.analysis.mspComparison.differenceNetPerQuintal !== null && item.evaluation.analysis.mspComparison.differenceNetPerQuintal < 0;
              return (
                <div key={item.id} className={`rounded-xl px-3 py-2 text-xs border ${belowMsp ? 'bg-error-bg border-error/20 text-error-ink' : 'bg-success-bg border-success/20 text-success-ink'}`}>
                  <span className="font-bold">{belowMsp ? 'Below MSP: ' : 'At/above MSP: '}</span>
                  {item.evaluation.calculation.crop} ₹{item.evaluation.calculation.netPaymentFormatted}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-soft space-y-3">
        <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2 font-bold text-ink"><Clock aria-hidden="true" className="h-4 w-4 text-brand-700" />Recent Transactions</div><button type="button" onClick={() => setActiveTab('history')} className="text-xs font-bold text-brand-700">View all</button></div>
        {history.length === 0 ? (
          <p className="text-sm text-ink-soft">No saved transactions yet.</p>
        ) : (
          <div className="space-y-2">
            {history.slice(0, 4).map((item) => (
              <button key={item.id} type="button" onClick={() => handleReopenHistory(item)} className="w-full text-left rounded-xl border border-border px-3 py-2 hover:bg-brand-50/50">
                <div className="flex justify-between gap-2"><span className="text-sm font-semibold text-ink truncate">{item.evaluation.calculation.crop}</span><span className="text-sm font-bold text-brand-800 tabular-nums">₹{item.evaluation.calculation.netPaymentFormatted}</span></div>
                <div className="text-[11px] text-ink-faint">{new Date(item.createdAt).toLocaleDateString()}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-soft space-y-3">
        <div className="flex items-center gap-2 font-bold text-ink"><Sparkles aria-hidden="true" className="h-4 w-4 text-brand-700" />Smart Tips</div>
        <div className="space-y-2 text-sm">
          <button type="button" onClick={() => setActiveTab('mandi')} className="w-full text-left rounded-xl bg-brand-50 px-3 py-2 text-brand-800 font-medium hover:bg-brand-100">Compare another mandi for better price context.</button>
          <button type="button" onClick={() => setActiveTab('history')} className="w-full text-left rounded-xl bg-brand-50 px-3 py-2 text-brand-800 font-medium hover:bg-brand-100">Review your saved calculations before deciding.</button>
          <div className="rounded-xl bg-warning-bg px-3 py-2 text-warning-ink font-medium">Ask for a written receipt and confirm deductions.</div>
        </div>
      </div>

      <p className="text-[11px] text-ink-faint px-1">{messages.disclaimer}</p>
    </aside>
  </div>
</div>
  );
};

export default App;
