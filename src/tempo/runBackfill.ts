import { backfillTrackFeatures, type BackfillSummary } from './backfill';
import { createDefaultBackfillProvider } from './composite';
import { SupabaseTrackFeatureStore } from './supabaseStore';

/**
 * Convenience entry point: backfill tempo/features for the most-played tracks
 * still missing tempo, using the default ReccoBeats+Deezer composite provider.
 *
 * Safe to call from a dev action in-app, or to lift into a Supabase edge function
 * (swap the store's client for a service-role client there). Not run inline during
 * workout sync.
 */
export async function runTempoBackfill(limit = 100): Promise<BackfillSummary> {
  const store = new SupabaseTrackFeatureStore();
  const provider = createDefaultBackfillProvider();
  return backfillTrackFeatures(store, provider, { limit });
}
