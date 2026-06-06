import type { RecentlyPlayedItem } from '../spotify/types';
import type { ReconstructedPlay } from './types';

/**
 * Phase 0 assumes `played_at` is the time a track FINISHED / was registered as
 * played. Start times are derived by subtracting the (actual) play duration.
 * If device testing proves `played_at` is a start time, set this to `false` and
 * adjust the reconstruction accordingly.
 */
export const PLAYED_AT_IS_FINISH_TIME = true;

/**
 * Slack (ms) allowed before we call a track "skipped". Absorbs registration
 * jitter and minor pauses so a near-complete play isn't mislabelled.
 */
export const DEFAULT_SKIP_TOLERANCE_MS = 5_000;

/**
 * Reconstruct per-track start times from Spotify `recently-played`.
 *
 * Model (continuous-playback): each track starts when the previous one ends, so
 * the gap between two consecutive finish times (`played_at`) equals the *actual*
 * play duration of the LATER track. Therefore:
 *
 *   - gap >= duration - tolerance  → track played in full;
 *                                    start = finish - duration (any extra gap is
 *                                    idle/pause time before it started).
 *   - gap <  duration - tolerance  → track was skipped;
 *                                    actualPlay = gap, start = previous finish.
 *
 * The very first item has no predecessor to bound it, so we assume a full play
 * as a best effort. Pass the ENTIRE recently-played list (not just the workout
 * window) so even the first in-window track has a predecessor for the gap calc;
 * windowing happens later in `buildSegments`.
 *
 * NOTE ON THE SPEC: the spec's heuristic attributes a skip to track `n-1` using
 * `duration[n-1]`. Physically the gap between finishes bounds the *later* track,
 * so we attribute the skip to `n` using `duration[n]`. Same boundaries detected,
 * correct track labelled. This is the deliberate "get it right" deviation.
 */
export function reconstructPlays(
  items: RecentlyPlayedItem[],
  toleranceMs: number = DEFAULT_SKIP_TOLERANCE_MS,
): ReconstructedPlay[] {
  // Chronological ascending. recently-played comes newest-first; normalize here.
  const sorted = [...items].sort(
    (a, b) => Date.parse(a.playedAt) - Date.parse(b.playedAt),
  );

  const plays: ReconstructedPlay[] = [];
  let prevFinishMs: number | null = null;
  for (const item of sorted) {
    const finishMs = Date.parse(item.playedAt);
    const durationMs = item.track.durationMs;

    let actualPlayMs: number;
    let playedFull: boolean;

    if (prevFinishMs === null) {
      // No predecessor to bound playback — assume full play (best effort).
      actualPlayMs = durationMs;
      playedFull = true;
    } else {
      const gapMs = finishMs - prevFinishMs;
      if (gapMs < durationMs - toleranceMs) {
        actualPlayMs = Math.max(0, gapMs); // skipped: played only until next registration
        playedFull = false;
      } else {
        actualPlayMs = durationMs; // full play; pre-gap (if any) is idle time
        playedFull = true;
      }
    }

    plays.push({
      track: item.track,
      start: new Date(finishMs - actualPlayMs),
      end: new Date(finishMs),
      actualPlayMs,
      playedFull,
    });
    prevFinishMs = finishMs;
  }
  return plays;
}
