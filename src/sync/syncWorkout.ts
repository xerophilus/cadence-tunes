import { buildSegments, reconstructPlays } from '../alignment';
import { getStreamsForWindow } from '../healthkit/client';
import type { HealthKitWorkout } from '../healthkit/types';
import { getRecentlyPlayed } from '../spotify/api';
import type { AudioFeatures } from '../spotify/types';
import { persistWorkout, type PersistResult } from '../supabase/repository';
import { DEFAULT_WINDOW_BUFFER_MS } from '../alignment/segment';
import { defaultTempoProvider, type TempoProvider } from '../tempo/provider';

export interface SyncOptions {
  tempoProvider?: TempoProvider;
  windowBufferMs?: number;
}

/**
 * The Phase 0 pipeline for one workout:
 *
 *   1. Dedupe early — skip if already synced (cheap network savings).
 *   2. Pull Spotify recently-played and reconstruct true play start times.
 *   3. Pull HealthKit streams for the workout window.
 *   4. Align: slice plays into per-song segments with granular samples.
 *   5. Resolve audio features (null in Phase 0; pluggable provider).
 *   6. Persist workout + segments + samples + track exposures.
 *
 * Returns the persist result (including `alreadySynced`) so the UI can report it.
 */
export async function syncWorkout(
  userId: string,
  workout: HealthKitWorkout,
  options: SyncOptions = {},
): Promise<PersistResult> {
  const tempoProvider = options.tempoProvider ?? defaultTempoProvider;
  const bufferMs = options.windowBufferMs ?? DEFAULT_WINDOW_BUFFER_MS;
  const { startDate, endDate } = workout.window;

  // 2. Reconstruct plays over the FULL recently-played list (no `after` cursor),
  // so the first in-window track still has a predecessor for the skip/gap calc.
  // Window-filtering happens later in buildSegments.
  const recent = await getRecentlyPlayed();
  const plays = reconstructPlays(recent);

  // 3. HealthKit streams for the window (small buffer so edge songs get samples).
  const streams = await getStreamsForWindow(
    new Date(startDate.getTime() - bufferMs),
    new Date(endDate.getTime() + bufferMs),
  );

  // 4. Align into per-song segments.
  const segments = buildSegments(plays, workout.window, streams, bufferMs);

  // 5. Resolve audio features per unique track via the pluggable provider
  // (cached within this sync). Phase 0's default provider returns nulls — see
  // the Spotify audio-features deprecation note in the README. We deliberately
  // do NOT hit Spotify's audio-features endpoint here (guaranteed 403).
  const featuresByTrack = new Map<string, AudioFeatures>();
  const persistable: { segment: (typeof segments)[number]; features: AudioFeatures }[] = [];
  for (const segment of segments) {
    let features = featuresByTrack.get(segment.track.id);
    if (!features) {
      features = await tempoProvider.getAudioFeatures(segment.track);
      featuresByTrack.set(segment.track.id, features);
    }
    persistable.push({ segment, features });
  }

  // 6. Persist (dedupe enforced inside).
  return persistWorkout(userId, workout, persistable);
}
