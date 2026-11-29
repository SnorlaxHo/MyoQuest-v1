import test from 'node:test';
import assert from 'node:assert/strict';

import {
  activationIntervalMs
} from '../src/core/activation.js';

function sample(seq, time, overrides = {}) {
  return {
    at: time,
    q: 0.8,
    emg: 0.7,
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
    },
    ...overrides
  };
}

const a = sample(1, 1000);
const b = sample(2, 1050);
const threshold = 0.4;

test('Valid activation interval', () => {
  assert.equal(
    activationIntervalMs(a, b, threshold), 50
  );
});

test('First observation cannot add time', () => {
  assert.equal(
    activationIntervalMs(null, b, threshold), 0
  );
});

test('Repeated EMG sample excluded', () => {
  assert.equal(
    activationIntervalMs(a, {
      ...b,
      emgTiming: a.emgTiming
    }, threshold), 0
  );
});

test('Repeated pose sample excluded', () => {
  assert.equal(
    activationIntervalMs(a, {
      ...b,
      poseTiming: a.poseTiming
    }, threshold), 0
  );
});

test('Insufficient EMG excluded', () => {
  assert.equal(
    activationIntervalMs(a, {
      ...b,
      emg: 0.2
    }, threshold), 0
  );
});

test('Insufficient movement excluded', () => {
  assert.equal(
    activationIntervalMs(a, {
      ...b,
      q: 0.1
    }, threshold), 0
  );
});

test('Activation onset not counted retrospectively', () => {
  assert.equal(
    activationIntervalMs({
      ...a,
      emg: 0.1
    }, b, threshold), 0
  );
});

test('Long signal gap excluded', () => {
  assert.equal(
    activationIntervalMs(
      a, sample(2, 1300), threshold
    ), 0
  );
});

test('Sensor clock skew excluded', () => {
  const current = {
    ...b,
    emgTiming: {
      ...b.emgTiming,
      tMs: 1250
    }
  };

  assert.equal(
    activationIntervalMs(a, current, threshold), 0
  );
});

test('Conservative interval estimation', () => {
  const current = {
    ...b,
    emgTiming: {
      ...b.emgTiming,
      tMs: 1040
    }
  };

  assert.equal(
    activationIntervalMs(a, current, threshold), 40
  );
});

test('Missing sensor timing excluded', () => {
  assert.equal(
    activationIntervalMs(a, {
      ...b,
      emgTiming: null
    }, threshold), 0
  );
});

test('Out-of-order samples excluded', () => {
  assert.equal(
    activationIntervalMs(b, a, threshold), 0
  );
});
