import { useEffect, useRef, useState } from 'react';
import { clamp, MODES } from './mq11_core_catalog';
import { angles, simPose } from './mq11_core_pose';
import { connect } from './mq11_data_bridge';
export const emptySignal = () => ({
  at: 0,
  pose: null,
  ang: null,
  value: null,
  state: 'disconnected',
  valid: false,
  trace: [],
  link: 'Offline'
});
export function useSignals({
  game,
  mode,
  url,
  active,
  control,
  threshold
}) {
  const latest = useRef({
    control,
    threshold
  });
  latest.current = {
    control,
    threshold
  };
  const [frame, setFrame] = useState(emptySignal);
  useEffect(() => {
    if (!active) {
      setFrame(previous => ({ ...previous, state: 'paused', fresh: false, valid: false }));
      return;
    }
    let packet = null,
      link = mode === 'sim' ? 'On device' : 'Connecting',
      q = 0,
      smooth = null,
      lastUpdate = performance.now(),
      lastSeq = -1,
      filterAt = null;
    let trace = [],
      cancel = null;
    const sources = MODES[mode];
    if (mode !== 'sim') cancel = connect(url, (status, d) => {
      link = status;
      packet = d;
      if (!d) {
        lastSeq = -1;
        smooth = null;
        filterAt = null;
      }
    });
    const tick = () => {
      const at = performance.now(),
        dt = Math.min(120, at - lastUpdate);
      lastUpdate = at;
      const {
        control: c,
        threshold: th
      } = latest.current;
      q += clamp(c.target - q, -dt / 760, dt / 760);
      if (mode === 'sim' && c.fault === 'lost') {
        smooth = null;
        filterAt = null;
        trace = [...trace.slice(-69), null];
        setFrame({ ...emptySignal(), at, trace, fresh: false, link: 'Simulated signal loss' });
        return;
      }
      const pose = sources.pose === 'sim' ? simPose(game, q) : packet?.pose;
      const ang = angles(pose, game);
      const proxy = sources.pose === 'sim' ? q : ang ? clamp((175 - ang.main) / 75) : 0;
      const value = sources.emg === 'sim' ? .065 + .68 * (mode === 'sim' && c.fault === 'weak' ? 0 : proxy) + .012 * Math.sin(at * .028) : packet?.emg.value;
      const status = sources.emg === 'sim' ? 'ok' : packet?.emg.status ?? 'disconnected';
      const fresh = mode === 'sim' || packet && packet.seq !== lastSeq;
      if (packet) lastSeq = packet.seq;
      if (status !== 'ok' || !Number.isFinite(value)) {
        smooth = null;
        filterAt = null;
      } else if (fresh) {
        const elapsed = filterAt === null ? 0 : Math.max(0, at - filterAt);
        smooth = smooth === null ? value : smooth + (1 - Math.exp(-elapsed / 100)) * (value - smooth);
        filterAt = at;
      }
      trace = [...trace.slice(-69), smooth];
      const state = smooth === null ? status === 'ok' ? 'invalid' : status : smooth >= (th ?? .25) ? 'active' : 'inactive';
      setFrame({
        at,
        pose,
        ang,
        value: smooth,
        state,
        valid: !!(ang && smooth !== null && (mode === 'sim' || packet)),
        fresh,
        trace,
        link
      });
    };
    const timer = setInterval(tick, 50);
    tick();
    return () => {
      clearInterval(timer);
      cancel?.();
    };
  }, [game, mode, url, active]);
  return frame;
}
