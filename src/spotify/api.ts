import type { AudioFeatures, RecentlyPlayedItem, SpotifyTrack } from './types';
import { getValidAccessToken } from './auth';

const BASE = 'https://api.spotify.com/v1';

/** Shape of the bits of `recently-played` we read. */
interface RawRecentlyPlayed {
  items: Array<{
    played_at: string;
    track: {
      id: string;
      name: string;
      duration_ms: number;
      artists: Array<{ name: string }>;
      external_ids?: { isrc?: string };
    };
  }>;
}

async function spotifyGet<T>(path: string): Promise<T> {
  const token = await getValidAccessToken();
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new SpotifyApiError(res.status, `GET ${path} → ${res.status}: ${body}`);
  }
  return (await res.json()) as T;
}

export class SpotifyApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'SpotifyApiError';
  }
}

/**
 * Fetch recently played tracks (max 50 — the API hard cap). Pass `afterMs` to
 * only get plays after a cursor time. Returns items mapped to our narrow shape.
 *
 * Caveat surfaced to callers: this endpoint only retains the last 50 plays, so a
 * long workout with many short tracks should be synced reasonably soon after.
 */
export async function getRecentlyPlayed(
  afterMs?: number,
): Promise<RecentlyPlayedItem[]> {
  const params = new URLSearchParams({ limit: '50' });
  if (afterMs) params.set('after', String(afterMs));
  const raw = await spotifyGet<RawRecentlyPlayed>(
    `/me/player/recently-played?${params.toString()}`,
  );
  return raw.items.map((i) => ({
    playedAt: i.played_at,
    track: {
      id: i.track.id,
      name: i.track.name,
      artist: i.track.artists.map((a) => a.name).join(', '),
      durationMs: i.track.duration_ms,
      isrc: i.track.external_ids?.isrc ?? null,
    },
  }));
}

/**
 * Audio features. Spotify deprecated this endpoint (2024-11-27) for new dev-mode
 * apps, which return 403. We therefore swallow 403/404 and return all-null so the
 * sync pipeline never fails on tempo — exposures still get banked, tempo is
 * backfilled later via a `TempoProvider`. Any other error propagates.
 */
export async function getAudioFeatures(
  _track: SpotifyTrack,
): Promise<AudioFeatures> {
  const nulls: AudioFeatures = {
    tempoBpm: null,
    energy: null,
    valence: null,
    danceability: null,
  };
  try {
    const raw = await spotifyGet<{
      tempo: number;
      energy: number;
      valence: number;
      danceability: number;
    }>(`/audio-features/${_track.id}`);
    return {
      tempoBpm: raw.tempo,
      energy: raw.energy,
      valence: raw.valence,
      danceability: raw.danceability,
    };
  } catch (err) {
    if (err instanceof SpotifyApiError && (err.status === 403 || err.status === 404)) {
      return nulls; // expected: endpoint unavailable to this app
    }
    throw err;
  }
}
