import type { AudioFeatures, SpotifyTrack } from '../spotify/types';
import { NULL_AUDIO_FEATURES, type TempoProvider } from './provider';
import { ReccoBeatsTempoProvider } from './reccobeats';
import { DeezerTempoProvider } from './deezer';

/** Fractional tolerance for calling two tempos an octave apart (2× / ½×). */
export const OCTAVE_TOLERANCE = 0.15;

/**
 * Reconcile a primary tempo against an independent fallback.
 *
 * - Either null → take the other.
 * - Both present and ~2× apart → octave error (the classic BPM-detection bug);
 *   trust the independent `fallback` source.
 * - Otherwise keep `primary`.
 */
export function reconcileTempo(
  primary: number | null,
  fallback: number | null,
): number | null {
  if (primary == null) return fallback;
  if (fallback == null) return primary;
  const hi = Math.max(primary, fallback);
  const lo = Math.min(primary, fallback);
  if (lo > 0 && Math.abs(hi / lo - 2) <= OCTAVE_TOLERANCE) return fallback;
  return primary;
}

/**
 * Merge features from several providers (in priority order): tempo is folded
 * through `reconcileTempo` (earlier provider = primary), every other field takes
 * the first non-null value.
 */
export function mergeAudioFeatures(results: AudioFeatures[]): AudioFeatures {
  return results.reduce<AudioFeatures>(
    (acc, f) => ({
      tempoBpm: reconcileTempo(acc.tempoBpm, f.tempoBpm),
      energy: acc.energy ?? f.energy,
      valence: acc.valence ?? f.valence,
      danceability: acc.danceability ?? f.danceability,
    }),
    { ...NULL_AUDIO_FEATURES },
  );
}

/**
 * Queries every provider and merges the results. Used for the batch backfill,
 * NOT inline during sync (keeps sync fast and respects provider rate limits).
 */
export class CompositeTempoProvider implements TempoProvider {
  readonly name: string;

  constructor(private readonly providers: TempoProvider[]) {
    this.name = `composite(${providers.map((p) => p.name).join('+')})`;
  }

  async getAudioFeatures(track: SpotifyTrack): Promise<AudioFeatures> {
    const results = await Promise.all(
      this.providers.map((p) =>
        p.getAudioFeatures(track).catch(() => ({ ...NULL_AUDIO_FEATURES })),
      ),
    );
    return mergeAudioFeatures(results);
  }
}

/**
 * The recommended Phase 1 backfill provider: ReccoBeats fills all four columns
 * (keyed by Spotify ID); Deezer cross-checks / supplies tempo by ISRC.
 */
export function createDefaultBackfillProvider(): CompositeTempoProvider {
  return new CompositeTempoProvider([
    new ReccoBeatsTempoProvider(),
    new DeezerTempoProvider(),
  ]);
}
