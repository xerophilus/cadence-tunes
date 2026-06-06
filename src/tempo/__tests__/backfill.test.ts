import { backfillTrackFeatures, type TrackFeatureStore, type TrackToBackfill } from '../backfill';
import { NULL_AUDIO_FEATURES, type TempoProvider } from '../provider';
import type { AudioFeatures } from '../../spotify/types';

function makeStore(candidates: TrackToBackfill[]) {
  const saved = new Map<string, AudioFeatures>();
  let requestedLimit = 0;
  const store: TrackFeatureStore = {
    async listTracksMissingTempo(limit) {
      requestedLimit = limit;
      return candidates.slice(0, limit);
    },
    async saveTrackFeatures(id, features) {
      saved.set(id, features);
    },
  };
  return { store, saved, getRequestedLimit: () => requestedLimit };
}

const candidate = (id: string, isrc: string | null = null): TrackToBackfill => ({
  spotifyTrackId: id,
  isrc,
  trackName: `name-${id}`,
  artist: `artist-${id}`,
});

describe('backfillTrackFeatures', () => {
  it('fills tracks that resolve and counts the misses', async () => {
    const { store, saved } = makeStore([candidate('a'), candidate('b'), candidate('c')]);
    const provider: TempoProvider = {
      name: 'fake',
      getAudioFeatures: async (track) =>
        track.id === 'b'
          ? { ...NULL_AUDIO_FEATURES } // miss
          : { tempoBpm: 120, energy: 0.5, valence: 0.5, danceability: 0.5 },
    };

    const summary = await backfillTrackFeatures(store, provider);

    expect(summary).toEqual({ processed: 3, filled: 2, missed: 1 });
    expect([...saved.keys()].sort()).toEqual(['a', 'c']);
    expect(saved.get('b')).toBeUndefined();
    expect(saved.get('a')?.tempoBpm).toBe(120);
  });

  it('passes the ISRC through to the provider', async () => {
    const { store } = makeStore([candidate('a', 'USABC1234567')]);
    let seenIsrc: string | null | undefined;
    const provider: TempoProvider = {
      name: 'fake',
      getAudioFeatures: async (track) => {
        seenIsrc = track.isrc;
        return { ...NULL_AUDIO_FEATURES, tempoBpm: 100 };
      },
    };
    await backfillTrackFeatures(store, provider);
    expect(seenIsrc).toBe('USABC1234567');
  });

  it('honours the limit option', async () => {
    const { store, getRequestedLimit } = makeStore([candidate('a'), candidate('b')]);
    const provider: TempoProvider = {
      name: 'fake',
      getAudioFeatures: async () => ({ ...NULL_AUDIO_FEATURES, tempoBpm: 100 }),
    };
    const summary = await backfillTrackFeatures(store, provider, { limit: 1 });
    expect(getRequestedLimit()).toBe(1);
    expect(summary.processed).toBe(1);
  });
});
