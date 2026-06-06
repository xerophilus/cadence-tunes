import type { AudioFeatures, SpotifyTrack } from '../spotify/types';

/**
 * Source of track tempo/energy/valence/danceability.
 *
 * Spotify's `audio-features` endpoint is unavailable to this app (deprecated
 * 2024-11-27 for new dev-mode apps → 403), so tempo must come from elsewhere.
 * Phase 0 ships a null provider that returns all-null features; the schema keeps
 * the columns so a real provider (e.g. a licensed BPM dataset, an on-device
 * estimator, or a manual catalog) can backfill `tracks` later without migration.
 */
export interface TempoProvider {
  readonly name: string;
  getAudioFeatures(track: SpotifyTrack): Promise<AudioFeatures>;
}

export const NULL_AUDIO_FEATURES: AudioFeatures = {
  tempoBpm: null,
  energy: null,
  valence: null,
  danceability: null,
};

/** Default Phase 0 provider: records exposures now, tempo gets backfilled later. */
export class NullTempoProvider implements TempoProvider {
  readonly name = 'null';
  async getAudioFeatures(_track: SpotifyTrack): Promise<AudioFeatures> {
    return { ...NULL_AUDIO_FEATURES };
  }
}

export const defaultTempoProvider: TempoProvider = new NullTempoProvider();
