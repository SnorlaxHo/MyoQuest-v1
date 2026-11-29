import test from 'node:test';
import assert from 'node:assert/strict';

import {
  channelObservation,
  isNewObservation,
  isNewPair,
  pairSkewMs
} from '../src/data/signalTiming.js';

const packet = {
  seq: 100,
  t: 5000,
  timing: {
    pose: {
      seq: 30,
      t_ms: 4950,
      age_ms: 50
    },
    emg: {
      seq: 80,
      t_ms: 4980,
      age_ms: 20
    }
  }
};

function observation(channel, overrides = {}) {
  return channelObservation({
    packet,
    channel,
    receivedAt: 1000,
    now: 1020,
    ...overrides
  });
}

test('Independent sensor timestamps', () => {
  const pose = observation('pose');
  const emg = observation('emg');

  assert.equal(pose.seq, 30);
  assert.equal(emg.seq, 80);
  assert.equal(pose.tMs, 4950);
  assert.equal(emg.tMs, 4980);
});

test('Sample age includes local elapsed time', () => {
  assert.equal(observation('pose').ageMs, 70);
  assert.equal(observation('emg').ageMs, 40);
});

test('Stale sensor samples rejected', () => {
  assert.equal(
    observation('pose', { now: 1300 }),
    null
  );
});

test('Repeated sensor sample rejected', () => {
  const emg = observation('emg');

  assert.equal(
    isNewObservation(emg, emg),
    false
  );
});

test('New EMG sample recognized', () => {
  const emg = observation('emg');

  const next = {
    ...emg,
    seq: 81,
    tMs: 5000
  };

  assert.equal(
    isNewObservation(next, emg),
    true
  );
});

test('Both channels must update for a new pair', () => {
  const pose = observation('pose');
  const emg = observation('emg');

  const previous = { pose, emg };

  const newPose = {
    ...pose,
    seq: 31,
    tMs: 5000
  };

  const newEmg = {
    ...emg,
    seq: 81,
    tMs: 5020
  };

  assert.equal(
    isNewPair(newPose, emg, previous),
    false
  );

  assert.equal(
    isNewPair(newPose, newEmg, previous),
    true
  );
});

test('Sensor time difference calculated', () => {
  assert.equal(
    pairSkewMs(
      observation('pose'),
      observation('emg')
    ),
    30
  );
});

test('Missing sensor timing rejected', () => {
  assert.equal(
    observation('emg', {
      packet: {
        ...packet,
        timing: { emg: null }
      }
    }),
    null
  );
});

test('Simulation remains independent', () => {
  const sample = observation('emg', {
    packet: null,
    simulated: true
  });

  assert.equal(sample.source, 'sim');
  assert.equal(sample.ageMs, 0);

  assert.equal(
    pairSkewMs(observation('pose'), sample),
    null
  );
});

test('Legacy packet compatibility', () => {
  const sample = observation('pose', {
    packet: {
      seq: 20,
      t: 5000
    }
  });

  assert.equal(sample.source, 'legacy');
  assert.equal(sample.seq, 20);
});

test('Disconnected stream rejected', () => {
  assert.equal(
    observation('pose', { packet: null }),
    null
  );
});

test('Out-of-order sample rejected', () => {
  const emg = observation('emg');

  assert.equal(
    isNewObservation(
      { ...emg, seq: 79 },
      emg
    ),
    false
  );
});
