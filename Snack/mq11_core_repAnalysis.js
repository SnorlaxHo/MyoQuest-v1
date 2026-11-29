// MyoQuest v1 - repetition-level exercise assessment.

import {
  PHASES,
  analyzePhaseInterval
} from './mq11_core_phaseAnalysis';

import {
  isNewPair
} from './mq11_data_signalTiming';

function emptyPhase() {
  return {
    durationMs: 0,
    activeMs: 0,
    weightedEmg: 0,
    intervals: 0
  };
}

function angleRange(values) {
  if (values.length < 2) return null;

  return Math.max(...values) -
    Math.min(...values);
}

export function summarizeRep(
  game, rows, threshold
) {
  const config = PHASES[game];

  if (!config ||
      !Array.isArray(rows) ||
      !Number.isFinite(threshold) ||
      threshold < 0 || threshold > 1) {
    throw Error('Invalid repetition analysis input');
  }

  const phases = Object.fromEntries(
    [
      config.forward,
      config.hold,
      config.backward,
      'rest',
      'transition'
    ].map(name => [name, emptyPhase()])
  );

  const mainAngles = [];
  const hipAngles = [];

  let previous = null;
  let lastAccepted = null;
  let firstAt = null;
  let lastAt = null;
  let observedMs = 0;
  let activeMs = 0;
  let acceptedSamples = 0;
  let rejectedIntervals = 0;
  let estimatedIntervals = 0;

  for (const row of rows) {
    if (!row || !Number.isFinite(row.at)) {
      previous = null;
      continue;
    }

    if (lastAt !== null && row.at < lastAt) {
      previous = null;
      continue;
    }

    if (firstAt === null) firstAt = row.at;
    lastAt = row.at;

    if (row.valid !== true ||
        !row.poseTiming ||
        !row.emgTiming ||
        !Number.isFinite(row.q) ||
        row.q < 0 || row.q > 1 ||
        !Number.isFinite(row.emg) ||
        row.emg < 0 || row.emg > 1) {
      previous = null;
      continue;
    }

    if (!isNewPair(
      row.poseTiming,
      row.emgTiming,
      lastAccepted
    )) {
      continue;
    }

    lastAccepted = {
      pose: row.poseTiming,
      emg: row.emgTiming
    };

    acceptedSamples++;

    if (Number.isFinite(row.ang?.main) &&
        row.ang.main >= 0 &&
        row.ang.main <= 180) {
      mainAngles.push(row.ang.main);
    }

    if (game === 'frog' &&
        Number.isFinite(row.ang?.hip) &&
        row.ang.hip >= 0 &&
        row.ang.hip <= 180) {
      hipAngles.push(row.ang.hip);
    }

    if (previous) {
      const interval = analyzePhaseInterval(
        game, previous, row, threshold
      );

      if (interval) {
        const phase = phases[interval.phase];

        phase.durationMs += interval.durationMs;
        phase.activeMs += interval.activeMs;
        phase.weightedEmg +=
          interval.meanEmg * interval.durationMs;
        phase.intervals++;

        observedMs += interval.durationMs;
        activeMs += interval.activeMs;

        if (interval.timingQuality === 'estimated') {
          estimatedIntervals++;
        }
      } else {
        rejectedIntervals++;
      }
    }

    previous = row;
  }

  const durationMs =
    firstAt === null || lastAt === null
      ? 0
      : Math.max(0, lastAt - firstAt);

  const resultPhases = {};

  for (const [name, phase] of Object.entries(phases)) {
    resultPhases[name] = {
      durationMs: phase.durationMs,
      activeMs: phase.activeMs,
      meanEmg: phase.durationMs > 0
        ? phase.weightedEmg / phase.durationMs
        : null,
      intervals: phase.intervals
    };
  }

  return {
    game,
    durationMs,
    observedMs,
    activeMs,
    coverage: durationMs > 0
      ? Math.min(1, observedMs / durationMs)
      : null,
    rom: {
      main: angleRange(mainAngles),
      hip: game === 'frog'
        ? angleRange(hipAngles)
        : null
    },
    acceptedSamples,
    rejectedIntervals,
    estimatedIntervals,
    phases: resultPhases
  };
}
