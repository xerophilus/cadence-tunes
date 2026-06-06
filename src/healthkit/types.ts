import type { HealthKitStreams, WorkoutWindow } from '../alignment/types';

/** A completed workout pulled from HealthKit, normalized for Phase 0. */
export interface HealthKitWorkout {
  /** Stable HealthKit UUID — the dedupe key for re-syncs. */
  uuid: string;
  /** e.g. "running", "walking" — mapped from HKWorkoutActivityType. */
  workoutType: string;
  window: WorkoutWindow;
  totalDistanceM: number | null;
  totalEnergyKcal: number | null;
}

export type { HealthKitStreams, WorkoutWindow };
