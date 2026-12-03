import { clamp } from './catalog.js';
export const neutral = () => ({
  phase: 'reset',
  reps: 0,
  activeMs: 0,
  peakMs: 0,
  neutralMs: 0,
  started: 0,
  last: null,
  feedback: 'Return to your starting position'
});
export function invalidate(s, message) {
  return {
    ...neutral(),
    reps: s.reps,
    feedback: message
  };
}
const median = xs => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
export function profile(
  rest, work, game, sensitivity = .35, rmsCalibration = null
) {
  const distributionRms =
    rmsCalibration?.method === 'distribution-v1';

  if (distributionRms && (
    !Number.isFinite(rmsCalibration.noiseFloor) ||
    !Number.isFinite(rmsCalibration.rest) ||
    !Number.isFinite(rmsCalibration.span) ||
    rmsCalibration.span <= 0 ||
    !Number.isFinite(rmsCalibration.workP20) ||
    rmsCalibration.workP20 <= rmsCalibration.noiseFloor
  )) {
    throw Error('Invalid RMS separation profile');
  }

  const summarize = rows => ({
    main: median(rows.map(x => x.main)),
    hip: median(rows.map(x => x.hip)),
    emg: median(rows.map(x => x.emg))
  });
  if (rest.length < 12 || work.length < 12) throw Error('Signal interrupted. Capture both positions again.');
  const a = summarize(rest),
    b = summarize(work);
  for (const rows of [rest, work]) {
    const fields = game === 'frog' ? ['main', 'hip', 'emg'] : ['main', 'emg'];
    for (const key of fields) {
      const values = rows.map(row => row[key]).sort((x, y) => x - y);
      if (!values.every(Number.isFinite)) throw Error('Invalid capture. Check both input channels.');
      const spread = values[Math.floor(values.length * .9)] - values[Math.floor(values.length * .1)];
      const validatedWorkRms =
        distributionRms && rows === work && key === 'emg';

      if (!validatedWorkRms &&
          spread > (key === 'emg' ? .22 : 12)) throw Error('Signal varied during capture. Hold a comfortable, steady position and try again.');
    }
  }
  if (a.main - b.main < 18 || game === 'frog' && a.hip - b.hip < 12) throw Error('Positions looked too similar. Check your side view and repeat within a comfortable range.');
  if (b.emg - a.emg < .025) throw Error('Muscle signals overlapped. Check the sensor and repeat both captures.');
  return {
    rest: a,
    work: b,
    threshold: Math.max(
      a.emg + (b.emg - a.emg) * sensitivity,
      distributionRms
        ? clamp(
            (rmsCalibration.noiseFloor -
             rmsCalibration.rest) /
             rmsCalibration.span
          )
        : 0
    )
  };
}
export function travel(ang, cal, returning = false) {
  if (!ang || !cal) return 0;
  const normalized = k => clamp((cal.rest[k] - ang[k]) / (cal.rest[k] - cal.work[k]));
  return ang.hip == null ? normalized('main') : (returning ? Math.max : Math.min)(normalized('main'), normalized('hip'));
}
export function advance(prev, {
  at,
  q,
  returnQ = q,
  emg,
  threshold,
  valid,
  activationMs
}) {
  if (!valid) return invalidate(prev, 'Signal lost · return to start');
  if (prev.last !== null && (at <= prev.last || at - prev.last > 350)) return invalidate(prev, 'Signal interrupted · return to start');
  const dt = prev.last === null ? 0 : at - prev.last;
  const s = {
    ...prev,
    last: at
  };
  if (s.phase === 'reset') {
    s.neutralMs = returnQ <= .16 ? s.neutralMs + dt : 0;
    if (s.neutralMs >= 220) {
      s.phase = 'ready';
      s.feedback = 'Ready for your next movement';
    }
    return s;
  }
  if (s.phase === 'ready') {
    if (q < .22) return s;
    s.phase = 'moving';
    s.started = at;
    s.activeMs = 0;
    s.peakMs = 0;
    s.neutralMs = 0;
    s.feedback = 'Follow through at your own pace';
  }
  // Explicit sensor-based duration takes precedence.
  // Keep compatibility with existing engine callers.
  const observedActivationMs =
    activationMs === undefined
      ? dt
      : Number.isFinite(activationMs)
        ? Math.max(0, Math.min(dt, activationMs))
        : 0;

  if (q > .28 && emg >= threshold) {
    s.activeMs += observedActivationMs;
  }
  if (s.phase === 'moving') {
    s.peakMs = q >= .72 ? s.peakMs + dt : 0;
    if (s.peakMs >= 140) {
      s.phase = 'return';
      s.feedback = 'Return smoothly to the start';
    } else if (q < .16) return invalidate(s, 'Partial movement · try again when ready');
  }
  if (s.phase === 'return' && returnQ <= .16) {
    s.neutralMs += dt;
    if (s.neutralMs >= 160) {
      if (s.activeMs < 140 || at - s.started < 650) return invalidate(s, 'Movement missed · check pace and muscle signal');
      return {
        ...neutral(),
        reps: s.reps + 1,
        feedback: 'Movement complete',
        last: at
      };
    }
  } else if (s.phase === 'return') s.neutralMs = 0;
  return s;
}
