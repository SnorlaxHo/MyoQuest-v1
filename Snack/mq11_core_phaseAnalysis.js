// MyoQuest v1 - phase-specific exercise analysis.

import {
  isNewPair,
  pairSkewMs
} from './mq11_data_signalTiming';

import {
  MAX_ACTIVATION_GAP_MS,
  MAX_PAIR_SKEW_MS
} from './mq11_core_activation';

export const MIN_PHASE_SPEED = 0.15;

export const PHASES = {
  robo: {
    forward: 'flexion',
    backward: 'extension',
    hold: 'hold'
  },
  frog: {
    forward: 'descent',
    backward: 'ascent',
    hold: 'hold'
  }
};

export function classifyPhase(
  game, previousQ, currentQ, dtMs
) {
  const phases = PHASES[game];

  if (!phases ||
      !Number.isFinite(previousQ) ||
      !Number.isFinite(currentQ) ||
      !Number.isFinite(dtMs) ||
      dtMs <= 0 ||
      dtMs > MAX_ACTIVATION_GAP_MS ||
      previousQ < 0 || previousQ > 1 ||
      currentQ < 0 || currentQ > 1) {
    return null;
  }

  if (Math.max(previousQ, currentQ) <= .16) {
    return 'rest';
  }

  const speed =
    (currentQ - previousQ) / (dtMs / 1000);

  if (speed >= MIN_PHASE_SPEED) {
    return phases.forward;
  }

  if (speed <= -MIN_PHASE_SPEED) {
    return phases.backward;
  }

  return Math.min(previousQ, currentQ) >= .28
    ? phases.hold
    : 'transition';
}

export function analyzePhaseInterval(
  game, previous, current, threshold
) {
  if (!previous || !current ||
      previous.valid !== true ||
      current.valid !== true ||
      !Number.isFinite(threshold) ||
      threshold < 0 || threshold > 1) {
    return null;
  }

  for (const sample of [previous, current]) {
    if (!Number.isFinite(sample.emg) ||
        sample.emg < 0 || sample.emg > 1) {
      return null;
    }

    const skew = pairSkewMs(
      sample.poseTiming,
      sample.emgTiming
    );

    if (skew !== null && skew > MAX_PAIR_SKEW_MS) {
      return null;
    }
  }

  if (!isNewPair(
    current.poseTiming,
    current.emgTiming,
    {
      pose: previous.poseTiming,
      emg: previous.emgTiming
    }
  )) {
    return null;
  }

  const poseDt =
    current.poseTiming.tMs -
    previous.poseTiming.tMs;

  const emgDt =
    current.emgTiming.tMs -
    previous.emgTiming.tMs;

  const appDt = current.at - previous.at;

  const intervals = [poseDt, emgDt, appDt];

  if (intervals.some(dt =>
    !Number.isFinite(dt) ||
    dt <= 0 ||
    dt > MAX_ACTIVATION_GAP_MS
  )) {
    return null;
  }

  let durationMs = Math.min(...intervals);

  const sharedHostClock = [
    previous.poseTiming,
    previous.emgTiming,
    current.poseTiming,
    current.emgTiming
  ].every(sample => sample.clock === 'host');

  if (sharedHostClock) {
    const overlap =
      Math.min(
        current.poseTiming.tMs,
        current.emgTiming.tMs
      ) -
      Math.max(
        previous.poseTiming.tMs,
        previous.emgTiming.tMs
      );

    durationMs = Math.min(durationMs, overlap);
  }

  if (durationMs <= 0) return null;

  const phase = classifyPhase(
    game, previous.q, current.q, poseDt
  );

  if (!phase) return null;

  return {
    phase,
    durationMs,
    meanEmg: (previous.emg + current.emg) / 2,
    activeMs:
      previous.emg >= threshold &&
      current.emg >= threshold
        ? durationMs
        : 0,
    timingQuality: sharedHostClock
      ? 'host-overlap'
      : 'estimated'
  };
}
