import {
  isHealthDataAvailable,
  queryQuantitySamples,
  queryWorkoutSamples,
  requestAuthorization,
} from '@kingstinct/react-native-healthkit';
import type { HealthKitStreams } from '../alignment/types';
import type { QuantitySample } from '../alignment/types';
import { HK_IDENTIFIERS, HK_UNITS, READ_PERMISSIONS } from './identifiers';
import type { HealthKitWorkout } from './types';

/**
 * Thin wrapper over `@kingstinct/react-native-healthkit` (v14, imperative API).
 *
 * NOTE: kingstinct's option names have shifted across majors. The calls below
 * target v14's imperative surface (`requestAuthorization({ toRead })`,
 * `queryWorkoutSamples({ from, to })`, `queryQuantitySamples(id, { from, to, unit })`).
 * If a typing mismatch appears after `npx expo install`, adjust HERE only — the
 * tested alignment layer consumes the normalized shapes below, not the raw API.
 */

export async function isAvailable(): Promise<boolean> {
  return isHealthDataAvailable();
}

/** Request read access to the Phase 0 quantity types. Returns true if granted. */
export async function requestHealthKitPermissions(): Promise<boolean> {
  await requestAuthorization({ toRead: READ_PERMISSIONS });
  // HealthKit never reveals read-authorization status (privacy). Treat a
  // non-throwing call as "the user has been prompted"; downstream queries simply
  // return empty if denied.
  return true;
}

/** Map HKWorkoutActivityType (numeric/string) to a stable lowercase label. */
function mapWorkoutType(raw: unknown): string {
  const s = String(raw).toLowerCase();
  if (s.includes('run')) return 'running';
  if (s.includes('walk')) return 'walking';
  if (s.includes('cycl') || s.includes('bik')) return 'cycling';
  return s || 'unknown';
}

/** Fetch recent workouts (most recent first), normalized for Phase 0. */
export async function getRecentWorkouts(limit = 20): Promise<HealthKitWorkout[]> {
  const workouts = await queryWorkoutSamples({ limit, ascending: false });
  return workouts.map((w: any) => ({
    uuid: w.uuid,
    workoutType: mapWorkoutType(w.workoutActivityType),
    window: { startDate: new Date(w.startDate), endDate: new Date(w.endDate) },
    totalDistanceM: w.totalDistance?.quantity ?? null,
    totalEnergyKcal: w.totalEnergyBurned?.quantity ?? null,
  }));
}

async function queryStream(
  identifier: string,
  unit: string,
  from: Date,
  to: Date,
): Promise<QuantitySample[]> {
  const samples = await queryQuantitySamples(identifier as any, {
    from,
    to,
    unit: unit as any,
    ascending: true,
  } as any);
  return samples.map((s: any) => ({
    startDate: new Date(s.startDate),
    value: s.quantity,
  }));
}

/**
 * Pull all three streams for a workout window.
 *
 * `cadence` is intentionally empty in Phase 0 (no public cadence quantity type;
 * see identifiers.ts). The pipeline is stream-agnostic, so wiring a step-count
 * derivation here later requires no changes elsewhere.
 */
export async function getStreamsForWindow(
  from: Date,
  to: Date,
): Promise<HealthKitStreams> {
  const [heartRate, speed] = await Promise.all([
    queryStream(HK_IDENTIFIERS.heartRate, HK_UNITS.heartRate, from, to),
    queryStream(HK_IDENTIFIERS.runningSpeed, HK_UNITS.speed, from, to).catch(
      () => [] as QuantitySample[], // runningSpeed needs iOS 16+; tolerate absence
    ),
  ]);
  return { heartRate, speed, cadence: [] };
}
