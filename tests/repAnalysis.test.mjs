import test from 'node:test';
import assert from 'node:assert/strict';

import {
  summarizeRep
} from '../src/core/repAnalysis.js';

function sample(seq, time, q, emg = .7) {
  return {
    at: time,
    valid: true,
    q,
    emg,
    ang: {
      main: 175 - q * 100,
      hip: 170 - q * 80
    },
    poseTiming: {
      seq,
      tMs: time,
      source: 'stream',
      clock: 'host'
    },
    emgTiming: {
      seq,
      tMs: time,
      source: 'stream',
      clock: 'host'
    }
  };
}

const rows = [
  sample(1, 1000, .0),
  sample(2, 1050, .5),
  sample(3, 1100, 1),
  sample(4, 1150, 1),
  sample(5, 1200, .5),
  sample(6, 1250, .0)
];

test('Robo Lift repetition phase aggregation', () => {
  const r = summarizeRep('robo', rows, .4);

  assert.equal(r.phases.flexion.durationMs, 100);
  assert.equal(r.phases.hold.durationMs, 50);
  assert.equal(r.phases.extension.durationMs, 100);
});

test('Frog Leap repetition phase aggregation', () => {
  const r = summarizeRep('frog', rows, .4);

  assert.equal(r.phases.descent.durationMs, 100);
  assert.equal(r.phases.hold.durationMs, 50);
  assert.equal(r.phases.ascent.durationMs, 100);
});

test('Robo Lift elbow ROM', () => {
  const r = summarizeRep('robo', rows, .4);

  assert.equal(r.rom.main, 100);
  assert.equal(r.rom.hip, null);
});

test('Frog Leap knee and hip ROM', () => {
  const r = summarizeRep('frog', rows, .4);

  assert.equal(r.rom.main, 100);
  assert.equal(r.rom.hip, 80);
});

test('Complete observation coverage', () => {
  const r = summarizeRep('robo', rows, .4);

  assert.equal(r.durationMs, 250);
  assert.equal(r.observedMs, 250);
  assert.equal(r.coverage, 1);
});

test('Duplicate sample does not inflate duration', () => {
  const repeated = [
    ...rows.slice(0, 3),
    {
      ...rows[2],
      at: 1120
    },
    ...rows.slice(3)
  ];

  const r = summarizeRep('robo', repeated, .4);

  assert.equal(r.observedMs, 250);
  assert.equal(r.acceptedSamples, 6);
});

test('Missing signal reduces observation coverage', () => {
  const interrupted = rows.map((row, index) =>
    index === 2
      ? { ...row, valid: false }
      : row
  );

  const r = summarizeRep('frog', interrupted, .4);

  assert.equal(r.observedMs, 150);
  assert.ok(Math.abs(r.coverage - .6) < 1e-9);
});

test('Weak EMG does not accumulate activation', () => {
  const weak = rows.map(row => ({
    ...row,
    emg: .1
  }));

  const r = summarizeRep('robo', weak, .4);

  assert.equal(r.activeMs, 0);
  assert.equal(r.observedMs, 250);
});

test('Time weighted mean EMG', () => {
  const r = summarizeRep('robo', [
    sample(1, 1000, .2, .2),
    sample(2, 1050, .4, .4),
    sample(3, 1150, .8, .8)
  ], .4);

  const expected =
    (.3 * 50 + .6 * 100) / 150;

  assert.ok(
    Math.abs(
      r.phases.flexion.meanEmg - expected
    ) < 1e-9
  );
});

test('Long sampling gap excluded', () => {
  const r = summarizeRep('frog', [
    sample(1, 1000, .2),
    sample(2, 1300, .8)
  ], .4);

  assert.equal(r.observedMs, 0);
  assert.equal(r.rejectedIntervals, 1);
  assert.equal(r.coverage, 0);
});

test('Empty data does not fabricate measurements', () => {
  const r = summarizeRep('robo', [], .4);

  assert.equal(r.coverage, null);
  assert.equal(r.rom.main, null);
  assert.equal(r.phases.flexion.meanEmg, null);
});

test('Invalid game rejected', () => {
  assert.throws(() =>
    summarizeRep('unknown', rows, .4)
  );
});
