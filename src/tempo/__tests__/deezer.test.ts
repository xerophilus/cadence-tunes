import { DeezerTempoProvider, mapDeezerTrack } from '../deezer';
import { NULL_AUDIO_FEATURES } from '../provider';
import type { SpotifyTrack } from '../../spotify/types';

const withIsrc: SpotifyTrack = {
  id: 's1',
  name: 'Song',
  artist: 'Artist',
  durationMs: 0,
  isrc: 'USABC1234567',
};

function jsonResponse(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as unknown as Response;
}

describe('mapDeezerTrack', () => {
  it('maps a positive bpm to tempo only', () => {
    expect(mapDeezerTrack({ bpm: 124.5, title: 'x' })).toEqual({
      ...NULL_AUDIO_FEATURES,
      tempoBpm: 124.5,
    });
  });
  it('treats bpm 0 / missing as unknown', () => {
    expect(mapDeezerTrack({ bpm: 0 })).toEqual(NULL_AUDIO_FEATURES);
    expect(mapDeezerTrack({})).toEqual(NULL_AUDIO_FEATURES);
  });
  it('treats an error payload as not found', () => {
    expect(mapDeezerTrack({ error: { code: 800 } })).toEqual(NULL_AUDIO_FEATURES);
  });
});

describe('DeezerTempoProvider', () => {
  it('looks up by ISRC and returns tempo', async () => {
    let calledUrl = '';
    const fetchImpl = (async (url: string) => {
      calledUrl = url;
      return jsonResponse({ bpm: 126 });
    }) as unknown as typeof fetch;
    const provider = new DeezerTempoProvider(fetchImpl);
    await expect(provider.getAudioFeatures(withIsrc)).resolves.toEqual({
      ...NULL_AUDIO_FEATURES,
      tempoBpm: 126,
    });
    expect(calledUrl).toContain('/track/isrc:USABC1234567');
  });

  it('skips the call and returns nulls when there is no ISRC', async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return jsonResponse({ bpm: 126 });
    }) as unknown as typeof fetch;
    const provider = new DeezerTempoProvider(fetchImpl);
    await expect(
      provider.getAudioFeatures({ ...withIsrc, isrc: null }),
    ).resolves.toEqual(NULL_AUDIO_FEATURES);
    expect(called).toBe(false);
  });
});
