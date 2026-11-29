import test from 'node:test';
import assert from 'node:assert/strict';

import {
  classifyPhase,
  analyzePhaseInterval
} from '../src/core/phaseAnalysis.js';

function sample(seq, time, q, emg = .7) {
  return {
    valid: true,
    at: time,
    q,
    emg,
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

test('Robo Lift flexion recognition', () => {
  assert.equal(
    classifyPhase('robo', .3, .4, 50),
    'flexion'
  );
});

test('Robo Lift extension recognition', () => {
  assert.equal(
    classifyPhase('robo', .8, .7, 50),
    'extension'
  );
});

test('Frog Leap descent recognition', () => {
  assert.equal(
    classifyPhase('frog', .3, .4, 50),
    'descent'
  );
});

test('Frog Leap ascent recognition', () => {
  assert.equal(
    classifyPhase('frog', .8, .7, 50),
    'ascent'
  );
});

test('Stable exercise position recognized as hold', () => {
  assert.equal(
    classifyPhase('robo', .8, .802, 50),
    'hold'
  );

  assert.equal(
    classifyPhase('frog', .8, .802, 50),
    'hold'
  );
});

test('Rest position distinguished from hold', () => {
  assert.equal(
    classifyPhase('frog', .02, .03, 50),
    'rest'
  );
});

test('Valid phase activation interval', () => {
  const result = analyzePhaseInterval(
    'robo',
    sample(1, 1000, .4),
    sample(2, 1050, .5),
    .4
  );

  assert.equal(result.phase, 'flexion');
  assert.equal(result.durationMs, 50);
  assert.equal(result.activeMs, 50);
  assert.equal(result.meanEmg, .7);
  assert.equal(result.timingQuality, 'host-overlap');
});

test('Weak EMG recorded without active duration', () => {
  const result = analyzePhaseInterval(
    'frog',
    sample(1, 1000, .4, .1),
    sample(2, 1050, .5, .2),
    .4
  );

  assert.equal(result.phase, 'descent');
  assert.equal(result.activeMs, 0);
  assert.equal(result.durationMs, 50);
});

test('Duplicate EMG sample excluded', () => {
  const a = sample(1, 1000, .4);
  const b = sample(2, 1050, .5);

  b.emgTiming = a.emgTiming;

  assert.equal(
    analyzePhaseInterval('robo', a, b, .4),
    null
  );
});

test('Excessive sampling gap excluded', () => {
  assert.equal(
    analyzePhaseInterval(
      'frog',
      sample(1, 1000, .4),
      sample(2, 1300, .5),
      .4
    ),
    null
  );
});

test('Shared host clock interval overlap', () => {
  const a = sample(1, 1000, .4);
  const b = sample(2, 1050, .5);

  a.emgTiming.tMs += 20;
  b.emgTiming.tMs += 20;

  const result = analyzePhaseInterval(
    'robo', a, b, .4
  );

  assert.equal(result.durationMs, 30);
  assert.equal(result.activeMs, 30);
});

test('Nonoverlapping sensor intervals excluded', () => {
  const a = sample(1, 1000, .4);
  const b = sample(2, 1050, .5);

  a.emgTiming.tMs += 100;
  b.emgTiming.tMs += 100;

  assert.equal(
    analyzePhaseInterval('robo', a, b, .4),
    null
  );
});

test('Invalid signal excluded', () => {
  const a = sample(1, 1000, .4);
  const b = sample(2, 1050, .5);

  b.valid = false;

  assert.equal(
    analyzePhaseInterval('frog', a, b, .4),
    null
  );
});

test('Mixed clocks explicitly marked as estimated', () => {
  const a = sample(1, 1000, .4);
  const b = sample(2, 1050, .5);

  a.emgTiming.clock = 'local';
  b.emgTiming.clock = 'local';

  const result = analyzePhaseInterval(
    'robo', a, b, .4
  );

  assert.equal(result.timingQuality, 'estimated');
  assert.equal(result.durationMs, 50);
});
