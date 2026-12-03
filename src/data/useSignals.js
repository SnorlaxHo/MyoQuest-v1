import { useEffect, useRef, useState } from 'react';
import { clamp, MODES } from '../core/catalog.js';
import { angles, simPose } from '../core/pose.js';
import { connect } from './bridge.js';
import {createBenchNormalizer,normalizeRms} from '../core/rmsCalibration.js';
import {
  channelObservation,
  isNewObservation,
  isNewPair,
  pairSkewMs
} from './signalTiming.js';
import {emptyWindow, updateWindow} from './monitor.js';
export const emptySignal = () => ({
  at: 0,
  pose: null,
  ang: null,
  value: null,
  state: 'disconnected',
  valid: false,
  fresh: false,
  poseFresh: false,
  emgFresh: false,
  poseTiming: null,
  emgTiming: null,
  pairSkew: null,
  trace: [],
  benchRms: null,
  benchTrace: [],
  benchConnected: false,
  benchDiagnostic: null,
  rmsEvaluation: false,
  rmsRaw: null,
  rmsSession: null,
  captureValid: false,
  window: emptyWindow(),
  link: 'Offline'
});
export function useSignals({
  game,
  mode,
  url,
  active,
  control,
  threshold,
  rmsCalibration
}) {
  const latest = useRef({
    control,
    threshold
  });
  latest.current = {
    control,
    threshold,
    rmsCalibration
  };
  const [frame, setFrame] = useState(emptySignal);
  useEffect(() => {
    if (!active) {
      setFrame(previous => ({ ...previous, state: 'paused', fresh: false, valid: false,
        benchRms: null, benchTrace: [],
        benchConnected: false, benchDiagnostic: null,
        rmsRaw: null, rmsSession: null,
        captureValid: false }));
      return;
    }
    let packet = null,
      link = mode === 'sim' ? 'On device' : 'Connecting',
      q = 0,
      smooth = null,
      lastUpdate = performance.now(),
      packetReceivedAt = null,
      lastPose = null,
      lastEmg = null,
      lastPair = null,
      filterAt = null;
    let window = emptyWindow();
    let benchTrace = [];
    const benchNormalizer = createBenchNormalizer();
    let rmsEvaluation = false;
    let lastRmsSession = null;
    let trace = [],
      cancel = null;
    const sources = MODES[mode];
    if (mode !== 'sim') cancel = connect(url, (status, d) => {
      link = status;
      packet = d;
      packetReceivedAt = d ? performance.now() : null;
      if (!d) {
        lastPose = null;
        lastEmg = null;
        lastPair = null;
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
        const lost = { ...emptySignal(), at, trace, link: 'Simulated signal loss' };
        window = updateWindow(window, lost);
        setFrame({...lost, window});
        return;
      }
      const poseTiming = channelObservation({
        packet,
        channel: 'pose',
        receivedAt: packetReceivedAt,
        now: at,
        simulated: sources.pose === 'sim'
      });

      const evaluationPacket = packet?.emg;
      const rmsCal = latest.current.rmsCalibration;

      if (mode === 'full' && (
          rmsCal ||
          evaluationPacket?.source === 'rms-eval'
      )) rmsEvaluation = true;

      let emgTiming = channelObservation({
        packet,
        channel: 'emg',
        receivedAt: packetReceivedAt,
        now: at,
        simulated: sources.emg === 'sim'
      });

      let rmsRaw = null;
      let rmsSession = null;

      if (rmsEvaluation) {
        const e = evaluationPacket;

        if (emgTiming &&
            e?.rms_eval_valid === true &&
            (!rmsCal ||
             rmsCal.session === e.rms_session)) {

          rmsRaw = e.rms_adc_counts;
          rmsSession = e.rms_session;

          if (lastRmsSession !== rmsSession) {
            lastEmg = null;
            lastPair = null;
            smooth = null;
            filterAt = null;
            lastRmsSession = rmsSession;
          }

          emgTiming = {
            ...emgTiming,
            seq: e.packet_seq
          };
        } else {
          emgTiming = null;
        }
      }

      const poseFresh =
        isNewObservation(poseTiming, lastPose);

      const emgFresh =
        isNewObservation(emgTiming, lastEmg);

      if (poseFresh) lastPose = poseTiming;
      if (emgFresh) lastEmg = emgTiming;

      const pose = poseTiming
        ? sources.pose === 'sim'
          ? simPose(game, q)
          : packet?.pose
        : null;
      const ang = angles(pose, game);
      const proxy = sources.pose === 'sim' ? q : ang ? clamp((175 - ang.main) / 75) : 0;
      const value = rmsEvaluation
        ? normalizeRms(rmsRaw, rmsCal)
        : sources.emg === 'sim' ? .065 + .68 * (mode === 'sim' && c.fault === 'weak' ? 0 : proxy) + .012 * Math.sin(at * .028) : packet?.emg.value;
      const status = rmsEvaluation
        ? Number.isFinite(value) ? 'ok' : 'invalid'
        : sources.emg === 'sim' ? 'ok' : packet?.emg.status ?? 'disconnected';
      if (!emgTiming ||
          status !== 'ok' ||
          !Number.isFinite(value)) {
        smooth = null;
        filterAt = null;
      } else if (emgFresh) {
        const elapsed = filterAt === null
          ? 0
          : Math.max(0, emgTiming.tMs - filterAt);
        smooth = smooth === null ? value : smooth + (1 - Math.exp(-elapsed / 100)) * (value - smooth);
        filterAt = emgTiming.tMs;
      }

      const captureValid = !!(
        ang && poseTiming && emgTiming &&
        (rmsEvaluation
          ? Number.isFinite(rmsRaw)
          : smooth !== null)
      );

      const valid = captureValid && smooth !== null;

      const fresh = captureValid &&
        isNewPair(poseTiming, emgTiming, lastPair);

      if (fresh) {
        lastPair = {
          pose: poseTiming,
          emg: emgTiming
        };
      }

      const physical = packet?.emg;
      const benchTiming = packet?.timing?.emg;

      const benchConnected = !!(
        mode !== 'sim' &&
        physical?.protocol === 'rms_v1' &&
        physical?.bench_valid === true &&
        Number.isFinite(physical.rms_adc_counts) &&
        Number.isFinite(packetReceivedAt) &&
        benchTiming &&
        benchTiming.age_ms +
          Math.max(0, at - packetReceivedAt) <= 300
      );

      const benchRms = benchConnected
        ? physical.rms_adc_counts
        : null;

      const benchDiagnostic = benchConnected
        ? benchNormalizer.observe(
            physical.packet_seq, benchRms
          )
        : benchNormalizer.reset();

      benchTrace = [...benchTrace.slice(-69), benchRms];

      trace = [...trace.slice(-69), smooth];
      const state = smooth === null ? status === 'ok' ? 'invalid' : status : smooth >= (th ?? .25) ? 'active' : 'inactive';
      window = updateWindow(window, {at, ang, value:mode==='pose' && !ang ? null : smooth, poseFresh, emgFresh, poseTiming, emgTiming});
      setFrame({
        window, at,
        pose,
        ang,
        value: smooth,
        state,
        valid,
        fresh,
        poseFresh,
        emgFresh,
        poseTiming,
        emgTiming,
        pairSkew: pairSkewMs(poseTiming, emgTiming),
        benchRms,
        benchTrace,
        benchConnected,
        benchDiagnostic,
        rmsEvaluation,
        rmsRaw,
        rmsSession,
        captureValid,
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
