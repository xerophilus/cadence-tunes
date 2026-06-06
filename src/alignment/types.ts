import type { SpotifyTrack } from '../spotify/types';

/** A single HealthKit quantity sample reduced to (time, value). */
export interface QuantitySample {
  /** Sample timestamp. */
  startDate: Date;
  value: number;
}

/** The three HealthKit streams Phase 0 slices per song. */
export interface HealthKitStreams {
  heartRate: QuantitySample[]; // bpm
  speed: QuantitySample[]; // m/s
  cadence: QuantitySample[]; // steps/min (derived; may be empty — see healthkit/client)
}

/** The workout time window, from HealthKit `startDate`/`endDate`. */
export interface WorkoutWindow {
  startDate: Date;
  endDate: Date;
}

/** A track play with start/end reconstructed from `played_at` + `duration_ms`. */
export interface ReconstructedPlay {
  track: SpotifyTrack;
  /** Reconstructed start time. */
  start: Date;
  /** End time (== `played_at`, the finish/registration time). */
  end: Date;
  /** Milliseconds the track actually played (== duration when played in full). */
  actualPlayMs: number;
  /** False when the track was skipped before reaching its full duration. */
  playedFull: boolean;
}

/** One downsampled (~1Hz) row of aligned HealthKit data within a segment. */
export interface SegmentSampleRow {
  /** Whole seconds from the segment start. */
  offsetSec: number;
  heartRate: number | null;
  speedMps: number | null;
  cadenceSpm: number | null;
}

/** A per-song segment: the unit Phase 0 banks for Phase 2 to analyze. */
export interface SongSegment {
  track: SpotifyTrack;
  segmentStart: Date;
  segmentEnd: Date;
  playedFull: boolean;
  /** Position-in-workout (seconds) at segment start — for fatigue control later. */
  workoutElapsedSecAtStart: number;
  /** Granular time series. NOT pre-aggregated: Phase 2 needs the time dimension. */
  samples: SegmentSampleRow[];
}
