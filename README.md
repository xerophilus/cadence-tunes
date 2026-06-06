# CadenceTunes — Phase 0 (Logging MVP)

A personal iOS app that captures workout performance data (HealthKit) and
time-aligns it with the music played during the workout (Spotify), banking
per-song data segments to Supabase. **Phase 0 does no analysis** — its job is to
start accumulating aligned exposures so the analysis layer (Phase 2) has data to
work with later.

> Thesis: not "match BPM to cadence" (Spotify DJ already does that), but "did
> this song demonstrably affect my performance," measured against HealthKit.

## ⚠️ Two build-time findings (the spec asked us to verify these)

1. **Spotify `audio-features` is unavailable to this app.** Spotify deprecated
   `audio-features` / `audio-analysis` / `recommendations` on **2024-11-27** for
   any app without a pre-existing extended-quota grant. A new development-mode app
   (this one) gets **HTTP 403** with no waitlist. So `tempo_bpm`, `energy`,
   `valence`, `danceability` **cannot be sourced from Spotify**.
   - **What we did:** kept those columns (Phase 2 needs them), made the
     audio-features call swallow 403 and return nulls, and put tempo behind a
     pluggable `TempoProvider` (`src/tempo/`). Exposures get banked immediately;
     tempo/features are filled by an async **backfill** (see below).
   - Sources: [Spotify blog](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api),
     [TechCrunch](https://techcrunch.com/2024/11/27/spotify-cuts-developer-access-to-several-of-its-recommendation-features/).

2. **HealthKit library:** using
   [`@kingstinct/react-native-healthkit`](https://github.com/kingstinct/react-native-healthkit)
   (v14, actively maintained, first-class Expo config plugin, TypeScript/Nitro)
   over `react-native-health` (no built-in Expo plugin).

   - **Cadence caveat:** there is no public `HKQuantityTypeIdentifierRunningCadence`.
     Cadence is normally derived from step count. Phase 0 does **not** fabricate it
     — the `cadence` stream is left empty (column stays for backfill). HR and pace
     are captured.

## Architecture

```
src/
  alignment/      ← the heart of Phase 0 (pure TS, unit-tested)
    reconstructPlays.ts   reconstruct true start times from played_at + duration
    segment.ts            window-filter, slice streams per song, downsample ~1Hz
  spotify/        OAuth (PKCE), recently-played, audio-features (graceful 403)
  healthkit/      kingstinct wrapper: permissions, workouts, quantity streams
  tempo/          TempoProvider interface + NullTempoProvider (tempo backfill)
  supabase/       client, hand-written DB types, repository (persist + dedupe)
  sync/           syncWorkout.ts orchestrates the whole pipeline
  state/          Zustand store
app/              expo-router screens (workout list + sync, workout detail)
supabase/migrations/0001_phase0_schema.sql
```

### Timestamp alignment (the part that has to be right)

Spotify `recently-played` gives `played_at` = when a track **finished / was
registered**, not when it started. `reconstructPlays` walks the list
chronologically and, using the continuous-playback model, treats the gap between
consecutive finish times as the *actual* play duration of the later track:

- `gap ≥ duration − tolerance` → played in full; `start = finish − duration`.
- `gap < duration − tolerance` → **skipped**; `actualPlay = gap`,
  `start = previousFinish`, `played_full = false`.

The first item has no predecessor, so it's assumed full (best effort). Reconstruct
over the **entire** recently-played list, then window-filter — that way the first
in-window track still has a predecessor for the gap calc.

> Deviation from spec, on purpose: the spec attributes a skip to track `n-1`;
> physically the gap between finishes bounds the *later* track, so we attribute it
> to `n`. Same boundaries detected, correct track labelled. See
> `src/alignment/reconstructPlays.ts` for the full reasoning.

Each segment stores `segment_start`, `segment_end`,
`workout_elapsed_sec_at_start` (position-in-workout, for fatigue control later),
and granular ~1Hz samples — **not** pre-aggregated, because Phase 2's residual
model needs the time dimension.

### Tempo / audio-features backfill

Since Spotify can't supply features, they're filled asynchronously (never inline
during sync — keeps sync fast and respects rate limits) by a pluggable provider
stack in `src/tempo/`:

- **ReccoBeats** (`ReccoBeatsTempoProvider`) — closest drop-in for the dead
  Spotify endpoint; looks up by the **Spotify track ID** we already store and
  returns tempo + energy + valence + danceability (fills all four columns).
- **Deezer** (`DeezerTempoProvider`) — mature, accurate BPM, matched by **ISRC**
  (captured from Spotify `external_ids.isrc`). Tempo only, used as a cross-check.
- **`CompositeTempoProvider`** runs both and merges: first non-null per field, and
  for tempo a `reconcileTempo` that prefers the independent Deezer value on a ~2×
  disagreement (the classic half/double-BPM **octave error**).

`backfillTrackFeatures` walks the `tracks` catalog where `tempo_bpm is null`,
most-played first (`exposure_count desc`), fills them, and back-fills tempo onto
already-stored `song_segments`. Run it from the **“Backfill tempo”** button in the
app (dev action), or lift `runTempoBackfill` into a Supabase edge function with a
service-role client. All provider matching/merge logic is unit-tested
(`src/tempo/__tests__/`); the live API calls are verified on device.

> The ReccoBeats response envelope isn't fully pinned from its docs, so its
> extractors are defensive — confirm the JSON shape on first run and tighten if
> needed (parsing is isolated in `reccobeats.ts` + tested).

## Setup

Prereqs: an iOS device (HealthKit doesn't work in the simulator), Xcode, an Apple
dev account, Node 20+, a Spotify app, and a Supabase project.

1. **Install**
   ```bash
   npm install
   npx expo install --fix   # reconcile native dep versions to your Expo SDK
   ```
2. **Env**: `cp .env.example .env` and fill in Spotify Client ID + Supabase
   URL/anon key. Spotify uses PKCE — there is no client secret.
3. **Spotify dashboard**: keep the app in **Development Mode**, add yourself as a
   user, and register the redirect URI `cadencetunes://spotify-auth-callback`
   (scheme must match `EXPO_PUBLIC_SPOTIFY_REDIRECT_SCHEME` / `scheme` in
   `app.config.ts`). Scope used: `user-read-recently-played`.
4. **Supabase**: the project is **already provisioned** (org `PittsDev`, project
   ref `wqyqpapecypaabozhkyn`, region us-east-2) and the migration has been
   applied — the four tables exist with RLS on. You only need to:
   - put the project URL + anon key in `.env` (URL is
     `https://wqyqpapecypaabozhkyn.supabase.co`);
   - **enable Anonymous sign-ins** (Authentication → Providers — Phase 0 uses
     anonymous auth for a stable `auth.uid()` under RLS).

   To recreate from scratch elsewhere, apply `supabase/migrations/0001_phase0_schema.sql`
   (`supabase db push` or the SQL editor). DB types in `src/supabase/types.ts` are
   generated from the live schema — regenerate with
   `supabase gen types typescript --project-id <ref>` after any schema change.
5. **Build the dev client and run on device** (Expo Go won't work — native module):
   ```bash
   npx expo run:ios --device
   # or: eas build --profile development --platform ios
   ```

## Tests

The alignment logic is pure TypeScript and unit-tested in Node (no native deps):

```bash
npm test
```

(Native/UI wiring is validated by building the dev client, not Jest.)

## Definition of done (Phase 0)

- [x] Pipeline: HealthKit workout → reconstruct Spotify plays → align → persist.
- [x] Re-syncing the same workout does **not** duplicate (`healthkit_uuid` unique
      + early dedupe in `persistWorkout`).
- [x] Granular per-song HR/pace samples stored (not pre-aggregated).
- [x] Workout list + per-workout song list (in order) to confirm capture.
- [ ] Run on device, complete a run, sync, eyeball the data in Supabase. *(needs
      hardware — cannot be done in CI/web.)*

## Out of scope for Phase 0

No baseline/residuals/"this song helped" verdicts (Phase 2), no cadence-BPM
suggestions (Phase 1), no playlist generation ever, no public/multi-user auth.
