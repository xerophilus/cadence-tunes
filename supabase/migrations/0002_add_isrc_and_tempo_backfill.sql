-- Adds ISRC capture to the track catalog so the tempo backfill (ReccoBeats by
-- Spotify ID, Deezer by ISRC) has a precise cross-service key, and extends
-- increment_track_exposure to persist it.

alter table public.tracks add column if not exists isrc text;

-- Replace the 7-arg version with an 8-arg one that also captures ISRC.
drop function if exists public.increment_track_exposure(text, text, text, numeric, numeric, numeric, numeric);

create or replace function public.increment_track_exposure(
  p_track_id text,
  p_track_name text,
  p_artist text,
  p_isrc text,
  p_tempo_bpm numeric,
  p_energy numeric,
  p_valence numeric,
  p_danceability numeric
) returns void
language sql
as $$
  insert into public.tracks as t (
    spotify_track_id, track_name, artist, isrc,
    tempo_bpm, energy, valence, danceability, exposure_count, updated_at
  )
  values (
    p_track_id, p_track_name, p_artist, p_isrc,
    p_tempo_bpm, p_energy, p_valence, p_danceability, 1, now()
  )
  on conflict (spotify_track_id) do update
  set exposure_count = t.exposure_count + 1,
      track_name   = coalesce(excluded.track_name, t.track_name),
      artist       = coalesce(excluded.artist, t.artist),
      isrc         = coalesce(excluded.isrc, t.isrc),
      tempo_bpm    = coalesce(excluded.tempo_bpm, t.tempo_bpm),
      energy       = coalesce(excluded.energy, t.energy),
      valence      = coalesce(excluded.valence, t.valence),
      danceability = coalesce(excluded.danceability, t.danceability),
      updated_at   = now();
$$;
