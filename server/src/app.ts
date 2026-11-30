import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { ZodError } from 'zod';
import {
  CalculatorError,
  GetApplicableMSPInputSchema,
  GetMandiPricesInputSchema,
  ParseFarmerRequestInputSchema,
  SupportedLanguageSchema,
} from '@mandimitra/shared';
import { ConfirmAndEvaluateInputSchema, MandiMitraAgent } from './agent/orchestrator.js';
import { AuthModuleOptions, createAuthRouter, AuthenticatedRequest } from './auth/authRoutes.js';
import { AgmarknetMandiPriceProvider } from './providers/agmarknetProvider.js';
import { JsonMspProvider } from './providers/mspProvider.js';
import { SupabaseMspProvider } from './providers/supabaseMspProvider.js';
import { isSupabaseConfigured } from './db/supabaseClient.js';
import { saveTransaction } from './db/repository.js';
import {
  CloudVoiceProvider,
  UnconfiguredCloudVoiceProvider,
} from './voice/cloudVoiceAdapter.js';
import { GroqLLMProvider, DeterministicLLMProvider } from './llm/provider.js';

export interface CreateAppOptions {
  agent?: MandiMitraAgent;
  mspProvider?: JsonMspProvider;
  cloudVoiceProvider?: CloudVoiceProvider;
  corsOrigin?: string | string[];
  auth?: AuthModuleOptions;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  app.set('trust proxy', 1);
  // Auto-select Supabase MSP provider when configured; fall back to JSON file.
  const mspProvider =
    options.mspProvider ??
    (isSupabaseConfigured() ? new SupabaseMspProvider() : new JsonMspProvider());
  const mandiProvider = new AgmarknetMandiPriceProvider();

  // Select LLM provider: Groq if API key available, otherwise deterministic
  const effectiveLlmProvider = process.env.GROQ_API_KEY
    ? new GroqLLMProvider()
    : new DeterministicLLMProvider();
  const agent =
    options.agent ??
    new MandiMitraAgent({
      mandiProvider,
      mspProvider,
      llmProvider: effectiveLlmProvider,
    });
  const cloudVoice = options.cloudVoiceProvider ?? UnconfiguredCloudVoiceProvider;
  const { router: authRouter, requireAuth } = createAuthRouter(options.auth);

  app.use(helmet());
  app.use(
    cors({
      origin: options.corsOrigin ?? ['http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '64kb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'RATE_LIMITED', message: 'Too many requests, please wait a moment.' },
  });
  app.use('/api', apiLimiter);

  // Structured non-PII request logging (never logs transcripts, voice audio, or user identity)
  app.use((req: Request, res: Response, next: NextFunction) => {
    const start = Date.now();
    res.on('finish', () => {
      if (process.env.NODE_ENV !== 'test') {
        console.info(
          JSON.stringify({
            ts: new Date().toISOString(),
            method: req.method,
            path: req.path,
            status: res.statusCode,
            durationMs: Date.now() - start,
          })
        );
      }
    });
    next();
  });

  app.use('/api', authRouter);
    // Temporary Agmarknet connectivity diagnostic
  app.get('/api/diagnostics/agmarknet', async (_req: Request, res: Response) => {
    const apiKey = process.env.DATA_GOV_IN_API_KEY?.trim();

    if (!apiKey) {
      res.status(503).json({
        ok: false,
        error: 'DATA_GOV_IN_API_KEY is missing',
      });
      return;
    }

    try {
      const url = new URL(
        'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070'
      );

      url.searchParams.set('api-key', apiKey);
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', '1');

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });

      res.status(200).json({
        ok: response.ok,
        upstreamStatus: response.status,
        message: response.ok
          ? 'Agmarknet connection successful'
          : 'Agmarknet returned an HTTP error',
      });
    } catch (err) {
      const cause =
        err instanceof Error && 'cause' in err
          ? (err as Error & { cause?: unknown }).cause
          : undefined;

      console.error('[Agmarknet diagnostic]', {
        message: err instanceof Error ? err.message : String(err),
        cause:
          cause instanceof Error
            ? { name: cause.name, message: cause.message }
            : cause,
      });

      res.status(503).json({
        ok: false,
        error: 'Agmarknet connection failed',
        cause:
          cause instanceof Error
            ? { name: cause.name, message: cause.message }
            : undefined,
      });
    }
  });
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'mandimitra-server',
      voiceCloud: cloudVoice.getCapabilities(),
    });
  });

  app.get('/api/voice/capabilities', (_req: Request, res: Response) => {
    res.json(cloudVoice.getCapabilities());
  });

  app.post('/api/voice/stt', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const caps = cloudVoice.getCapabilities();
      if (!caps.sttAvailable || !cloudVoice.transcribeAudio) {
        res.status(501).json({
          error: 'CLOUD_STT_UNAVAILABLE',
          message: 'Cloud STT is not configured; use browser speech or typed input.',
        });
        return;
      }
      const lang = SupportedLanguageSchema.parse(req.body?.language ?? 'en');
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64 : '';
      if (!audioBase64) {
        res.status(400).json({ error: 'INVALID_AUDIO', message: 'Audio payload is required.' });
        return;
      }
      const transcript = await cloudVoice.transcribeAudio(audioBase64, lang);
      res.json({ transcript });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/voice/tts', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const caps = cloudVoice.getCapabilities();
      if (!caps.ttsAvailable || !cloudVoice.synthesizeSpeech) {
        res.status(501).json({
          error: 'CLOUD_TTS_UNAVAILABLE',
          message: 'Cloud TTS is not configured; use browser voice or text display.',
        });
        return;
      }
      const lang = SupportedLanguageSchema.parse(req.body?.language ?? 'en');
      const text = typeof req.body?.text === 'string' ? req.body.text.slice(0, 1000) : '';
      const rate = typeof req.body?.rate === 'number' ? Math.min(2, Math.max(0.5, req.body.rate)) : 1;
      if (!text.trim()) {
        res.status(400).json({ error: 'INVALID_TEXT', message: 'Text is required for TTS.' });
        return;
      }
      const audio = await cloudVoice.synthesizeSpeech(text, lang, rate);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.send(audio);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/parse', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = ParseFarmerRequestInputSchema.parse(req.body);
      const parsed = await agent.parseUtterance(input);
      res.json(parsed);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/mandi-prices', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = GetMandiPricesInputSchema.parse({
        crop: req.query.crop,
        state: req.query.state,
        district: typeof req.query.district === 'string' && req.query.district.trim()
          ? req.query.district
          : undefined,
      });
      const result = await agent.tools.getMandiPrices.execute(input);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/msp', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = GetApplicableMSPInputSchema.parse({
        crop: req.query.crop,
        season: typeof req.query.season === 'string' && req.query.season.trim()
          ? req.query.season
          : undefined,
      });
      const result = await agent.tools.getApplicableMSP.execute(input);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/msp/catalog', (_req: Request, res: Response) => {
    res.json(mspProvider.getCatalog());
  });

  app.post('/api/evaluate', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = ConfirmAndEvaluateInputSchema.parse(req.body);
      const result = await agent.confirmAndEvaluate(input);
      res.json(result);

      // Auto-persist to Supabase in the background (non-blocking, best-effort).
      // Does not hold up the HTTP response.
      if (isSupabaseConfigured()) {
        const calc = result.calculation;
        const authReq = req as AuthenticatedRequest;
        const userId = authReq.authUser?.id ?? null;

        saveTransaction({
          userId,
          crop: calc.crop ?? input.transaction.crop,
          quantity: calc.inputQuantity,
          quantityUnit: calc.inputUnit,
          kgPerLocalUnit: input.transaction.kgPerLocalUnit != null ? Number(input.transaction.kgPerLocalUnit) : null,
          offerPrice: Number(input.transaction.offerPrice) || 0,
          priceUnit: input.transaction.priceUnit ?? 'per_quintal',
          totalKg: calc.totalKg,
          totalQuintals: calc.totalQuintals,
          effectivePricePerKg: calc.effectivePricePerKg,
          effectivePricePerQuintal: calc.effectivePricePerQuintal,
          grossAmountPaise: Math.round(calc.grossAmount * 100),
          grossAmountFormatted: calc.grossAmountFormatted,
          totalDeductionsPaise: parseInt(calc.totalDeductionsPaise, 10),
          netPaymentPaise: parseInt(calc.netPaymentPaise, 10),
          netPaymentFormatted: calc.netPaymentFormatted,
          effectiveNetPricePerQuintal: calc.effectiveNetPricePerQuintal,
          hasSampleDeductions: calc.hasSampleDeductions,
          state: input.state ?? null,
          district: input.district ?? null,
          language: input.language ?? 'en',
          deductions: calc.deductions,
          mandiComparison: result.mandiPrices ?? null,
          mspComparison: result.msp ?? null,
          analysisSnapshot: result.analysis ?? null,
          explanationSummary: result.explanation?.plainLanguageSummary ?? undefined,
          explanationBullets: result.explanation?.bulletPoints ?? undefined,
          warnings: calc.warnings,
        }).catch((err) => {
          console.error('[evaluate] Background saveTransaction failed (non-fatal):', err);
        });
      }
    } catch (err) {
      next(err);
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: err.issues[0]?.message ?? 'Invalid request payload',
        issues: err.issues,
      });
      return;
    }
    if (err instanceof CalculatorError) {
      res.status(400).json({
        error: err.code,
        message: err.message,
      });
      return;
    }
    res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
    });
  });

  return app;
}
