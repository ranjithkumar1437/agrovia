import express, { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { SupportedLanguageSchema } from '@mandimitra/shared';
import { hashPassword, verifyPassword } from './passwordHash.js';
import { SessionTokenService } from './sessionToken.js';
import {
  PublicUserProfile,
  UserStore,
  normalizeMobile,
  toPublicUser,
  StoredAccountTransaction,
} from './userStore.js';
import { SupabaseUserStore, toPublicUserFromSupabase } from './supabaseUserStore.js';
import { isSupabaseConfigured } from '../db/supabaseClient.js';

export const RegisterInputSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    mobileNumber: z
      .string()
      .trim()
      .refine((v) => /^\d{10}$/.test(normalizeMobile(v)), 'Enter a valid 10-digit mobile number'),
    email: z.string().trim().email('Enter a valid email address').max(150),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password is too long'),
    confirmPassword: z.string(),
    preferredLanguage: SupportedLanguageSchema.default('te'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const LoginInputSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter your email or 10-digit mobile number').max(150),
  password: z.string().min(1, 'Password is required').max(128),
  rememberMe: z.boolean().optional().default(false),
});

export const SaveAccountTxSchema = z.object({
  crop: z.string().trim().min(1).max(100),
  quantity: z.number().finite().positive(),
  unit: z.string().trim().min(1).max(30),
  netPaymentFormatted: z.string().trim().min(1).max(40),
  grossAmountFormatted: z.string().trim().min(1).max(40),
});

export interface AuthenticatedRequest extends Request {
  authUser?: PublicUserProfile;
  authToken?: string;
}

export interface AuthModuleOptions {
  authEnabled?: boolean;
  userStore?: UserStore;
  tokenService?: SessionTokenService;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || null;
}

// ─── Unified store interface ─────────────────────────────────────────────────
// Both UserStore (in-memory) and SupabaseUserStore implement the same async API.
// UserStore methods are sync — we wrap them to present a uniform async interface.

interface IUserStore {
  findById(id: string): Promise<{ id: string; fullName: string; mobileNumber: string; email: string; preferredLanguage: string; passwordHash: string; createdAt: string } | undefined>;
  findByEmailOrMobile(identifier: string): Promise<{ id: string; fullName: string; mobileNumber: string; email: string; preferredLanguage: string; passwordHash: string; createdAt: string } | undefined>;
  createUser(input: { fullName: string; mobileNumber: string; email: string; preferredLanguage: any; passwordHash: string }): Promise<{ id: string; fullName: string; mobileNumber: string; email: string; preferredLanguage: string; passwordHash: string; createdAt: string }>;
  listTransactionsForUser(userId: string): Promise<StoredAccountTransaction[]>;
  addTransactionForUser(userId: string, tx: Omit<StoredAccountTransaction, 'id' | 'userId' | 'createdAt'>): Promise<StoredAccountTransaction>;
}

// Wrap synchronous UserStore to satisfy async interface
class SyncUserStoreAdapter implements IUserStore {
  constructor(private readonly store: UserStore) {}

  async findById(id: string) {
    const user = this.store.findById(id);
    return user ? { ...user, fullName: user.fullName } : undefined;
  }
  async findByEmailOrMobile(identifier: string) {
    return this.store.findByEmailOrMobile(identifier) as any;
  }
  async createUser(input: any) {
    return this.store.createUser(input) as any;
  }
  async listTransactionsForUser(userId: string) {
    return this.store.listTransactionsForUser(userId);
  }
  async addTransactionForUser(userId: string, tx: any) {
    return this.store.addTransactionForUser(userId, tx);
  }
}

// ─── Helper: build PublicUserProfile from any store record ───────────────────
function toPublicProfile(user: { id: string; fullName: string; mobileNumber: string; email: string; preferredLanguage: string; createdAt: string }): PublicUserProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    mobileNumber: user.mobileNumber,
    email: user.email,
    preferredLanguage: user.preferredLanguage as any,
    createdAt: user.createdAt,
  };
}

export function createAuthRouter(options: AuthModuleOptions = {}): {
  router: Router;
  requireAuth: (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
} {
  const authEnabled = options.authEnabled ?? process.env.AUTH_ENABLED !== 'false';
  const tokenService = options.tokenService ?? new SessionTokenService();

  // Auto-select Supabase store when configured; fall back to in-memory UserStore.
  let store: IUserStore;
  if (options.userStore) {
    store = new SyncUserStoreAdapter(options.userStore);
  } else if (isSupabaseConfigured()) {
    store = new SupabaseUserStore();
    console.info('[Auth] Using SupabaseUserStore for persistent user data.');
  } else {
    store = new SyncUserStoreAdapter(new UserStore());
    console.warn('[Auth] Supabase not configured — using in-memory UserStore (data not persisted).');
  }

  const router = express.Router();

  const ensureConfigured = (_req: Request, res: Response, next: NextFunction) => {
    if (!authEnabled) {
      res.status(501).json({
        error: 'AUTH_NOT_CONFIGURED',
        message: 'Account login is not configured on this server yet. Please continue in Guest Mode.',
      });
      return;
    }
    next();
  };

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!authEnabled) {
      res.status(501).json({
        error: 'AUTH_NOT_CONFIGURED',
        message: 'Account login is not configured on this server yet.',
      });
      return;
    }
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required.' });
      return;
    }
    const payload = tokenService.verifyToken(token);
    if (!payload) {
      res.status(401).json({ error: 'INVALID_TOKEN', message: 'Session expired or invalid.' });
      return;
    }
    // Async lookup — we resolve user, then continue
    store.findById(payload.sub).then((user) => {
      if (!user) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'User account not found.' });
        return;
      }
      req.authUser = toPublicProfile(user);
      req.authToken = token;
      next();
    }).catch(next);
  };

  router.get('/auth/status', (_req: Request, res: Response) => {
    res.json({
      configured: authEnabled,
      guestModeSupported: true,
      passwordResetConfigured: false,
      backend: isSupabaseConfigured() ? 'supabase' : 'memory',
    });
  });

  router.post(
    '/auth/register',
    ensureConfigured,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = RegisterInputSchema.parse(req.body);
        const passwordHash = await hashPassword(input.password);
        const user = await store.createUser({
          fullName: input.fullName,
          mobileNumber: input.mobileNumber,
          email: input.email,
          preferredLanguage: input.preferredLanguage,
          passwordHash,
        });
        const session = tokenService.issueToken({
          userId: user.id,
          email: user.email,
          rememberMe: false,
        });
        res.status(201).json({
          user: toPublicProfile(user),
          token: session.token,
          expiresAt: session.expiresAt,
        });
      } catch (err) {
        if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
          res.status(409).json({
            error: 'EMAIL_EXISTS',
            message: 'An account with this email already exists.',
          });
          return;
        }
        if (err instanceof Error && err.message === 'MOBILE_EXISTS') {
          res.status(409).json({
            error: 'MOBILE_EXISTS',
            message: 'An account with this mobile number already exists.',
          });
          return;
        }
        next(err);
      }
    },
  );

  router.post(
    '/auth/login',
    ensureConfigured,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const input = LoginInputSchema.parse(req.body);
        const user = await store.findByEmailOrMobile(input.identifier);
        if (!user) {
          res.status(401).json({
            error: 'INVALID_CREDENTIALS',
            message: 'Invalid email/mobile number or password.',
          });
          return;
        }
        const ok = await verifyPassword(input.password, user.passwordHash);
        if (!ok) {
          res.status(401).json({
            error: 'INVALID_CREDENTIALS',
            message: 'Invalid email/mobile number or password.',
          });
          return;
        }
        const session = tokenService.issueToken({
          userId: user.id,
          email: user.email,
          rememberMe: input.rememberMe,
        });
        res.json({
          user: toPublicProfile(user),
          token: session.token,
          expiresAt: session.expiresAt,
        });
      } catch (err) {
        next(err);
      }
    },
  );

  router.post('/auth/logout', ensureConfigured, (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      tokenService.revokeToken(token);
    }
    res.json({ ok: true });
  });

  router.post('/auth/forgot-password', (_req: Request, res: Response) => {
    // Never pretend OTP or password reset succeeded when SMS/email gateway is not configured
    res.status(501).json({
      error: 'PASSWORD_RESET_NOT_CONFIGURED',
      message:
        'Automated OTP/email password reset is not configured on this server yet. Please continue in Guest Mode or register a new account.',
    });
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.authUser });
  });

  router.get('/account/transactions', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const items = await store.listTransactionsForUser(req.authUser!.id);
      res.json({ transactions: items });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/account/transactions',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        const tx = SaveAccountTxSchema.parse(req.body);
        const saved = await store.addTransactionForUser(req.authUser!.id, tx);
        res.status(201).json({ transaction: saved });
      } catch (err) {
        next(err);
      }
    },
  );

  return { router, requireAuth };
}
