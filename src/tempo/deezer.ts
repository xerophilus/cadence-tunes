import type { AudioFeatures, SpotifyTrack } from '../spotify/types';
import { NULL_AUDIO_FEATURES, type TempoProvider } from './provider';

/**
 * Deezer tempo provider — mature catalog, BPM generally accurate within a few
 * BPM, matched precisely by ISRC (`/track/isrc:<ISRC>`). Returns ONLY tempo
 * (Deezer doesn't expose energy/valence/danceability), so it's a tempo source /
 * cross-check, not a full replacement. Requires the track's ISRC.
 *
 * Deezer returns `{ error: {...} }` on miss and `bpm: 0` when unknown — both map
 * to a null tempo. Failures degrade to all-null (never throw).
 */

const BASE = 'https://api.deezer.com';

type FetchLike = typeof fetch;

export class DeezerTempoProvider implements TempoProvider {
  readonly name = 'deezer';

  constructor(private readonly fetchImpl: FetchLike = fetch) {}

  async getAudioFeatures(track: SpotifyTrack): Promise<AudioFeatures> {
    if (!track.isrc) return { ...NULL_AUDIO_FEATURES };
    try {
      const res = await this.fetchImpl(
        `${BASE}/track/isrc:${encodeURIComponent(track.isrc)}`,
      );
      if (!res.ok) return { ...NULL_AUDIO_FEATURES };
      return mapDeezerTrack(await res.json());
    } catch {
      return { ...NULL_AUDIO_FEATURES };
    }
  }
}

/** Map a Deezer track payload to AudioFeatures (tempo only). */
export function mapDeezerTrack(json: unknown): AudioFeatures {
  const nulls: AudioFeatures = { ...NULL_AUDIO_FEATURES };
  if (!json || typeof json !== 'object') return nulls;
  const obj = json as Record<string, unknown>;
  if ('error' in obj) return nulls; // not found / API error
  const bpm = obj.bpm;
  // Deezer uses 0 (or missing) to mean "unknown".
  if (typeof bpm !== 'number' || Number.isNaN(bpm) || bpm <= 0) return nulls;
  return { ...nulls, tempoBpm: bpm };
}
