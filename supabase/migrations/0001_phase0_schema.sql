-- CadenceTunes Phase 0 — logging schema.
-- Banks aligned per-song workout segments so Phase 2 has exposures to analyze.
-- Single user for now, but everything is scoped by user_id + RLS so it can grow.

-- One row per workout.
create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  healthkit_uuid text unique,           -- dedupe against re-syncs
  workout_type text,                    -- running, walking, ...
  start_time timestamptz not null,
  end_time timestamptz not null,
  total_distance_m numeric,
  total_energy_kcal numeric,
  created_at timestamptz not null default now()
);

-- One row per song played during a workout.
create table if not exists public.song_segments (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts (id) on delete cascade,
  spotify_track_id text not null,
  track_name text,
  artist text,
  played_full boolean,                  -- false if skipped
  segment_start timestamptz not null,
  segment_end timestamptz not null,
  workout_elapsed_sec_at_start int,     -- position in workout (fatigue control)
  tempo_bpm numeric,                    -- null in Phase 0 (Spotify audio-features deprecated)
  energy numeric,
  valence numeric,
  danceability numeric,
  created_at timestamptz not null default now()
);

-- Raw HealthKit samples within each segment (downsampled ~1Hz).
-- Kept granular on purpose: Phase 2's residual model needs the time series.
create table if not exists public.segment_samples (
  id bigint generated always as identity primary key,
  segment_id uuid not null references public.song_segments (id) on delete cascade,
  offset_sec int not null,              -- seconds from segment_start
  heart_rate numeric,
  speed_mps numeric,
  cadence_spm numeric
);

-- Catalog of unique tracks (dedupe metadata, count exposures over time).
create table if not exists public.tracks (
  spotify_track_id text primary key,
  track_name text,
  artist text,
  tempo_bpm numeric,
  energy numeric,
  valence numeric,
  danceability numeric,
  exposure_count int not null default 0,
  updated_at timestamptz not null default now()
);

-- Indexes called for by the spec.
create index if not exists idx_song_segments_workout_id on public.song_segments (workout_id);
create index if not exists idx_segment_samples_segment_id on public.segment_samples (segment_id);
create index if not exists idx_song_segments_spotify_track_id on public.song_segments (spotify_track_id);

-- Upsert a track and bump its exposure_count atomically. Called once per segment
-- so the catalog accumulates exposures without a read-modify-write race.
create or replace function public.increment_track_exposure(
  p_track_id text,
  p_track_name text,
  p_artist text,
  p_tempo_bpm numeric,
  p_energy numeric,
  p_valence numeric,
  p_danceability numeric
) returns void
language sql
as $$
  insert into public.tracks as t (
    spotify_track_id, track_name, artist,
    tempo_bpm, energy, valence, danceability, exposure_count, updated_at
  )
  values (
    p_track_id, p_track_name, p_artist,
    p_tempo_bpm, p_energy, p_valence, p_danceability, 1, now()
  )
  on conflict (spotify_track_id) do update
  set exposure_count = t.exposure_count + 1,
      -- Backfill metadata only when the new value is non-null (keeps tempo once known).
      track_name   = coalesce(excluded.track_name, t.track_name),
      artist       = coalesce(excluded.artist, t.artist),
      tempo_bpm    = coalesce(excluded.tempo_bpm, t.tempo_bpm),
      energy       = coalesce(excluded.energy, t.energy),
      valence      = coalesce(excluded.valence, t.valence),
      danceability = coalesce(excluded.danceability, t.danceability),
      updated_at   = now();
$$;

-- Row Level Security: a user can only see/write their own data.
alter table public.workouts enable row level security;
alter table public.song_segments enable row level security;
alter table public.segment_samples enable row level security;
alter table public.tracks enable row level security;

create policy "own workouts" on public.workouts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own segments" on public.song_segments
  for all using (
    exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid())
  );

create policy "own samples" on public.segment_samples
  for all using (
    exists (
      select 1 from public.song_segments s
      join public.workouts w on w.id = s.workout_id
      where s.id = segment_id and w.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.song_segments s
      join public.workouts w on w.id = s.workout_id
      where s.id = segment_id and w.user_id = auth.uid()
    )
  );

-- tracks is a shared catalog (no user_id); authenticated users may read/write.
create policy "tracks readable" on public.tracks
  for select using (auth.role() = 'authenticated');
create policy "tracks writable" on public.tracks
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
