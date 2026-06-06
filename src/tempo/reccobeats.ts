import type { AudioFeatures, SpotifyTrack } from '../spotify/types';
import { NULL_AUDIO_FEATURES, type TempoProvider } from './provider';

/**
 * ReccoBeats tempo/feature provider — the closest drop-in for Spotify's
 * deprecated `audio-features`. It keys off the Spotify track ID we already store
 * (no audio upload) and returns the same feature set (tempo/energy/valence/
 * danceability), so it can fill ALL of Phase 0's null columns.
 *
 * Two-step lookup:
 *   1. GET /v1/track?ids=<spotifyId>   → resolve the ReccoBeats track id
 *   2. GET /v1/track/<reccoId>/audio-features
 *
 * Network/parse failures degrade to all-null (never throw) so a single miss
 * doesn't abort a batch backfill.
 *
 * NOTE: ReccoBeats' exact JSON envelope isn't 100% pinned from docs, so the
 * extractors below are defensive (accept a few shapes). Confirm against a live
 * response on first run and tighten if needed — the parsing is isolated + tested.
 */

const BASE = 'https://api.reccobeats.com/v1';

type FetchLike = typeof fetch;

export class ReccoBeatsTempoProvider implements TempoProvider {
  readonly name = 'reccobeats';

  constructor(private readonly fetchImpl: FetchLike = fetch) {}

  async getAudioFeatures(track: SpotifyTrack): Promise<AudioFeatures> {
    try {
      const reccoId = await this.resolveReccoId(track.id);
      if (!reccoId) return { ...NULL_AUDIO_FEATURES };

      const res = await this.fetchImpl(`${BASE}/track/${reccoId}/audio-features`);
      if (!res.ok) return { ...NULL_AUDIO_FEATURES };
      return mapReccoBeatsAudioFeatures(await res.json());
    } catch {
      return { ...NULL_AUDIO_FEATURES };
    }
  }

  private async resolveReccoId(spotifyTrackId: string): Promise<string | null> {
    const res = await this.fetchImpl(
      `${BASE}/track?ids=${encodeURIComponent(spotifyTrackId)}`,
    );
    if (!res.ok) return null;
    return extractReccoId(await res.json());
  }
}

/** Pull the ReccoBeats track id out of the `?ids=` response (tolerant of shape). */
export function extractReccoId(json: unknown): string | null {
  if (!json || typeof json !== 'object') return null;
  const obj = json as Record<string, unknown>;
  // Common shapes: { content: [ { id } ] } | [ { id } ] | { id }
  const list = Array.isArray(obj) ? obj : Array.isArray(obj.content) ? obj.content : null;
  const first = list ? list[0] : obj;
  if (!first || typeof first !== 'object') return null;
  const id = (first as Record<string, unknown>).id;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && !Number.isNaN(v) ? v : null);

/** Map a ReccoBeats audio-features payload to our AudioFeatures. */
export function mapReccoBeatsAudioFeatures(json: unknown): AudioFeatures {
  if (!json || typeof json !== 'object') return { ...NULL_AUDIO_FEATURES };
  const f = json as Record<string, unknown>;
  return {
    tempoBpm: num(f.tempo),
    energy: num(f.energy),
    valence: num(f.valence),
    danceability: num(f.danceability),
  };
}
