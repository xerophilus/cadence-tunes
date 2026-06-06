import { reconstructPlays } from '../reconstructPlays';
import type { RecentlyPlayedItem } from '../../spotify/types';

const t = (iso: string) => new Date(iso).getTime();

function item(
  id: string,
  durationMs: number,
  playedAt: string,
): RecentlyPlayedItem {
  return {
    track: { id, name: `name-${id}`, artist: `artist-${id}`, durationMs, isrc: null },
    playedAt,
  };
}

describe('reconstructPlays', () => {
  it('sorts newest-first input into chronological plays', () => {
    const items = [
      item('b', 180_000, '2026-06-06T10:03:00.000Z'),
      item('a', 180_000, '2026-06-06T10:00:00.000Z'),
    ];
    const plays = reconstructPlays(items);
    expect(plays.map((p) => p.track.id)).toEqual(['a', 'b']);
  });

  it('back-calculates start = finish - duration for a full play', () => {
    const items = [item('a', 200_000, '2026-06-06T10:00:00.000Z')];
    const [p] = reconstructPlays(items);
    expect(p.playedFull).toBe(true);
    expect(p.actualPlayMs).toBe(200_000);
    expect(p.end.getTime()).toBe(t('2026-06-06T10:00:00.000Z'));
    expect(p.start.getTime()).toBe(t('2026-06-06T09:56:40.000Z')); // 200s earlier
  });

  it('treats two back-to-back full tracks as full plays', () => {
    // Track b finishes 3 min (== its duration) after a → full.
    const items = [
      item('a', 180_000, '2026-06-06T10:00:00.000Z'),
      item('b', 180_000, '2026-06-06T10:03:00.000Z'),
    ];
    const plays = reconstructPlays(items);
    expect(plays[1].playedFull).toBe(true);
    expect(plays[1].actualPlayMs).toBe(180_000);
    // started right when a finished
    expect(plays[1].start.getTime()).toBe(t('2026-06-06T10:00:00.000Z'));
  });

  it('flags a skip when the gap is shorter than the track duration', () => {
    // b is a 4-min track but the next finish is only 1 min later → skipped.
    const items = [
      item('a', 180_000, '2026-06-06T10:00:00.000Z'),
      item('b', 240_000, '2026-06-06T10:01:00.000Z'),
    ];
    const plays = reconstructPlays(items);
    expect(plays[1].playedFull).toBe(false);
    expect(plays[1].actualPlayMs).toBe(60_000); // the gap
    expect(plays[1].start.getTime()).toBe(t('2026-06-06T10:00:00.000Z'));
    expect(plays[1].end.getTime()).toBe(t('2026-06-06T10:01:00.000Z'));
  });

  it('does not flag a near-complete play within tolerance', () => {
    // gap is 2s short of full duration; default tolerance is 5s → full.
    const items = [
      item('a', 180_000, '2026-06-06T10:00:00.000Z'),
      item('b', 180_000, '2026-06-06T10:02:58.000Z'),
    ];
    const plays = reconstructPlays(items);
    expect(plays[1].playedFull).toBe(true);
  });

  it('assumes the first track played in full (no predecessor)', () => {
    const items = [
      item('a', 180_000, '2026-06-06T10:03:00.000Z'),
      item('b', 180_000, '2026-06-06T10:06:00.000Z'),
    ];
    const plays = reconstructPlays(items);
    expect(plays[0].playedFull).toBe(true);
    expect(plays[0].actualPlayMs).toBe(180_000);
  });

  it('treats a long gap as a full play with idle time before it', () => {
    // 10-min gap before a 3-min track: paused music, then played b in full.
    const items = [
      item('a', 180_000, '2026-06-06T10:00:00.000Z'),
      item('b', 180_000, '2026-06-06T10:10:00.000Z'),
    ];
    const plays = reconstructPlays(items);
    expect(plays[1].playedFull).toBe(true);
    expect(plays[1].actualPlayMs).toBe(180_000);
    // start = finish - duration (10:07), NOT prev finish (10:00)
    expect(plays[1].start.getTime()).toBe(t('2026-06-06T10:07:00.000Z'));
  });
});
