import { NullTempoProvider, NULL_AUDIO_FEATURES } from '../provider';
import type { SpotifyTrack } from '../../spotify/types';

const track: SpotifyTrack = {
  id: 't1',
  name: 'Song',
  artist: 'Artist',
  durationMs: 180_000,
  isrc: null,
};

describe('NullTempoProvider', () => {
  it('returns all-null audio features (Spotify audio-features unavailable)', async () => {
    const provider = new NullTempoProvider();
    await expect(provider.getAudioFeatures(track)).resolves.toEqual(
      NULL_AUDIO_FEATURES,
    );
  });

  it('returns a fresh object each call (no shared mutable state)', async () => {
    const provider = new NullTempoProvider();
    const a = await provider.getAudioFeatures(track);
    a.tempoBpm = 128;
    const b = await provider.getAudioFeatures(track);
    expect(b.tempoBpm).toBeNull();
  });
});
