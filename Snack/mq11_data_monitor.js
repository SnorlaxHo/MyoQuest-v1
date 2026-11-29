// Map source ages to the app monotonic clock. Network transit is unknown.
import { MAX_ACTIVATION_GAP_MS } from './mq11_core_activation';
import { MAX_SAMPLE_AGE_MS } from './mq11_data_signalTiming';
export const WINDOW_MS = 3500;
export const emptyWindow = () => ({pose: [], emg: []});

function append(points, timing, fresh, value, at) {
  let next = points.filter(p => p.at >= at - WINDOW_MS);
  const last = next[next.length-1];
  if (!timing || !value || !Number.isFinite(timing.ageMs) || timing.ageMs > MAX_SAMPLE_AGE_MS) {
    if (last && last.data) next.push({at, data: null});
  } else if (fresh) {
    const time = at - timing.ageMs;
    if ((!last || time > last.at) && time >= at - WINDOW_MS) {
      next.push({at:time, data:value, sourceTime:timing.tMs, clock:timing.clock,
        gap:!last?.data || time-last.at > MAX_ACTIVATION_GAP_MS || last.clock !== timing.clock ||
          timing.tMs <= last.sourceTime || timing.tMs-last.sourceTime > MAX_ACTIVATION_GAP_MS});
    }
  }
  return next.slice(-96);
}
export function updateWindow(previous, frame) {
  return {
    pose:append(previous.pose, frame.poseTiming, frame.poseFresh, frame.ang, frame.at),
    emg:append(previous.emg, frame.emgTiming, frame.emgFresh,
      Number.isFinite(frame.value) ? {value:frame.value} : null, frame.at)
  };
}
export function pathFor(points, key, now, max) {
  let pen = false;
  const path = [];
  for (const point of points) {
    const v = point.data?.[key];
    if (!Number.isFinite(v) || v < 0 || v > max || point.at < now-WINDOW_MS || point.at > now) {pen=false; continue;}
    const x = 280 * (1 - (now-point.at)/WINDOW_MS);
    path.push((pen && !point.gap ? 'L' : 'M') + x.toFixed(2) + ' ' + (58-54*v/max).toFixed(2));
    pen=true;
  }
  return path.join(' ');
}
