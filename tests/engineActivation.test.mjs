import test from 'node:test';
import assert from 'node:assert/strict';

import {
  neutral,
  advance
} from '../src/core/engine.js';

function initial() {
  return {
    ...neutral(),
    phase: 'moving',
    started: 900,
    last: 1000
  };
}

function input(overrides = {}) {
  return {
    at: 1050,
    q: 0.6,
    emg: 0.7,
    threshold: 0.4,
    valid: true,
    ...overrides
  };
}

test('Sensor-based activation duration applied', () => {
  const s = advance(initial(), input({
    activationMs: 35
  }));

  assert.equal(s.activeMs, 35);
});

test('Duplicate sample adds no activation time', () => {
  const s = advance(initial(), input({
    activationMs: 0
  }));

  assert.equal(s.activeMs, 0);
});

test('Activation duration cannot exceed elapsed time', () => {
  const s = advance(initial(), input({
    activationMs: 200
  }));

  assert.equal(s.activeMs, 50);
});

test('Negative activation duration rejected', () => {
  const s = advance(initial(), input({
    activationMs: -100
  }));

  assert.equal(s.activeMs, 0);
});

test('Invalid activation duration rejected', () => {
  const s = advance(initial(), input({
    activationMs: NaN
  }));

  assert.equal(s.activeMs, 0);
});

test('Weak EMG cannot accumulate activation', () => {
  const s = advance(initial(), input({
    activationMs: 50,
    emg: 0.1
  }));

  assert.equal(s.activeMs, 0);
});

test('Insufficient movement cannot accumulate activation', () => {
  const s = advance(initial(), input({
    activationMs: 50,
    q: 0.25
  }));

  assert.equal(s.activeMs, 0);
});

test('Signal loss resets activation accumulation', () => {
  const previous = {
    ...initial(),
    activeMs: 100
  };

  const s = advance(previous, input({
    valid: false,
    activationMs: 50
  }));

  assert.equal(s.activeMs, 0);
  assert.equal(s.phase, 'reset');
});

test('Legacy engine callers remain compatible', () => {
  const s = advance(initial(), input());

  assert.equal(s.activeMs, 50);
});
