import type { AudioFeatures, SpotifyTrack } from '../spotify/types';
import type { TempoProvider } from './provider';

/** A track in the catalog still missing tempo data. */
export interface TrackToBackfill {
  spotifyTrackId: string;
  isrc: string | null;
  trackName: string | null;
  artist: string | null;
}

/**
 * Data-access boundary for the backfill, so the orchestration is unit-testable
 * without a live Supabase. The Supabase-backed implementation lives in
 * `supabaseStore.ts` (kept separate to keep this module free of native imports).
 */
export interface TrackFeatureStore {
  /** Tracks with `tempo_bpm is null`, most-played first. */
  listTracksMissingTempo(limit: number): Promise<TrackToBackfill[]>;
  /** Persist resolved features to the catalog (and dependent segments). */
  saveTrackFeatures(spotifyTrackId: string, features: AudioFeatures): Promise<void>;
}

export interface BackfillSummary {
  processed: number;
  filled: number;
  missed: number;
}

export interface BackfillOptions {
  limit?: number;
}

/**
 * Walk the catalog's tempo-less tracks (most-played first) and fill them via the
 * provider. A track is only written when a tempo was found; misses are counted
 * and left for a later run (e.g. once a provider adds the track).
 *
 * This is the recommended async path — run it from a dev action in-app or as a
 * Supabase edge function. It does NOT run inline during workout sync.
 */
export async function backfillTrackFeatures(
  store: TrackFeatureStore,
  provider: TempoProvider,
  options: BackfillOptions = {},
): Promise<BackfillSummary> {
  const limit = options.limit ?? 100;
  const candidates = await store.listTracksMissingTempo(limit);

  let filled = 0;
  let missed = 0;
  for (const c of candidates) {
    const track: SpotifyTrack = {
      id: c.spotifyTrackId,
      name: c.trackName ?? '',
      artist: c.artist ?? '',
      durationMs: 0,
      isrc: c.isrc,
    };
    const features = await provider.getAudioFeatures(track);
    if (features.tempoBpm != null) {
      await store.saveTrackFeatures(c.spotifyTrackId, features);
      filled += 1;
    } else {
      missed += 1;
    }
  }

  return { processed: candidates.length, filled, missed };
}
