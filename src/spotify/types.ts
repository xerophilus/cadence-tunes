// Types describing the Spotify data Phase 0 consumes.
//
// We deliberately keep these narrow: only the fields the alignment + persistence
// layers actually use. The raw Web API responses are mapped into these shapes in
// `src/spotify/api.ts` so the rest of the app never touches Spotify's payload form.

export interface SpotifyTrack {
  id: string;
  name: string;
  /** Primary artist name (Spotify returns an array; we join/first it on ingest). */
  artist: string;
  durationMs: number;
  /**
   * ISRC (International Standard Recording Code) from `external_ids.isrc`, when
   * present. This is the gold-standard cross-service key — used to look the track
   * up on Deezer (and others) for tempo backfill. Null when Spotify omits it.
   */
  isrc: string | null;
}

export interface RecentlyPlayedItem {
  track: SpotifyTrack;
  /**
   * ISO-8601 timestamp from `recently-played`.
   *
   * Phase 0 treats this as the time the track *finished / was registered as
   * played* (per spec), NOT when it started. Start times are reconstructed in
   * `src/alignment/reconstructPlays.ts`. If on-device testing shows `played_at`
   * is actually a start time, flip `PLAYED_AT_IS_FINISH_TIME` in that module.
   */
  playedAt: string;
}

/**
 * Audio features (tempo/energy/valence/danceability).
 *
 * NOTE: Spotify deprecated the `audio-features` endpoint on 2024-11-27 for any
 * app without a pre-existing extended-quota grant. A new development-mode app
 * (this one) receives HTTP 403. These therefore arrive as `null` in Phase 0 and
 * are populated via a pluggable `TempoProvider` (see `src/tempo/`). The columns
 * remain in the schema because Phase 2 needs them.
 */
export interface AudioFeatures {
  tempoBpm: number | null;
  energy: number | null;
  valence: number | null;
  danceability: number | null;
}
