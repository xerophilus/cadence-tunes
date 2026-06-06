import { create } from 'zustand';
import {
  authorize as spotifyAuthorize,
  isAuthenticated as spotifyIsAuthenticated,
  signOut as spotifySignOut,
} from '../spotify/auth';
import {
  getRecentWorkouts,
  requestHealthKitPermissions,
} from '../healthkit/client';
import { ensureSession } from '../supabase/session';
import { listWorkouts, type WorkoutListItem } from '../supabase/repository';
import { syncWorkout } from '../sync/syncWorkout';
import { runTempoBackfill } from '../tempo/runBackfill';

interface SyncSummary {
  newWorkouts: number;
  skipped: number;
  segments: number;
  samples: number;
}

interface AppState {
  userId: string | null;
  spotifyConnected: boolean;
  healthkitGranted: boolean;

  workouts: WorkoutListItem[];
  syncing: boolean;
  backfilling: boolean;
  lastSync: SyncSummary | null;
  lastBackfill: string | null;
  error: string | null;

  init: () => Promise<void>;
  connectSpotify: () => Promise<void>;
  disconnectSpotify: () => Promise<void>;
  grantHealthKit: () => Promise<void>;
  sync: () => Promise<void>;
  backfillTempo: () => Promise<void>;
  refreshWorkouts: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  userId: null,
  spotifyConnected: false,
  healthkitGranted: false,
  workouts: [],
  syncing: false,
  backfilling: false,
  lastBackfill: null,
  lastSync: null,
  error: null,

  init: async () => {
    try {
      const userId = await ensureSession();
      const spotifyConnected = await spotifyIsAuthenticated();
      set({ userId, spotifyConnected, error: null });
      await get().refreshWorkouts();
    } catch (e) {
      set({ error: messageOf(e) });
    }
  },

  connectSpotify: async () => {
    try {
      const ok = await spotifyAuthorize();
      set({ spotifyConnected: ok, error: ok ? null : 'Spotify authorization cancelled.' });
    } catch (e) {
      set({ error: messageOf(e) });
    }
  },

  disconnectSpotify: async () => {
    await spotifySignOut();
    set({ spotifyConnected: false });
  },

  grantHealthKit: async () => {
    try {
      const granted = await requestHealthKitPermissions();
      set({ healthkitGranted: granted, error: null });
    } catch (e) {
      set({ error: messageOf(e) });
    }
  },

  sync: async () => {
    const { userId } = get();
    if (!userId) {
      set({ error: 'No session — try reopening the app.' });
      return;
    }
    set({ syncing: true, error: null });
    try {
      const workouts = await getRecentWorkouts(20);
      const summary: SyncSummary = { newWorkouts: 0, skipped: 0, segments: 0, samples: 0 };
      for (const w of workouts) {
        const result = await syncWorkout(userId, w);
        if (result.alreadySynced) {
          summary.skipped += 1;
        } else {
          summary.newWorkouts += 1;
          summary.segments += result.segmentCount;
          summary.samples += result.sampleCount;
        }
      }
      set({ lastSync: summary });
      await get().refreshWorkouts();
    } catch (e) {
      set({ error: messageOf(e) });
    } finally {
      set({ syncing: false });
    }
  },

  backfillTempo: async () => {
    set({ backfilling: true, error: null });
    try {
      const summary = await runTempoBackfill();
      set({
        lastBackfill: `Tempo backfill: ${summary.filled} filled, ${summary.missed} missed of ${summary.processed}`,
      });
    } catch (e) {
      set({ error: messageOf(e) });
    } finally {
      set({ backfilling: false });
    }
  },

  refreshWorkouts: async () => {
    const { userId } = get();
    if (!userId) return;
    try {
      set({ workouts: await listWorkouts(userId) });
    } catch (e) {
      set({ error: messageOf(e) });
    }
  },
}));

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
