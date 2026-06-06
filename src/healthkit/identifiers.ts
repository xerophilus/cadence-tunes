/**
 * HealthKit type identifiers used by Phase 0.
 *
 * These strings are the canonical HKQuantityTypeIdentifier values. Running speed
 * (`HKQuantityTypeIdentifierRunningSpeed`) requires iOS 16+.
 *
 * CADENCE CAVEAT: there is no public `HKQuantityTypeIdentifierRunningCadence`.
 * Cadence is normally derived from step count over time during a run. Phase 0
 * does NOT fabricate it — the `cadence` stream is left empty unless a derivation
 * is wired in (see `client.ts`). The schema/columns stay so it can be backfilled.
 */
export const HK_IDENTIFIERS = {
  heartRate: 'HKQuantityTypeIdentifierHeartRate',
  distanceWalkingRunning: 'HKQuantityTypeIdentifierDistanceWalkingRunning',
  runningSpeed: 'HKQuantityTypeIdentifierRunningSpeed',
  activeEnergyBurned: 'HKQuantityTypeIdentifierActiveEnergyBurned',
  stepCount: 'HKQuantityTypeIdentifierStepCount',
} as const;

/** Read permissions requested at onboarding. */
export const READ_PERMISSIONS: string[] = [
  HK_IDENTIFIERS.heartRate,
  HK_IDENTIFIERS.distanceWalkingRunning,
  HK_IDENTIFIERS.runningSpeed,
  HK_IDENTIFIERS.activeEnergyBurned,
  HK_IDENTIFIERS.stepCount,
];

/** Units we request samples in, so values are consistent before persistence. */
export const HK_UNITS = {
  heartRate: 'count/min',
  speed: 'm/s',
  energy: 'kcal',
  distance: 'm',
} as const;
