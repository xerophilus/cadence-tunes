import {
  ReccoBeatsTempoProvider,
  extractReccoId,
  mapReccoBeatsAudioFeatures,
} from '../reccobeats';
import { NULL_AUDIO_FEATURES } from '../provider';
import type { SpotifyTrack } from '../../spotify/types';

const track: SpotifyTrack = {
  id: 'spotify123',
  name: 'Song',
  artist: 'Artist',
  durationMs: 0,
  isrc: null,
};

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as unknown as Response;
}

describe('extractReccoId', () => {
  it('reads { content: [ { id } ] }', () => {
    expect(extractReccoId({ content: [{ id: 'recco1' }] })).toBe('recco1');
  });
  it('reads a bare array', () => {
    expect(extractReccoId([{ id: 'recco2' }])).toBe('recco2');
  });
  it('reads a bare object', () => {
    expect(extractReccoId({ id: 'recco3' })).toBe('recco3');
  });
  it('returns null for empty / malformed', () => {
    expect(extractReccoId({ content: [] })).toBeNull();
    expect(extractReccoId(null)).toBeNull();
    expect(extractReccoId({ id: 42 })).toBeNull();
  });
});

describe('mapReccoBeatsAudioFeatures', () => {
  it('maps tempo/energy/valence/danceability', () => {
    expect(
      mapReccoBeatsAudioFeatures({ tempo: 128, energy: 0.8, valence: 0.5, danceability: 0.6, extra: 1 }),
    ).toEqual({ tempoBpm: 128, energy: 0.8, valence: 0.5, danceability: 0.6 });
  });
  it('nulls out missing/non-numeric fields', () => {
    expect(mapReccoBeatsAudioFeatures({ tempo: '128' })).toEqual(NULL_AUDIO_FEATURES);
    expect(mapReccoBeatsAudioFeatures(null)).toEqual(NULL_AUDIO_FEATURES);
  });
});

describe('ReccoBeatsTempoProvider', () => {
  it('resolves the recco id then fetches its audio features', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string) => {
      calls.push(url);
      if (url.includes('/track?ids=')) return jsonResponse({ content: [{ id: 'reccoX' }] });
      if (url.includes('/track/reccoX/audio-features')) {
        return jsonResponse({ tempo: 140, energy: 0.9, valence: 0.3, danceability: 0.7 });
      }
      return jsonResponse({}, false);
    }) as unknown as typeof fetch;

    const provider = new ReccoBeatsTempoProvider(fetchImpl);
    await expect(provider.getAudioFeatures(track)).resolves.toEqual({
      tempoBpm: 140,
      energy: 0.9,
      valence: 0.3,
      danceability: 0.7,
    });
    expect(calls[0]).toContain('/track?ids=spotify123');
    expect(calls[1]).toContain('/track/reccoX/audio-features');
  });

  it('returns nulls when the track is not found', async () => {
    const fetchImpl = (async () => jsonResponse({ content: [] })) as unknown as typeof fetch;
    const provider = new ReccoBeatsTempoProvider(fetchImpl);
    await expect(provider.getAudioFeatures(track)).resolves.toEqual(NULL_AUDIO_FEATURES);
  });

  it('returns nulls (never throws) on network error', async () => {
    const fetchImpl = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    const provider = new ReccoBeatsTempoProvider(fetchImpl);
    await expect(provider.getAudioFeatures(track)).resolves.toEqual(NULL_AUDIO_FEATURES);
  });
});
