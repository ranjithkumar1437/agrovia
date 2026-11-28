/**
 * Supabase-backed repository for AGROVIA transactions, MSP, and user data.
 * Replaces the in-memory UserStore with persistent Supabase storage.
 */

import { SupportedLanguage } from '@mandimitra/shared';
import { getSupabaseAdmin, isSupabaseConfigured } from './supabaseClient.js';
import type { Database } from './database.types.js';

type TransactionInsert = Database['public']['Tables']['transactions']['Insert'];
type TransactionDeductionInsert = Database['public']['Tables']['transaction_deductions']['Insert'];
type MspEntryRow = Database['public']['Tables']['msp_entries']['Row'];
type MandiCacheInsert = Database['public']['Tables']['mandi_price_cache']['Insert'];

// ============================================================================
// User / Profile operations
// ============================================================================

export interface CreateProfileInput {
  id: string;
  fullName: string;
  mobileNumber: string;
  email: string;
  preferredLanguage: SupportedLanguage;
}

export async function upsertProfile(input: CreateProfileInput) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('profiles')
    .upsert({
      id: input.id,
      full_name: input.fullName,
      mobile_number: input.mobileNumber,
      email: input.email.toLowerCase(),
      preferred_language: input.preferredLanguage,
    })
    .select()
    .single();

  if (error) throw new Error(`Profile upsert failed: ${error.message}`);
  return data;
}

export async function getProfileById(userId: string) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !data) return null;
  return data;
}

export async function findProfileByEmailOrMobile(identifier: string) {
  const sb = getSupabaseAdmin();
  const trimmed = identifier.trim().toLowerCase();
  const digits = identifier.replace(/\D/g, '');
  const normMobile = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;

  // Try email first
  let { data } = await sb
    .from('profiles')
    .select('*')
    .ilike('email', trimmed)
    .limit(1)
    .single();

  if (data) return data;

  // Try mobile
  if (normMobile.length >= 10) {
    const result = await sb
      .from('profiles')
      .select('*')
      .eq('mobile_number', normMobile)
      .limit(1)
      .single();
    return result.data ?? null;
  }

  return null;
}

// ============================================================================
// User Settings operations
// ============================================================================

export async function getUserSettings(userId: string) {
  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .single();
  return data;
}

export async function updateUserSettings(
  userId: string,
  settings: Partial<{
    language: SupportedLanguage;
    default_state: string;
    default_district: string;
    default_tts_rate: number;
    theme: 'light' | 'dark';
    text_size: 'normal' | 'large' | 'xlarge';
  }>
) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('user_settings')
    .update(settings)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) throw new Error(`Settings update failed: ${error.message}`);
  return data;
}

// ============================================================================
// Transaction operations
// ============================================================================

export interface SaveTransactionInput {
  userId?: string | null;
  crop: string;
  quantity: number;
  quantityUnit: string;
  kgPerLocalUnit?: number | null;
  offerPrice: number;
  priceUnit: string;
  totalKg: number;
  totalQuintals: number;
  effectivePricePerKg: number;
  effectivePricePerQuintal: number;
  grossAmountPaise: number;
  grossAmountFormatted: string;
  totalDeductionsPaise: number;
  netPaymentPaise: number;
  netPaymentFormatted: string;
  effectiveNetPricePerQuintal: number;
  hasSampleDeductions: boolean;
  state?: string | null;
  district?: string | null;
  mandi?: string | null;
  language: SupportedLanguage;
  deductions: unknown[];
  mandiComparison?: unknown;
  mspComparison?: unknown;
  analysisSnapshot?: unknown;
  explanationSummary?: string;
  explanationBullets?: string[];
  warnings: string[];
}

export async function saveTransaction(input: SaveTransactionInput) {
  const sb = getSupabaseAdmin();

  const txInsert: TransactionInsert = {
    user_id: input.userId ?? null,
    crop: input.crop,
    quantity: input.quantity,
    quantity_unit: input.quantityUnit as any,
    kg_per_local_unit: input.kgPerLocalUnit ?? null,
    offer_price: input.offerPrice,
    price_unit: input.priceUnit as any,
    total_kg: input.totalKg,
    total_quintals: input.totalQuintals,
    effective_price_per_kg: input.effectivePricePerKg,
    effective_price_per_quintal: input.effectivePricePerQuintal,
    gross_amount_paise: input.grossAmountPaise,
    gross_amount_formatted: input.grossAmountFormatted,
    total_deductions_paise: input.totalDeductionsPaise,
    net_payment_paise: input.netPaymentPaise,
    net_payment_formatted: input.netPaymentFormatted,
    effective_net_price_per_quintal: input.effectiveNetPricePerQuintal,
    has_sample_deductions: input.hasSampleDeductions,
    state: input.state ?? null,
    district: input.district ?? null,
    mandi: input.mandi ?? null,
    language: input.language,
    deductions: input.deductions as any,
    mandi_comparison: input.mandiComparison as any ?? null,
    msp_comparison: input.mspComparison as any ?? null,
    analysis_snapshot: input.analysisSnapshot as any ?? null,
    explanation_summary: input.explanationSummary ?? null,
    explanation_bullets: input.explanationBullets as any ?? null,
    warnings: input.warnings as any,
  };

  const { data, error } = await sb
    .from('transactions')
    .insert(txInsert)
    .select()
    .single();

  if (error) throw new Error(`Transaction save failed: ${error.message}`);
  return data;
}

export async function getUserTransactions(userId: string, limit = 50) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Transaction fetch failed: ${error.message}`);
  return data ?? [];
}

export async function softDeleteTransaction(transactionId: string, userId: string) {
  const sb = getSupabaseAdmin();
  const { error } = await sb
    .from('transactions')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', transactionId)
    .eq('user_id', userId);

  if (error) throw new Error(`Transaction delete failed: ${error.message}`);
}

// ============================================================================
// MSP operations
// ============================================================================

export async function getMspEntries(crop?: string): Promise<MspEntryRow[]> {
  const sb = getSupabaseAdmin();
  let query = sb.from('msp_entries').select('*');

  if (crop) {
    query = query.ilike('crop', crop);
  }

  const { data, error } = await query.order('effective_date', { ascending: false });

  if (error) throw new Error(`MSP fetch failed: ${error.message}`);
  return data ?? [];
}

export async function upsertMspEntry(entry: {
  crop: string;
  varietyNote?: string;
  season: string;
  marketingYear: string;
  pricePerQuintal: number;
  notificationTitle: string;
  sourceUrl: string;
  effectiveDate: string;
  lastVerifiedOn: string;
}) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('msp_entries')
    .upsert({
      crop: entry.crop,
      variety_note: entry.varietyNote ?? null,
      season: entry.season,
      marketing_year: entry.marketingYear,
      price_per_quintal: entry.pricePerQuintal,
      notification_title: entry.notificationTitle,
      source_url: entry.sourceUrl,
      effective_date: entry.effectiveDate,
      last_verified_on: entry.lastVerifiedOn,
    }, {
      onConflict: 'crop,season,marketing_year'
    })
    .select()
    .single();

  if (error) throw new Error(`MSP upsert failed: ${error.message}`);
  return data;
}

// ============================================================================
// Mandi Price Cache operations
// ============================================================================

export async function cacheMandiPrices(records: MandiCacheInsert[]) {
  if (records.length === 0) return;
  const sb = getSupabaseAdmin();
  const { error } = await sb.from('mandi_price_cache').insert(records);
  if (error) throw new Error(`Mandi cache insert failed: ${error.message}`);
}

export async function getCachedMandiPrices(crop: string, state: string, district?: string) {
  const sb = getSupabaseAdmin();
  let query = sb
    .from('mandi_price_cache')
    .select('*')
    .ilike('crop', crop)
    .ilike('state', state)
    .gt('expires_at', new Date().toISOString())
    .order('fetched_at', { ascending: false });

  if (district) {
    query = query.ilike('district', district);
  }

  const { data, error } = await query.limit(50);
  if (error) throw new Error(`Mandi cache fetch failed: ${error.message}`);
  return data ?? [];
}

// ============================================================================
// Voice Session operations
// ============================================================================

export async function logVoiceSession(session: {
  userId?: string | null;
  detectedLanguage?: SupportedLanguage | null;
  transcriptLength: number;
  cropDetected?: string | null;
  fieldsParsed: number;
  missingFields: number;
  injectionDetected: boolean;
  readyForConfirmation: boolean;
  sttProvider?: string | null;
  durationMs?: number | null;
}) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('voice_sessions')
    .insert({
      user_id: session.userId ?? null,
      detected_language: session.detectedLanguage ?? null,
      transcript_length: session.transcriptLength,
      crop_detected: session.cropDetected ?? null,
      fields_parsed: session.fieldsParsed,
      missing_fields: session.missingFields,
      injection_detected: session.injectionDetected,
      ready_for_confirmation: session.readyForConfirmation,
      stt_provider: session.sttProvider ?? null,
      duration_ms: session.durationMs ?? null,
    })
    .select()
    .single();

  if (error) throw new Error(`Voice session log failed: ${error.message}`);
  return data;
}

// ============================================================================
// Feedback operations
// ============================================================================

export async function saveFeedback(fb: {
  userId?: string | null;
  transactionId?: string | null;
  rating?: number | null;
  comment?: string | null;
  category?: string | null;
  language: SupportedLanguage;
}) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('feedback')
    .insert({
      user_id: fb.userId ?? null,
      transaction_id: fb.transactionId ?? null,
      rating: fb.rating ?? null,
      comment: fb.comment ?? null,
      category: fb.category ?? null,
      language: fb.language,
    })
    .select()
    .single();

  if (error) throw new Error(`Feedback save failed: ${error.message}`);
  return data;
}

// ============================================================================
// Delete My Data
// ============================================================================

export async function deleteAllUserData(userId: string) {
  const sb = getSupabaseAdmin();
  const { error } = await sb.rpc('delete_my_data', { p_user_id: userId });
  if (error) throw new Error(`Delete my data failed: ${error.message}`);
}

// ============================================================================
// Crop Dictionary operations
// ============================================================================

export async function getCropDictionary() {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('crop_dictionary')
    .select('*')
    .order('canonical');

  if (error) throw new Error(`Crop dictionary fetch failed: ${error.message}`);
  return data ?? [];
}

export { isSupabaseConfigured };
