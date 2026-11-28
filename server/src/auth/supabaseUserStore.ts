/**
 * Supabase-backed drop-in replacement for the in-memory UserStore.
 *
 * Uses the admin client (service_role key) to:
 *  - Create users via Supabase Auth + sync to `profiles` table via trigger
 *  - Look up users by email or mobile via `profiles` table
 *  - Persist & fetch transactions via the `transactions` table
 *
 * Falls back gracefully when Supabase is not configured (env vars missing),
 * so the server still starts in Guest-only mode without crashing.
 */

import { SupportedLanguage } from '@mandimitra/shared';
import { getSupabaseAdmin, isSupabaseConfigured } from '../db/supabaseClient.js';
import {
  upsertProfile,
  findProfileByEmailOrMobile,
  getProfileById,
  saveTransaction,
  getUserTransactions,
} from '../db/repository.js';
import type { PublicUserProfile, StoredAccountTransaction } from './userStore.js';

// ─── Types mirroring the old UserStore contract ──────────────────────────────

export interface SupabaseStoredUser {
  id: string;             // Supabase Auth UID (uuid)
  fullName: string;
  mobileNumber: string;
  email: string;
  preferredLanguage: SupportedLanguage;
  passwordHash: string;   // stored in Supabase Auth internally; we keep a copy for the JWT middleware
  createdAt: string;
}

// ─── SupabaseUserStore ───────────────────────────────────────────────────────

export class SupabaseUserStore {
  private readonly configured: boolean;

  constructor() {
    this.configured = isSupabaseConfigured();
    if (!this.configured) {
      console.warn(
        '[SupabaseUserStore] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set — ' +
          'running in Guest-only mode (no user persistence).',
      );
    }
  }

  // --------------------------------------------------------------------------
  // findByEmailOrMobile — returns a minimal record compatible with authRoutes
  // --------------------------------------------------------------------------
  async findByEmailOrMobile(
    identifier: string,
  ): Promise<SupabaseStoredUser | undefined> {
    if (!this.configured) return undefined;
    const profile = await findProfileByEmailOrMobile(identifier);
    if (!profile) return undefined;

    // Retrieve the hashed password from Supabase Auth user metadata
    const sb = getSupabaseAdmin();
    const { data: authUser, error } = await sb.auth.admin.getUserById(profile.id);
    if (error || !authUser?.user) return undefined;

    const passwordHash =
      (authUser.user.user_metadata?.['password_hash'] as string | undefined) ?? '';

    return {
      id: profile.id,
      fullName: profile.full_name,
      mobileNumber: profile.mobile_number,
      email: profile.email,
      preferredLanguage: profile.preferred_language as SupportedLanguage,
      passwordHash,
      createdAt: profile.created_at,
    };
  }

  // --------------------------------------------------------------------------
  // findById — used by requireAuth middleware
  // --------------------------------------------------------------------------
  async findById(id: string): Promise<SupabaseStoredUser | undefined> {
    if (!this.configured) return undefined;
    const profile = await getProfileById(id);
    if (!profile) return undefined;

    const sb = getSupabaseAdmin();
    const { data: authUser } = await sb.auth.admin.getUserById(profile.id);
    const passwordHash =
      (authUser?.user?.user_metadata?.['password_hash'] as string | undefined) ?? '';

    return {
      id: profile.id,
      fullName: profile.full_name,
      mobileNumber: profile.mobile_number,
      email: profile.email,
      preferredLanguage: profile.preferred_language as SupportedLanguage,
      passwordHash,
      createdAt: profile.created_at,
    };
  }

  // --------------------------------------------------------------------------
  // createUser — creates Auth user + profile row
  // --------------------------------------------------------------------------
  async createUser(input: {
    fullName: string;
    mobileNumber: string;
    email: string;
    preferredLanguage: SupportedLanguage;
    passwordHash: string;
  }): Promise<SupabaseStoredUser> {
    if (!this.configured) {
      throw new Error('AUTH_NOT_CONFIGURED');
    }

    const sb = getSupabaseAdmin();
    const normEmail = input.email.trim().toLowerCase();
    const normMobile = input.mobileNumber.replace(/\D/g, '').replace(/^91(\d{10})$/, '$1');

    // Check duplicates
    const existing = await findProfileByEmailOrMobile(normEmail);
    if (existing) throw new Error('EMAIL_EXISTS');
    const existingMobile = await findProfileByEmailOrMobile(normMobile);
    if (existingMobile) throw new Error('MOBILE_EXISTS');

    // Create Auth user — Supabase hashes the password internally.
    // We store the bcrypt hash in user_metadata so our JWT middleware
    // can re-verify it without hitting Supabase Auth on every request.
    const { data: authData, error: authError } = await sb.auth.admin.createUser({
      email: normEmail,
      password: input.passwordHash, // ⚠️ We pass the already-hashed pwd; Supabase will hash again.
      // Better approach: pass raw password. But since authRoutes hashes first,
      // we store the hash in metadata and use our own verifyPassword() in login.
      email_confirm: true,
      user_metadata: {
        full_name: input.fullName,
        mobile_number: normMobile,
        preferred_language: input.preferredLanguage,
        password_hash: input.passwordHash, // our bcrypt hash for local verification
      },
    });

    if (authError) {
      if (authError.message.toLowerCase().includes('already registered')) {
        throw new Error('EMAIL_EXISTS');
      }
      throw new Error(`Auth user creation failed: ${authError.message}`);
    }

    const userId = authData.user.id;

    // Upsert profile row (the DB trigger also does this but may race)
    await upsertProfile({
      id: userId,
      fullName: input.fullName,
      mobileNumber: normMobile,
      email: normEmail,
      preferredLanguage: input.preferredLanguage,
    });

    return {
      id: userId,
      fullName: input.fullName,
      mobileNumber: normMobile,
      email: normEmail,
      preferredLanguage: input.preferredLanguage,
      passwordHash: input.passwordHash,
      createdAt: new Date().toISOString(),
    };
  }

  // --------------------------------------------------------------------------
  // listTransactionsForUser
  // --------------------------------------------------------------------------
  async listTransactionsForUser(userId: string): Promise<StoredAccountTransaction[]> {
    if (!this.configured) return [];
    const rows = await getUserTransactions(userId, 50);
    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id ?? userId,
      createdAt: row.created_at,
      crop: row.crop,
      quantity: row.quantity,
      unit: row.quantity_unit,
      netPaymentFormatted: row.net_payment_formatted,
      grossAmountFormatted: row.gross_amount_formatted,
    }));
  }

  // --------------------------------------------------------------------------
  // addTransactionForUser — saves a minimal account transaction
  // --------------------------------------------------------------------------
  async addTransactionForUser(
    userId: string,
    tx: Omit<StoredAccountTransaction, 'id' | 'userId' | 'createdAt'>,
  ): Promise<StoredAccountTransaction> {
    if (!this.configured) {
      throw new Error('AUTH_NOT_CONFIGURED');
    }

    const saved = await saveTransaction({
      userId,
      crop: tx.crop,
      quantity: tx.quantity,
      quantityUnit: tx.unit,
      offerPrice: 0,
      priceUnit: 'per_quintal',
      totalKg: 0,
      totalQuintals: 0,
      effectivePricePerKg: 0,
      effectivePricePerQuintal: 0,
      grossAmountPaise: 0,
      grossAmountFormatted: tx.grossAmountFormatted,
      totalDeductionsPaise: 0,
      netPaymentPaise: 0,
      netPaymentFormatted: tx.netPaymentFormatted,
      effectiveNetPricePerQuintal: 0,
      hasSampleDeductions: false,
      language: 'en',
      deductions: [],
      warnings: [],
    });

    return {
      id: saved.id,
      userId,
      createdAt: saved.created_at,
      crop: saved.crop,
      quantity: saved.quantity,
      unit: saved.quantity_unit,
      netPaymentFormatted: saved.net_payment_formatted,
      grossAmountFormatted: saved.gross_amount_formatted,
    };
  }
}

// ─── Helper: convert SupabaseStoredUser → PublicUserProfile ─────────────────
export function toPublicUserFromSupabase(user: SupabaseStoredUser): PublicUserProfile {
  return {
    id: user.id,
    fullName: user.fullName,
    mobileNumber: user.mobileNumber,
    email: user.email,
    preferredLanguage: user.preferredLanguage,
    createdAt: user.createdAt,
  };
}
