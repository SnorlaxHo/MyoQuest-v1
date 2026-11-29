// MyoQuest v1 - conservative activation interval estimation.

import {
  isNewPair,
  pairSkewMs
} from './mq11_data_signalTiming';

export const MAX_ACTIVATION_GAP_MS = 150;
export const MAX_PAIR_SKEW_MS = 150;

export function activationIntervalMs(
  previous,
  current,
  threshold
) {
  if (!previous || !current ||
      !Number.isFinite(threshold)) {
    return 0;
  }

  for (const sample of [previous, current]) {
    if (!Number.isFinite(sample.q) ||
        !Number.isFinite(sample.emg) ||
        sample.q <= .28 ||
        sample.emg < threshold) {
      return 0;
    }

    const skew = pairSkewMs(
      sample.poseTiming,
      sample.emgTiming
    );

    if (skew !== null && skew > MAX_PAIR_SKEW_MS) {
      return 0;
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
    return 0;
  }

  const intervals = [
    current.poseTiming.tMs - previous.poseTiming.tMs,
    current.emgTiming.tMs - previous.emgTiming.tMs,
    current.at - previous.at
  ];

  if (intervals.some(dt =>
    !Number.isFinite(dt) ||
    dt <= 0 ||
    dt > MAX_ACTIVATION_GAP_MS
  )) {
    return 0;
  }

  return Math.min(...intervals);
}
