import type { AudioFeatures } from '../spotify/types';
import { supabase } from '../supabase/client';
import type { TrackFeatureStore, TrackToBackfill } from './backfill';

/**
 * Supabase-backed `TrackFeatureStore`. Kept apart from `backfill.ts` so that
 * module (and its tests) stay free of the React Native Supabase client.
 *
 * `saveTrackFeatures` updates the `tracks` catalog and back-fills any existing
 * `song_segments` rows for that track whose `tempo_bpm` is still null, so already
 * banked segments gain tempo too.
 */
export class SupabaseTrackFeatureStore implements TrackFeatureStore {
  async listTracksMissingTempo(limit: number): Promise<TrackToBackfill[]> {
    const { data, error } = await supabase
      .from('tracks')
      .select('spotify_track_id, isrc, track_name, artist')
      .is('tempo_bpm', null)
      .order('exposure_count', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []).map((t) => ({
      spotifyTrackId: t.spotify_track_id,
      isrc: t.isrc,
      trackName: t.track_name,
      artist: t.artist,
    }));
  }

  async saveTrackFeatures(
    spotifyTrackId: string,
    features: AudioFeatures,
  ): Promise<void> {
    const patch = {
      tempo_bpm: features.tempoBpm,
      energy: features.energy,
      valence: features.valence,
      danceability: features.danceability,
      updated_at: new Date().toISOString(),
    };

    const { error: trackErr } = await supabase
      .from('tracks')
      .update(patch)
      .eq('spotify_track_id', spotifyTrackId);
    if (trackErr) throw trackErr;

    // Backfill already-stored segments for this track that lack tempo.
    const { error: segErr } = await supabase
      .from('song_segments')
      .update({
        tempo_bpm: features.tempoBpm,
        energy: features.energy,
        valence: features.valence,
        danceability: features.danceability,
      })
      .eq('spotify_track_id', spotifyTrackId)
      .is('tempo_bpm', null);
    if (segErr) throw segErr;
  }
}
