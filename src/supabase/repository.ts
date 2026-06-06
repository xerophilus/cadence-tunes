import type { AudioFeatures } from '../spotify/types';
import type { SongSegment } from '../alignment/types';
import type { HealthKitWorkout } from '../healthkit/types';
import { supabase } from './client';

/** A segment plus its resolved audio features, ready to persist. */
export interface PersistableSegment {
  segment: SongSegment;
  features: AudioFeatures;
}

export interface PersistResult {
  workoutId: string;
  /** True when this workout was already in the DB and nothing new was written. */
  alreadySynced: boolean;
  segmentCount: number;
  sampleCount: number;
}

/** Has this HealthKit workout already been persisted? (dedupe by healthkit_uuid) */
export async function findWorkoutByHealthkitUuid(
  uuid: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from('workouts')
    .select('id')
    .eq('healthkit_uuid', uuid)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

/**
 * Persist a workout and its aligned segments/samples.
 *
 * Dedupe: if a row with the same `healthkit_uuid` exists, we do nothing and
 * report `alreadySynced` — re-syncing the same run never creates duplicates
 * (DoD requirement). The `healthkit_uuid` UNIQUE constraint is the backstop.
 */
export async function persistWorkout(
  userId: string,
  workout: HealthKitWorkout,
  segments: PersistableSegment[],
): Promise<PersistResult> {
  const existing = await findWorkoutByHealthkitUuid(workout.uuid);
  if (existing) {
    return { workoutId: existing, alreadySynced: true, segmentCount: 0, sampleCount: 0 };
  }

  const { data: workoutRow, error: workoutErr } = await supabase
    .from('workouts')
    .insert({
      user_id: userId,
      healthkit_uuid: workout.uuid,
      workout_type: workout.workoutType,
      start_time: workout.window.startDate.toISOString(),
      end_time: workout.window.endDate.toISOString(),
      total_distance_m: workout.totalDistanceM,
      total_energy_kcal: workout.totalEnergyKcal,
    })
    .select('id')
    .single();
  if (workoutErr) throw workoutErr;
  const workoutId = workoutRow.id;

  let sampleCount = 0;
  for (const { segment, features } of segments) {
    const { data: segRow, error: segErr } = await supabase
      .from('song_segments')
      .insert({
        workout_id: workoutId,
        spotify_track_id: segment.track.id,
        track_name: segment.track.name,
        artist: segment.track.artist,
        played_full: segment.playedFull,
        segment_start: segment.segmentStart.toISOString(),
        segment_end: segment.segmentEnd.toISOString(),
        workout_elapsed_sec_at_start: segment.workoutElapsedSecAtStart,
        tempo_bpm: features.tempoBpm,
        energy: features.energy,
        valence: features.valence,
        danceability: features.danceability,
      })
      .select('id')
      .single();
    if (segErr) throw segErr;

    if (segment.samples.length > 0) {
      const rows = segment.samples.map((s) => ({
        segment_id: segRow.id,
        offset_sec: s.offsetSec,
        heart_rate: s.heartRate,
        speed_mps: s.speedMps,
        cadence_spm: s.cadenceSpm,
      }));
      const { error: sampleErr } = await supabase.from('segment_samples').insert(rows);
      if (sampleErr) throw sampleErr;
      sampleCount += rows.length;
    }

    // Catalog the track + bump its exposure count atomically.
    const { error: rpcErr } = await supabase.rpc('increment_track_exposure', {
      p_track_id: segment.track.id,
      p_track_name: segment.track.name,
      p_artist: segment.track.artist,
      p_isrc: segment.track.isrc,
      p_tempo_bpm: features.tempoBpm,
      p_energy: features.energy,
      p_valence: features.valence,
      p_danceability: features.danceability,
    });
    if (rpcErr) throw rpcErr;
  }

  return {
    workoutId,
    alreadySynced: false,
    segmentCount: segments.length,
    sampleCount,
  };
}

export interface WorkoutListItem {
  id: string;
  workoutType: string | null;
  startTime: string;
  endTime: string;
  totalDistanceM: number | null;
  segmentCount: number;
}

/** Past workouts with a song count, newest first — for the confirmation list UI. */
export async function listWorkouts(userId: string): Promise<WorkoutListItem[]> {
  const { data, error } = await supabase
    .from('workouts')
    .select('id, workout_type, start_time, end_time, total_distance_m, song_segments(count)')
    .eq('user_id', userId)
    .order('start_time', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((w: any) => ({
    id: w.id,
    workoutType: w.workout_type,
    startTime: w.start_time,
    endTime: w.end_time,
    totalDistanceM: w.total_distance_m,
    segmentCount: w.song_segments?.[0]?.count ?? 0,
  }));
}

export interface SegmentListItem {
  id: string;
  trackName: string | null;
  artist: string | null;
  playedFull: boolean | null;
  workoutElapsedSecAtStart: number | null;
  sampleCount: number;
}

/** Songs in a workout, in play order, with stored-sample counts — for the detail view. */
export async function listSegments(workoutId: string): Promise<SegmentListItem[]> {
  const { data, error } = await supabase
    .from('song_segments')
    .select('id, track_name, artist, played_full, workout_elapsed_sec_at_start, segment_samples(count)')
    .eq('workout_id', workoutId)
    .order('segment_start', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((s: any) => ({
    id: s.id,
    trackName: s.track_name,
    artist: s.artist,
    playedFull: s.played_full,
    workoutElapsedSecAtStart: s.workout_elapsed_sec_at_start,
    sampleCount: s.segment_samples?.[0]?.count ?? 0,
  }));
}
