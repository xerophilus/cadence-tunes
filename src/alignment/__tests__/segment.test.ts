import {
  buildSegments,
  buildSegmentSamples,
  filterPlaysToWindow,
} from '../segment';
import type {
  HealthKitStreams,
  QuantitySample,
  ReconstructedPlay,
  WorkoutWindow,
} from '../types';

const D = (iso: string) => new Date(iso);

function play(
  id: string,
  start: string,
  end: string,
  playedFull = true,
): ReconstructedPlay {
  return {
    track: { id, name: `name-${id}`, artist: `artist-${id}`, durationMs: 0, isrc: null },
    start: D(start),
    end: D(end),
    actualPlayMs: D(end).getTime() - D(start).getTime(),
    playedFull,
  };
}

const window: WorkoutWindow = {
  startDate: D('2026-06-06T10:00:00.000Z'),
  endDate: D('2026-06-06T10:30:00.000Z'),
};

const empty: HealthKitStreams = { heartRate: [], speed: [], cadence: [] };

function samplesEverySecond(
  startIso: string,
  count: number,
  value: (i: number) => number,
): QuantitySample[] {
  const base = D(startIso).getTime();
  return Array.from({ length: count }, (_, i) => ({
    startDate: new Date(base + i * 1000),
    value: value(i),
  }));
}

describe('filterPlaysToWindow', () => {
  it('keeps plays overlapping the window and drops those outside (with buffer)', () => {
    const plays = [
      play('before', '2026-06-06T09:50:00Z', '2026-06-06T09:53:00Z'), // well before
      play('edge', '2026-06-06T09:59:00Z', '2026-06-06T10:01:00Z'), // within ±2min buffer
      play('mid', '2026-06-06T10:10:00Z', '2026-06-06T10:13:00Z'), // inside
      play('after', '2026-06-06T10:40:00Z', '2026-06-06T10:43:00Z'), // well after
    ];
    const kept = filterPlaysToWindow(plays, window).map((p) => p.track.id);
    expect(kept).toEqual(['edge', 'mid']);
  });
});

describe('buildSegmentSamples', () => {
  it('downsamples to 1Hz and averages multiple samples in the same second', () => {
    const start = D('2026-06-06T10:00:00Z');
    const end = D('2026-06-06T10:00:02Z');
    // two HR samples within second 0 → averaged
    const hr: QuantitySample[] = [
      { startDate: D('2026-06-06T10:00:00.100Z'), value: 100 },
      { startDate: D('2026-06-06T10:00:00.600Z'), value: 120 },
      { startDate: D('2026-06-06T10:00:01.000Z'), value: 130 },
    ];
    const rows = buildSegmentSamples(start, end, { ...empty, heartRate: hr });
    expect(rows).toEqual([
      { offsetSec: 0, heartRate: 110, speedMps: null, cadenceSpm: null },
      { offsetSec: 1, heartRate: 130, speedMps: null, cadenceSpm: null },
    ]);
  });

  it('unions offsets across streams, leaving gaps null', () => {
    const start = D('2026-06-06T10:00:00Z');
    const end = D('2026-06-06T10:00:02Z');
    const hr: QuantitySample[] = [{ startDate: D('2026-06-06T10:00:00.000Z'), value: 100 }];
    const speed: QuantitySample[] = [{ startDate: D('2026-06-06T10:00:01.000Z'), value: 3.5 }];
    const rows = buildSegmentSamples(start, end, { ...empty, heartRate: hr, speed });
    expect(rows).toEqual([
      { offsetSec: 0, heartRate: 100, speedMps: null, cadenceSpm: null },
      { offsetSec: 1, heartRate: null, speedMps: 3.5, cadenceSpm: null },
    ]);
  });

  it('excludes samples outside the segment bounds', () => {
    const start = D('2026-06-06T10:00:00Z');
    const end = D('2026-06-06T10:00:05Z');
    const hr: QuantitySample[] = [
      { startDate: D('2026-06-06T09:59:59.000Z'), value: 1 }, // before
      { startDate: D('2026-06-06T10:00:03.000Z'), value: 2 }, // in
      { startDate: D('2026-06-06T10:00:10.000Z'), value: 3 }, // after
    ];
    const rows = buildSegmentSamples(start, end, { ...empty, heartRate: hr });
    expect(rows).toEqual([{ offsetSec: 3, heartRate: 2, speedMps: null, cadenceSpm: null }]);
  });
});

describe('buildSegments', () => {
  it('computes workout-elapsed seconds at each segment start', () => {
    const plays = [
      play('s1', '2026-06-06T10:00:00Z', '2026-06-06T10:03:00Z'),
      play('s2', '2026-06-06T10:05:30Z', '2026-06-06T10:08:30Z'),
    ];
    const segs = buildSegments(plays, window, empty);
    expect(segs.map((s) => s.workoutElapsedSecAtStart)).toEqual([0, 330]);
  });

  it('clamps elapsed to 0 for a song that began before the workout', () => {
    const plays = [play('pre', '2026-06-06T09:59:00Z', '2026-06-06T10:01:00Z')];
    const segs = buildSegments(plays, window, empty);
    expect(segs[0].workoutElapsedSecAtStart).toBe(0);
  });

  it('attaches the sliced samples to each segment', () => {
    const plays = [play('s1', '2026-06-06T10:00:00Z', '2026-06-06T10:00:05Z')];
    const streams: HealthKitStreams = {
      ...empty,
      heartRate: samplesEverySecond('2026-06-06T10:00:00Z', 5, (i) => 100 + i),
    };
    const [seg] = buildSegments(plays, window, streams);
    expect(seg.samples).toHaveLength(5);
    expect(seg.samples[0]).toEqual({
      offsetSec: 0,
      heartRate: 100,
      speedMps: null,
      cadenceSpm: null,
    });
    expect(seg.samples[4].heartRate).toBe(104);
  });
});
