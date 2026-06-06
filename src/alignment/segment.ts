import type {
  HealthKitStreams,
  QuantitySample,
  ReconstructedPlay,
  SegmentSampleRow,
  SongSegment,
  WorkoutWindow,
} from './types';

/** Buffer (ms) added on each side of the workout window when matching plays. */
export const DEFAULT_WINDOW_BUFFER_MS = 2 * 60_000; // ±2 min

/**
 * Keep only plays that overlap the workout window (± buffer). A play overlaps if
 * it starts before the window ends and ends after the window starts.
 */
export function filterPlaysToWindow(
  plays: ReconstructedPlay[],
  window: WorkoutWindow,
  bufferMs: number = DEFAULT_WINDOW_BUFFER_MS,
): ReconstructedPlay[] {
  const lo = window.startDate.getTime() - bufferMs;
  const hi = window.endDate.getTime() + bufferMs;
  return plays.filter((p) => p.start.getTime() < hi && p.end.getTime() > lo);
}

/**
 * Downsample one stream to ~1Hz within [startMs, endMs]: bucket samples by whole
 * second-offset and average each bucket. Returns offsetSec → mean value.
 */
function downsampleStream(
  samples: QuantitySample[],
  startMs: number,
  endMs: number,
): Map<number, number> {
  const buckets = new Map<number, { sum: number; count: number }>();
  for (const s of samples) {
    const t = s.startDate.getTime();
    if (t < startMs || t > endMs) continue;
    const offsetSec = Math.floor((t - startMs) / 1000);
    const b = buckets.get(offsetSec);
    if (b) {
      b.sum += s.value;
      b.count += 1;
    } else {
      buckets.set(offsetSec, { sum: s.value, count: 1 });
    }
  }
  const out = new Map<number, number>();
  for (const [offsetSec, { sum, count }] of buckets) out.set(offsetSec, sum / count);
  return out;
}

/**
 * Build the per-second aligned rows for one segment by downsampling each stream
 * and unioning their second-offsets (a second may have HR but no cadence, etc.).
 */
export function buildSegmentSamples(
  segmentStart: Date,
  segmentEnd: Date,
  streams: HealthKitStreams,
): SegmentSampleRow[] {
  const startMs = segmentStart.getTime();
  const endMs = segmentEnd.getTime();

  const hr = downsampleStream(streams.heartRate, startMs, endMs);
  const speed = downsampleStream(streams.speed, startMs, endMs);
  const cadence = downsampleStream(streams.cadence, startMs, endMs);

  const offsets = new Set<number>([...hr.keys(), ...speed.keys(), ...cadence.keys()]);
  return [...offsets]
    .sort((a, b) => a - b)
    .map((offsetSec) => ({
      offsetSec,
      heartRate: hr.get(offsetSec) ?? null,
      speedMps: speed.get(offsetSec) ?? null,
      cadenceSpm: cadence.get(offsetSec) ?? null,
    }));
}

/**
 * The full Phase 0 alignment: window-filter reconstructed plays, then slice each
 * stream into per-song segments with position-in-workout and granular samples.
 */
export function buildSegments(
  plays: ReconstructedPlay[],
  window: WorkoutWindow,
  streams: HealthKitStreams,
  bufferMs: number = DEFAULT_WINDOW_BUFFER_MS,
): SongSegment[] {
  const workoutStartMs = window.startDate.getTime();
  return filterPlaysToWindow(plays, window, bufferMs).map((p) => ({
    track: p.track,
    segmentStart: p.start,
    segmentEnd: p.end,
    playedFull: p.playedFull,
    // Clamp at 0: a song that began before the workout has elapsed 0; the exact
    // start is preserved in segmentStart.
    workoutElapsedSecAtStart: Math.max(
      0,
      Math.round((p.start.getTime() - workoutStartMs) / 1000),
    ),
    samples: buildSegmentSamples(p.start, p.end, streams),
  }));
}
