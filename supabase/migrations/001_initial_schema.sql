-- ============================================================================
-- AGROVIA / MandiMitra-AI — Supabase Database Schema
-- Migration: 001_initial_schema
-- Created: 2026-11-28
-- ============================================================================
-- This migration creates the full database schema for AGROVIA:
--   1. profiles        – farmer user profiles (extends Supabase Auth)
--   2. user_settings   – per-user app preferences (language, theme, etc.)
--   3. transactions    – saved offer calculations & evaluations
--   4. msp_entries     – curated Government of India MSP catalog
--   5. mandi_price_cache – cached Agmarknet mandi price records
--   6. voice_sessions  – voice interaction audit log (no raw audio stored)
--   7. feedback        – farmer feedback & ratings
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- CUSTOM TYPES (ENUMs)
-- ============================================================================

-- Data freshness provenance model (Section 5 of AGROVIA spec)
CREATE TYPE data_status AS ENUM ('LIVE', 'CACHED', 'STALE', 'SAMPLE', 'UNAVAILABLE');

-- Supported UI languages
CREATE TYPE supported_language AS ENUM ('te', 'hi', 'en');

-- Quantity units used in transactions
CREATE TYPE quantity_unit AS ENUM ('kg', 'quintal', 'tonne', 'bag', 'khandi');

-- Price units used in transactions
CREATE TYPE price_unit AS ENUM ('per_kg', 'per_quintal', 'per_tonne', 'per_bag', 'per_khandi');

-- Deduction types
CREATE TYPE deduction_type AS ENUM ('percentage', 'flat', 'per_quintal', 'per_kg', 'per_bag');

-- Theme modes
CREATE TYPE theme_mode AS ENUM ('light', 'dark');

-- Text size modes
CREATE TYPE text_size_mode AS ENUM ('normal', 'large', 'xlarge');

-- ============================================================================
-- TABLE 1: profiles
-- Extends Supabase Auth — stores farmer-specific profile data.
-- Linked to auth.users via id. No raw voice audio or PII beyond what the
-- farmer explicitly provides.
-- ============================================================================

CREATE TABLE public.profiles (
    id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name       TEXT NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
    mobile_number   TEXT UNIQUE NOT NULL CHECK (mobile_number ~ '^\d{10}$'),
    email           TEXT UNIQUE NOT NULL CHECK (email ~* '^[^@]+@[^@]+\.[^@]+$'),
    preferred_language supported_language NOT NULL DEFAULT 'en',
    is_guest        BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for login lookups by email or mobile
CREATE INDEX idx_profiles_email ON public.profiles (lower(email));
CREATE INDEX idx_profiles_mobile ON public.profiles (mobile_number);

COMMENT ON TABLE public.profiles IS 'Farmer user profiles extending Supabase Auth. Privacy-first: no raw voice audio stored.';

-- ============================================================================
-- TABLE 2: user_settings
-- Per-user app preferences synced across devices.
-- ============================================================================

CREATE TABLE public.user_settings (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    language          supported_language NOT NULL DEFAULT 'en',
    default_state     TEXT NOT NULL DEFAULT '',
    default_district  TEXT NOT NULL DEFAULT '',
    default_tts_rate  NUMERIC(3,1) NOT NULL DEFAULT 1.0 CHECK (default_tts_rate BETWEEN 0.5 AND 2.0),
    theme             theme_mode NOT NULL DEFAULT 'light',
    text_size         text_size_mode NOT NULL DEFAULT 'normal',
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    
    CONSTRAINT uq_user_settings_user UNIQUE (user_id)
);

COMMENT ON TABLE public.user_settings IS 'Per-user app preferences: language, default location, theme, text size.';

-- ============================================================================
-- TABLE 3: transactions
-- Core business table — stores every confirmed offer evaluation.
-- Uses BIGINT paise columns for decimal-safe currency (matching decimal.js
-- ROUND_HALF_UP in the app).
-- ============================================================================

CREATE TABLE public.transactions (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id                 UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    -- NULL user_id = guest transaction (privacy/guest-first principle)
    
    -- Input fields (what the farmer entered)
    crop                    TEXT NOT NULL CHECK (char_length(crop) BETWEEN 1 AND 100),
    quantity                NUMERIC(18,4) NOT NULL CHECK (quantity > 0),
    quantity_unit           quantity_unit NOT NULL,
    kg_per_local_unit       NUMERIC(12,4),
    offer_price             NUMERIC(18,4) NOT NULL CHECK (offer_price > 0),
    price_unit              price_unit NOT NULL,
    
    -- Calculated outputs (decimal-safe, stored as paise for precision)
    total_kg                NUMERIC(18,4) NOT NULL,
    total_quintals          NUMERIC(18,4) NOT NULL,
    effective_price_per_kg  NUMERIC(14,2) NOT NULL,
    effective_price_per_quintal NUMERIC(14,2) NOT NULL,
    gross_amount_paise      BIGINT NOT NULL,
    gross_amount_formatted  TEXT NOT NULL,
    total_deductions_paise  BIGINT NOT NULL DEFAULT 0,
    net_payment_paise       BIGINT NOT NULL,
    net_payment_formatted   TEXT NOT NULL,
    effective_net_price_per_quintal NUMERIC(14,2) NOT NULL,
    has_sample_deductions   BOOLEAN NOT NULL DEFAULT false,
    
    -- Location context
    state                   TEXT,
    district                TEXT,
    mandi                   TEXT,
    
    -- Language the farmer used
    language                supported_language NOT NULL DEFAULT 'en',
    
    -- Deductions stored as JSONB array
    deductions              JSONB NOT NULL DEFAULT '[]'::jsonb,
    
    -- Mandi comparison snapshot
    mandi_comparison        JSONB,
    
    -- MSP comparison snapshot
    msp_comparison          JSONB,
    
    -- Full analysis result snapshot
    analysis_snapshot       JSONB,
    
    -- Explanation text
    explanation_summary     TEXT,
    explanation_bullets      JSONB,
    
    -- Warnings from calculator
    warnings                JSONB NOT NULL DEFAULT '[]'::jsonb,
    
    -- Timestamps
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    
    -- Soft delete for "Delete My Data" support
    deleted_at              TIMESTAMPTZ
);

-- Performance indexes
CREATE INDEX idx_transactions_user ON public.transactions (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_transactions_created ON public.transactions (created_at DESC);
CREATE INDEX idx_transactions_crop ON public.transactions (lower(crop));
CREATE INDEX idx_transactions_state ON public.transactions (lower(state)) WHERE state IS NOT NULL;
CREATE INDEX idx_transactions_not_deleted ON public.transactions (user_id, created_at DESC) WHERE deleted_at IS NULL;

COMMENT ON TABLE public.transactions IS 'Confirmed offer evaluations with decimal-safe paise amounts. Guest transactions have NULL user_id.';

-- ============================================================================
-- TABLE 4: transaction_deductions
-- Normalized deduction line items for each transaction.
-- ============================================================================

CREATE TABLE public.transaction_deductions (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_id          UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
    label                   TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 120),
    deduction_type          deduction_type NOT NULL,
    rate                    NUMERIC(14,4) NOT NULL CHECK (rate >= 0),
    calculated_amount_paise BIGINT NOT NULL CHECK (calculated_amount_paise >= 0),
    calculated_amount_formatted TEXT NOT NULL,
    is_sample               BOOLEAN NOT NULL DEFAULT false,
    sample_notice           TEXT,
    sort_order              INTEGER NOT NULL DEFAULT 0,
    
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tx_deductions_tx ON public.transaction_deductions (transaction_id);

COMMENT ON TABLE public.transaction_deductions IS 'Itemized deductions for each transaction (commission, hamali, moisture, etc.)';

-- ============================================================================
-- TABLE 5: msp_entries
-- Curated Government of India MSP catalog. Source of truth for MSP lookups.
-- Every entry must have a valid official source URL (Rule 1: zero fabricated prices).
-- ============================================================================

CREATE TABLE public.msp_entries (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    crop                TEXT NOT NULL CHECK (char_length(crop) BETWEEN 1 AND 100),
    variety_note        TEXT,
    season              TEXT NOT NULL CHECK (char_length(season) BETWEEN 1 AND 60),
    marketing_year      TEXT NOT NULL CHECK (char_length(marketing_year) >= 4),
    price_per_quintal   NUMERIC(10,2) NOT NULL CHECK (price_per_quintal > 0),
    notification_title  TEXT NOT NULL,
    source_url          TEXT NOT NULL CHECK (source_url ~ '^https?://'),
    effective_date      DATE NOT NULL,
    last_verified_on    DATE NOT NULL,
    
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    
    -- Composite unique: one entry per crop+season+marketing_year
    CONSTRAINT uq_msp_crop_season UNIQUE (crop, season, marketing_year)
);

CREATE INDEX idx_msp_crop ON public.msp_entries (lower(crop));
CREATE INDEX idx_msp_effective ON public.msp_entries (effective_date DESC);

COMMENT ON TABLE public.msp_entries IS 'Curated official Government of India MSP schedule. Every price must have a valid official source URL.';

-- ============================================================================
-- TABLE 6: mandi_price_cache
-- Server-side cache of Agmarknet mandi prices with provenance tracking.
-- ============================================================================

CREATE TABLE public.mandi_price_cache (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    crop            TEXT NOT NULL,
    state           TEXT NOT NULL,
    district        TEXT,
    mandi           TEXT NOT NULL,
    commodity       TEXT NOT NULL,
    variety         TEXT,
    min_price       NUMERIC(12,2) NOT NULL CHECK (min_price > 0),
    modal_price     NUMERIC(12,2) NOT NULL CHECK (modal_price > 0),
    max_price       NUMERIC(12,2) NOT NULL CHECK (max_price > 0),
    price_unit      TEXT NOT NULL DEFAULT 'INR/quintal',
    
    -- Provenance (Section 5 freshness rules)
    reporting_date  DATE,
    fetched_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    data_status     data_status NOT NULL DEFAULT 'LIVE',
    source          TEXT NOT NULL DEFAULT 'Agmarknet (data.gov.in)',
    source_url      TEXT,
    
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    
    -- Expire old cache entries automatically
    expires_at      TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours')
);

-- Performance indexes for price lookups
CREATE INDEX idx_mandi_cache_lookup ON public.mandi_price_cache (lower(crop), lower(state));
CREATE INDEX idx_mandi_cache_district ON public.mandi_price_cache (lower(crop), lower(state), lower(district)) WHERE district IS NOT NULL;
CREATE INDEX idx_mandi_cache_expires ON public.mandi_price_cache (expires_at);
CREATE INDEX idx_mandi_cache_fetched ON public.mandi_price_cache (fetched_at DESC);

COMMENT ON TABLE public.mandi_price_cache IS 'Server-side cache of Agmarknet mandi prices with Section 5 provenance tracking.';

-- ============================================================================
-- TABLE 7: voice_sessions
-- Audit log for voice interactions. NEVER stores raw audio (privacy rule).
-- ============================================================================

CREATE TABLE public.voice_sessions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    
    -- What was detected
    detected_language supported_language,
    transcript_length INTEGER NOT NULL DEFAULT 0, -- length only, not content
    
    -- Parsing results (non-PII summary)
    crop_detected   TEXT,
    fields_parsed   INTEGER NOT NULL DEFAULT 0,
    missing_fields  INTEGER NOT NULL DEFAULT 0,
    injection_detected BOOLEAN NOT NULL DEFAULT false,
    ready_for_confirmation BOOLEAN NOT NULL DEFAULT false,
    
    -- Linked transaction (if farmer confirmed)
    transaction_id  UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
    
    -- Timing
    stt_provider    TEXT, -- 'browser' or 'cloud'
    duration_ms     INTEGER,
    
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_voice_sessions_user ON public.voice_sessions (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_voice_sessions_tx ON public.voice_sessions (transaction_id) WHERE transaction_id IS NOT NULL;
CREATE INDEX idx_voice_sessions_created ON public.voice_sessions (created_at DESC);

COMMENT ON TABLE public.voice_sessions IS 'Voice interaction audit log. No raw audio or transcript text stored (privacy-first).';

-- ============================================================================
-- TABLE 8: feedback
-- Farmer feedback and ratings on evaluations.
-- ============================================================================

CREATE TABLE public.feedback (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    transaction_id  UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
    
    rating          INTEGER CHECK (rating BETWEEN 1 AND 5),
    comment         TEXT CHECK (char_length(comment) <= 500),
    category        TEXT CHECK (category IN ('accuracy', 'usefulness', 'ease_of_use', 'voice', 'other')),
    
    language        supported_language NOT NULL DEFAULT 'en',
    
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_feedback_user ON public.feedback (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_feedback_tx ON public.feedback (transaction_id) WHERE transaction_id IS NOT NULL;

COMMENT ON TABLE public.feedback IS 'Farmer feedback and ratings on offer evaluations.';

-- ============================================================================
-- TABLE 9: crop_dictionary
-- Canonical crop names with multilingual aliases for parser matching.
-- ============================================================================

CREATE TABLE public.crop_dictionary (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    canonical       TEXT NOT NULL UNIQUE CHECK (char_length(canonical) BETWEEN 1 AND 100),
    aliases_en      TEXT[] NOT NULL DEFAULT '{}',
    aliases_te      TEXT[] NOT NULL DEFAULT '{}',
    aliases_hi      TEXT[] NOT NULL DEFAULT '{}',
    agmarknet_names TEXT[] NOT NULL DEFAULT '{}',
    
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_crop_dict_canonical ON public.crop_dictionary (lower(canonical));

COMMENT ON TABLE public.crop_dictionary IS 'Canonical crop names with multilingual aliases for fuzzy parser matching.';

-- ============================================================================
-- AUTOMATIC updated_at TRIGGER
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER set_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_user_settings_updated_at
    BEFORE UPDATE ON public.user_settings
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_msp_entries_updated_at
    BEFORE UPDATE ON public.msp_entries
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_crop_dictionary_updated_at
    BEFORE UPDATE ON public.crop_dictionary
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- AUTO-CREATE PROFILE + SETTINGS ON SIGNUP
-- Triggered when a new user signs up via Supabase Auth.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, mobile_number, email, preferred_language)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', 'Farmer'),
        COALESCE(NEW.raw_user_meta_data->>'mobile_number', '0000000000'),
        COALESCE(NEW.email, ''),
        COALESCE(
            (NEW.raw_user_meta_data->>'preferred_language')::public.supported_language,
            'en'
        )
    );
    
    INSERT INTO public.user_settings (user_id)
    VALUES (NEW.id);
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, PUBLIC;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Privacy-first: users see only their own data.
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_deductions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voice_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.msp_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mandi_price_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crop_dictionary ENABLE ROW LEVEL SECURITY;

-- profiles: users can read/update only their own profile
CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING ((select auth.uid()) = id)
    WITH CHECK ((select auth.uid()) = id);

-- user_settings: users can CRUD only their own settings
CREATE POLICY "Users can view own settings"
    ON public.user_settings FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can update own settings"
    ON public.user_settings FOR UPDATE
    TO authenticated
    USING ((select auth.uid()) = user_id)
    WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can insert own settings"
    ON public.user_settings FOR INSERT
    TO authenticated
    WITH CHECK ((select auth.uid()) = user_id);

-- transactions: authenticated users see & manage their own; server handles guest rows via service_role
CREATE POLICY "Users can view own transactions"
    ON public.transactions FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can insert own transactions"
    ON public.transactions FOR INSERT
    TO authenticated
    WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can soft-delete own transactions"
    ON public.transactions FOR UPDATE
    TO authenticated
    USING ((select auth.uid()) = user_id)
    WITH CHECK ((select auth.uid()) = user_id);

-- transaction_deductions: via parent transaction ownership
CREATE POLICY "Users can view own transaction deductions"
    ON public.transaction_deductions FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.transactions t
            WHERE t.id = transaction_id AND t.user_id = (select auth.uid())
        )
    );

CREATE POLICY "Users can insert own transaction deductions"
    ON public.transaction_deductions FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.transactions t
            WHERE t.id = transaction_id AND t.user_id = (select auth.uid())
        )
    );

-- voice_sessions: users see & insert own only
CREATE POLICY "Users can view own voice sessions"
    ON public.voice_sessions FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can insert voice sessions"
    ON public.voice_sessions FOR INSERT
    TO authenticated
    WITH CHECK ((select auth.uid()) = user_id);

-- feedback: users see & insert own only
CREATE POLICY "Users can view own feedback"
    ON public.feedback FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can insert feedback"
    ON public.feedback FOR INSERT
    TO authenticated
    WITH CHECK ((select auth.uid()) = user_id);

-- msp_entries: public read (reference data), no user writes
CREATE POLICY "Anyone can read MSP entries"
    ON public.msp_entries FOR SELECT
    TO anon, authenticated
    USING (true);

-- mandi_price_cache: public read (reference data), no user writes
CREATE POLICY "Anyone can read mandi price cache"
    ON public.mandi_price_cache FOR SELECT
    TO anon, authenticated
    USING (true);

-- crop_dictionary: public read
CREATE POLICY "Anyone can read crop dictionary"
    ON public.crop_dictionary FOR SELECT
    TO anon, authenticated
    USING (true);

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to get user's transaction history (most recent first)
CREATE OR REPLACE FUNCTION public.get_user_transactions(
    p_user_id UUID,
    p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
    id UUID,
    crop TEXT,
    quantity NUMERIC,
    quantity_unit public.quantity_unit,
    net_payment_formatted TEXT,
    gross_amount_formatted TEXT,
    state TEXT,
    district TEXT,
    language public.supported_language,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        t.id, t.crop, t.quantity, t.quantity_unit,
        t.net_payment_formatted, t.gross_amount_formatted,
        t.state, t.district, t.language, t.created_at
    FROM public.transactions t
    WHERE t.user_id = p_user_id
      AND t.deleted_at IS NULL
    ORDER BY t.created_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public;

-- Function to soft-delete all user data (Delete My Data)
CREATE OR REPLACE FUNCTION public.delete_my_data(p_user_id UUID)
RETURNS VOID AS $$
BEGIN
    IF current_user IN ('anon', 'authenticated') AND (select auth.uid()) IS DISTINCT FROM p_user_id THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    -- Soft-delete transactions
    UPDATE public.transactions
    SET deleted_at = now()
    WHERE user_id = p_user_id AND deleted_at IS NULL;
    
    -- Delete feedback
    DELETE FROM public.feedback WHERE user_id = p_user_id;
    
    -- Delete voice sessions
    DELETE FROM public.voice_sessions WHERE user_id = p_user_id;
    
    -- Reset settings to defaults
    UPDATE public.user_settings
    SET language = 'en',
        default_state = '',
        default_district = '',
        default_tts_rate = 1.0,
        theme = 'light',
        text_size = 'normal',
        updated_at = now()
    WHERE user_id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.delete_my_data(UUID) FROM anon;

-- Function to clean expired mandi price cache
CREATE OR REPLACE FUNCTION public.cleanup_expired_mandi_cache()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM public.mandi_price_cache
    WHERE expires_at < now();
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.cleanup_expired_mandi_cache() FROM anon, authenticated;
