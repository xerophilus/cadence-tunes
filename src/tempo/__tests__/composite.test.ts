import {
  CompositeTempoProvider,
  mergeAudioFeatures,
  reconcileTempo,
} from '../composite';
import { NULL_AUDIO_FEATURES, type TempoProvider } from '../provider';
import type { AudioFeatures, SpotifyTrack } from '../../spotify/types';

const track: SpotifyTrack = {
  id: 's1',
  name: 'Song',
  artist: 'Artist',
  durationMs: 0,
  isrc: 'USABC1234567',
};

function fakeProvider(name: string, features: Partial<AudioFeatures>): TempoProvider {
  return {
    name,
    getAudioFeatures: async () => ({ ...NULL_AUDIO_FEATURES, ...features }),
  };
}

describe('reconcileTempo', () => {
  it('takes the other when one is null', () => {
    expect(reconcileTempo(null, 120)).toBe(120);
    expect(reconcileTempo(120, null)).toBe(120);
    expect(reconcileTempo(null, null)).toBeNull();
  });

  it('keeps primary when sources roughly agree', () => {
    expect(reconcileTempo(122, 124)).toBe(122);
  });

  it('trusts the fallback on a double-tempo octave error', () => {
    // primary detected 2x the real tempo → trust independent source
    expect(reconcileTempo(180, 90)).toBe(90);
  });

  it('trusts the fallback on a half-tempo octave error', () => {
    expect(reconcileTempo(70, 140)).toBe(140);
  });

  it('keeps primary when the gap is large but not an octave', () => {
    expect(reconcileTempo(100, 150)).toBe(100);
  });
});

describe('mergeAudioFeatures', () => {
  it('reconciles tempo and takes first non-null for other fields', () => {
    const recco: AudioFeatures = { tempoBpm: 180, energy: 0.8, valence: 0.5, danceability: 0.6 };
    const deezer: AudioFeatures = { tempoBpm: 90, energy: null, valence: null, danceability: null };
    expect(mergeAudioFeatures([recco, deezer])).toEqual({
      tempoBpm: 90, // octave-corrected by deezer
      energy: 0.8,
      valence: 0.5,
      danceability: 0.6,
    });
  });

  it('returns all-null for no inputs', () => {
    expect(mergeAudioFeatures([])).toEqual(NULL_AUDIO_FEATURES);
  });
});

describe('CompositeTempoProvider', () => {
  it('merges results across providers in priority order', async () => {
    const composite = new CompositeTempoProvider([
      fakeProvider('reccobeats', { tempoBpm: 128, energy: 0.7, valence: 0.4, danceability: 0.55 }),
      fakeProvider('deezer', { tempoBpm: 127 }),
    ]);
    await expect(composite.getAudioFeatures(track)).resolves.toEqual({
      tempoBpm: 128,
      energy: 0.7,
      valence: 0.4,
      danceability: 0.55,
    });
  });

  it('survives a provider that throws (degrades to the other)', async () => {
    const throwing: TempoProvider = {
      name: 'broken',
      getAudioFeatures: async () => {
        throw new Error('network');
      },
    };
    const composite = new CompositeTempoProvider([
      throwing,
      fakeProvider('deezer', { tempoBpm: 130 }),
    ]);
    await expect(composite.getAudioFeatures(track)).resolves.toEqual({
      ...NULL_AUDIO_FEATURES,
      tempoBpm: 130,
    });
  });

  it('names itself from its members', () => {
    const composite = new CompositeTempoProvider([
      fakeProvider('reccobeats', {}),
      fakeProvider('deezer', {}),
    ]);
    expect(composite.name).toBe('composite(reccobeats+deezer)');
  });
});
