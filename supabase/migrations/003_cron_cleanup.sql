-- ============================================================================
-- AGROVIA / MandiMitra-AI — Scheduled Cleanup Jobs
-- Migration: 003_cron_cleanup
-- Sets up pg_cron jobs for cache expiry and data hygiene.
-- NOTE: pg_cron must be enabled in your Supabase project (Dashboard > Database > Extensions)
-- ============================================================================

-- Enable pg_cron extension (if available on your Supabase plan)
-- CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Clean expired mandi price cache every hour
-- SELECT cron.schedule(
--     'cleanup-expired-mandi-cache',
--     '0 * * * *',          -- every hour at :00
--     $$SELECT public.cleanup_expired_mandi_cache()$$
-- );

-- Hard-delete soft-deleted transactions older than 30 days (GDPR/privacy)
-- SELECT cron.schedule(
--     'purge-deleted-transactions',
--     '0 3 * * *',          -- daily at 3:00 AM UTC
--     $$DELETE FROM public.transactions WHERE deleted_at IS NOT NULL AND deleted_at < now() - interval '30 days'$$
-- );

-- NOTE: Uncomment the cron jobs above after enabling pg_cron extension.
-- For Supabase free tier, you can run cleanup_expired_mandi_cache() manually
-- or call it from your server on a schedule.
