import test from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../src/data/protocol.js';

function packet(overrides = {}) {
  return JSON.stringify({
    v: 1,
    origin: 'acquisition',
    seq: 10,
    t: 5000,
    pose: null,
    emg: {
      status: 'ok',
      value: 0.5
    },
    ...overrides
  });
}

test('Legacy packet compatibility', () => {
  const d = decode(packet());

  assert.equal(d.emg.status, 'ok');
  assert.equal(d.emg.value, 0.5);
  assert.equal(d.timing, undefined);
});

test('Independent sensor timing preservation', () => {
  const timing = {
    pose: { seq: 12, t_ms: 4950, age_ms: 50 },
    emg: { seq: 45, t_ms: 4980, age_ms: 20 }
  };

  const d = decode(packet({ timing }));

  assert.deepEqual(d.timing, timing);
});

test('Malformed timing rejected', () => {
  const d = decode(packet({
    timing: {
      pose: { seq: -1, t_ms: 4950, age_ms: 50 },
      emg: { seq: 45, t_ms: 4980, age_ms: 301 }
    }
  }));

  assert.equal(d.timing.pose, null);
  assert.equal(d.timing.emg, null);
});

test('Missing sensor timing handled', () => {
  const d = decode(packet({
    timing: {
      pose: null,
      emg: null
    }
  }));

  assert.equal(d.timing.pose, null);
  assert.equal(d.timing.emg, null);
});

test('Serial diagnostic metadata preserved', () => {
  const d = decode(packet({
    emg: {
      status: 'invalid',
      source: 'sim',
      transport: 'serial',
      sample_seq: 10,
      device_t_ms: 200,
      received_t_ms: 4980,
      adc: 512,
      adc_fraction: 512 / 1023
    }
  }));

  assert.equal(d.emg.source, 'sim');
  assert.equal(d.emg.transport, 'serial');
  assert.equal(d.emg.sample_seq, 10);
  assert.equal(d.emg.device_t_ms, 200);
  assert.equal(d.emg.received_t_ms, 4980);
  assert.equal(d.emg.adc, 512);
  assert.equal(d.emg.adc_fraction, 512 / 1023);
});

test('Simulated EMG cannot become physical EMG', () => {
  const d = decode(packet({
    emg: {
      status: 'ok',
      value: 0.8,
      source: 'sim',
      transport: 'serial'
    }
  }));

  assert.equal(d.emg.status, 'invalid');
  assert.equal(d.emg.value, null);
});

test('Bench EMG cannot become physical EMG', () => {
  const d = decode(packet({
    emg: {
      status: 'ok',
      value: 0.8,
      source: 'bench',
      transport: 'serial'
    }
  }));

  assert.equal(d.emg.status, 'invalid');
  assert.equal(d.emg.value, null);
});

test('Old packets remain rejected', () => {
  const previous = decode(packet());

  assert.throws(() => decode(packet(), previous));
});
