import { useEffect, useRef, useState } from 'react';
import { GOAL } from './catalog.js';
import {calibrateRmsRows} from './rmsCalibration.js';
import { neutral, advance, invalidate, profile, travel } from './engine.js';
import { useSignals } from '../data/useSignals.js';
import { activationIntervalMs } from './activation.js';
import { summarizeRep } from './repAnalysis.js';

const MAX_REP_SAMPLES = 2400;
export function useSession({
  game,
  mode,
  url,
  onFinish,
  captureDelayMs = 0
}) {
  const [stage, setStage] = useState('rest'),
    [cal, setCal] = useState(null),
    [note, setNote] = useState(''),
    [progress, setProgress] = useState(0);
  const [fraction, setFraction] = useState(.35),
    [target, setTarget] = useState(0),
    [paused, setPaused] = useState(false);
  const [state, setState] = useState(neutral),
    [seconds, setSeconds] = useState(0),
    [leap, setLeap] = useState(1);
  const [fault, setFault] = useState('normal');
  const [notice, setNotice] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const runtime = useRef({
    engine: neutral(),
    inputEvidence: {pose:false,emg:false},
    capture: null,
    pending: null,
    rest: [],
    elapsed: 0, motion: 0, invalid: 0, ranges: [], minimum: null, releaseAt: null, pickup: null,
    clock: null,
    activationPrevious: null,
    analysisRows: null,
    analysisPrevious: null,
    analysisOverflow: false,
    repetitionAnalysis: [],
    jumpAt: null,
    playStarted: null,
    ended: false
  });
  const r = runtime.current;
  const frame = useSignals({
    game,
    mode,
    url,
    active: !paused,
    control: {
      target, fault
    },
    threshold: cal?.threshold,
    rmsCalibration: cal?.rms
  });
  const q = travel(frame.ang, cal);
  function cancelCountdown() {
    r.pending = null;
    setCountdown(null);
  }

  function schedule(action) {
    if (r.pending || r.capture || r.ended) return;
    setNote('');
    r.pending = {
      action,
      until: performance.now() + captureDelayMs
    };
    setCountdown(Math.ceil(captureDelayMs / 1000));
  }

  function cancelCapture(msg) {
    cancelCountdown();
    r.capture = null;
    r.rest = [];
    setStage('rest');
    setProgress(0);
    setTarget(0);
    setNote(msg);
  }
  function clearAnalysisAttempt() {
    r.analysisRows = null;
    r.analysisPrevious = null;
    r.analysisOverflow = false;
  }

  function pause() {
    if (r.ended) return;
    if (stage === 'play' && r.engine.reps === GOAL) { finish(); return; }
    if (stage !== 'play') {
      cancelCapture('Capture interrupted. Start again when ready.');
      return;
    }
    setPaused(true);
    r.releaseAt = null;
    setTarget(0);
    r.clock = null;
    r.activationPrevious = null;
    clearAnalysisAttempt();
    r.engine = invalidate(r.engine, 'Return to start to resume');
    setState(r.engine);
  }
  function capture() {
    if (r.pending || r.capture || !['rest', 'work'].includes(stage)) return;
    if (captureDelayMs > 0) {
      schedule('capture');
      return;
    }
    beginCapture();
  }

  function beginCapture() {
    if (r.capture || !['rest', 'work'].includes(stage) || !(frame.captureValid || frame.valid)) return;
    setTarget(stage === 'work' ? 1 : 0);
    setNote('');
    r.capture = {
      stage,
      start: performance.now(),
      rows: [],
      last: null
    };
    setProgress(.001);
  }
  function start() {
    if (!cal || r.ended || r.pending || stage !== 'ready') return;
    if (captureDelayMs > 0) {
      schedule('start');
      return;
    }
    beginStart();
  }

  function beginStart() {
    if (!cal || !frame.valid || r.ended) return;
    r.engine = neutral();
    r.playStarted = performance.now();
    r.clock = null;
    r.activationPrevious = null;
    clearAnalysisAttempt();
    r.repetitionAnalysis = [];
    r.elapsed = 0;
    setTarget(0);
    setState(r.engine);
    setStage('play');
  }
  function finish() {
    if (r.ended) return;
    r.ended = true;
    const date = Date.now();
    onFinish({
      id: date.toString(36) + '-' + Math.random().toString(36).slice(2, 8),
      date,
      game,
      mode,
      reps: r.engine.reps,
      seconds: Math.round(r.elapsed / 1000),
      threshold: cal.threshold,
      rmsEvaluation: cal.rms ? {
        rest: cal.rms.rest,
        work: cal.rms.work,
        units: 'ADC counts',
        experimental: true
      } : null,
      movementSeconds: Math.round(r.motion / 1000),
      invalidAttempts: r.invalid,
      meanRange: r.ranges.length ? Math.round(r.ranges.reduce((a,b) => a+b, 0) / r.ranges.length) : null,
      sensitivity: fraction,
      inputEvidence: {...r.inputEvidence},
      analysisVersion: 1,
      repetitionAnalysis: r.repetitionAnalysis.slice()
    });
  }
  useEffect(() => {
    if (stage !== 'play' || !cal?.rms ||
        r.playStarted === null) return;

    const timer = setTimeout(
      () => finish(),
      Math.max(
        0,
        60000-(performance.now()-r.playStarted)
      )
    );

    return () => clearTimeout(timer);
  }, [stage, cal]);

  function warn(at, message, attempt) {
    setNotice({ at, message });
    if (attempt) r.invalid++;
    r.minimum = null;
    r.releaseAt = null;
  }
  useEffect(() => {
    if (r.pending) {
      const remaining = r.pending.until - frame.at;

      if (remaining > 0) {
        setCountdown(Math.max(1, Math.ceil(remaining / 1000)));
        return;
      }

      const action = r.pending.action;
      cancelCountdown();

      if (!(action === 'capture'
        ? frame.captureValid || frame.valid
        : frame.valid)) {
        setNote(mode==='pose'
          ? 'Pose not ready. Check your side view or bridge connection and retry.'
          : 'Pose or EMG unavailable. Check your position and retry.');
        return;
      }

      if (action === 'capture') beginCapture();
      else beginStart();
      return;
    }

    const c = r.capture;
    if (c) {
      if (!(frame.captureValid || frame.valid) ||
          c.last !== null && frame.at - c.last > 350) {
        cancelCapture('Signal interrupted. Check your inputs and capture again.');
        return;
      }
      if (!frame.fresh) return;
      c.last = frame.at;
      const age = frame.at - c.start;

      // Preserve timing for simulation and legacy inputs.
      // Experimental RMS: 2 s settling + 3 s capture.
      const settleMs = frame.rmsEvaluation ? 2000 : 1000;
      const captureMs = frame.rmsEvaluation ? 5000 : 2100;
      setProgress(Math.max(.001, Math.min(1, age / captureMs)));
      if (age > settleMs) c.rows.push({
        ...frame.ang,
          emg: frame.value,
          ...(frame.rmsEvaluation ? {
            rms: frame.rmsRaw,
            rmsSession: frame.rmsSession
          } : {})
      });
      if (age >= captureMs) {
        r.capture = null;
        setProgress(0);
        if (c.rows.length < 12) {
          cancelCapture('Too few fresh samples. Check the stream rate and retry.');
          return;
        }
        if (c.stage === 'rest') {
          r.rest = c.rows;
          setStage('work');
        } else {
          try {
            const usesRms = [...r.rest, ...c.rows]
              .some(row => 'rms' in row);

            if (usesRms) {
              const converted = calibrateRmsRows(
                r.rest, c.rows
              );

              setCal({
                ...profile(
                  converted.rest,
                  converted.work,
                  game,
                  fraction,
                    converted.rms
                ),
                rms: converted.rms
              });
            } else {
              setCal(profile(
                r.rest, c.rows, game, fraction
              ));
            }
            setStage('ready');
            setTarget(0);
          } catch (e) {
            cancelCapture(e.message);
          }
        }
      }
      return;
    }
    if (stage === 'play' && cal?.rms &&
        r.playStarted !== null &&
        performance.now()-r.playStarted >= 60000) {
      finish();
      return;
    }

    if (stage !== 'play' || paused || r.ended) return;
    if (r.engine.reps === GOAL) {
      const ending = Math.min(1, (frame.at - r.jumpAt) / 550);
      setLeap(ending);
      if (ending === 1) finish();
      return;
    }
    if (notice && frame.at - notice.at >= 1650) setNotice(null);
    const attempted = ['moving', 'return'].includes(r.engine.phase);
    if (!frame.valid) {
      if (r.engine.feedback !== 'Signal lost · return to start') warn(frame.at, 'Signal lost · return to start', attempted);
      r.clock = null;
      r.activationPrevious = null;
      clearAnalysisAttempt();
      r.engine = invalidate(r.engine, 'Signal lost · return to start');
      setState(r.engine);
      return;
    }
    if (!frame.fresh) return;
    for (const channel of ['pose','emg']) {
      if (frame[channel+'Timing']?.source !== 'sim') r.inputEvidence[channel]=true;
    }
    const old = r.engine;
    if (r.clock !== null) {
      const dt = frame.at - r.clock;
      if (dt > 0 && dt <= 350) { r.elapsed += dt; if (attempted) r.motion += dt; }
    }
    r.clock = frame.at;
    const activationSample = {
      at: frame.at,
      q,
      emg: frame.value,
      poseTiming: frame.poseTiming,
      emgTiming: frame.emgTiming
    };

    const activationMs = activationIntervalMs(
      r.activationPrevious,
      activationSample,
      cal.threshold
    );

    r.engine = advance(old, {
      at: frame.at,
      q,
      returnQ: travel(frame.ang, cal, true),
      emg: frame.value,
      threshold: cal.threshold,
      valid: true,
      activationMs
    });

    r.activationPrevious =
      ['moving', 'return'].includes(r.engine.phase)
        ? activationSample
        : null;
    const analysisRow = {
      ...activationSample,
      valid: true,
      ang: { ...frame.ang }
    };

    // Begin a new independent repetition record.
    if (old.phase === 'ready' &&
        r.engine.phase === 'moving') {

      const previous = r.analysisPrevious;

      r.analysisRows = previous &&
        analysisRow.at > previous.at &&
        analysisRow.at - previous.at <= 150
          ? [previous]
          : [];

      r.analysisOverflow = false;
    }

    // Collect only fresh, valid multimodal samples.
    if (r.analysisRows !== null) {
      if (r.analysisRows.length < MAX_REP_SAMPLES) {
        r.analysisRows.push(analysisRow);
      } else {
        r.analysisOverflow = true;
      }
    }

    // Finalize analysis only for a scored repetition.
    if (r.engine.reps > old.reps) {
      const metrics =
        r.analysisRows && !r.analysisOverflow
          ? summarizeRep(
              game,
              r.analysisRows,
              cal.threshold
            )
          : null;

      r.repetitionAnalysis.push({
        rep: r.engine.reps,
        sourceMode: mode,
        status: metrics
          ? 'available'
          : 'unavailable',
        reason: metrics
          ? null
          : r.analysisOverflow
            ? 'sample-limit'
            : 'missing-data',
        metrics
      });

      clearAnalysisAttempt();

    } else if (r.engine.phase === 'reset') {
      clearAnalysisAttempt();
    }

    r.analysisPrevious =
      r.engine.phase === 'ready'
        ? analysisRow
        : null;

    if (r.engine.phase === 'moving' && old.phase === 'ready') r.minimum = frame.ang.main;
    if (attempted || r.engine.phase === 'moving') r.minimum = Math.min(r.minimum ?? frame.ang.main, frame.ang.main);
    if (r.engine.phase === 'return' && old.phase !== 'return') { r.releaseAt = frame.at; r.pickup = q; }
    if (r.engine.phase === 'reset' && old.feedback !== r.engine.feedback && /^(Partial movement|Movement missed|Signal interrupted)/.test(r.engine.feedback))
      warn(frame.at, r.engine.feedback, attempted);
    if (r.engine.reps > old.reps) {
      r.jumpAt = frame.at;
      r.ranges.push(Math.max(0, cal.rest.main - r.minimum));
      r.minimum = null;
      r.releaseAt = null;
    }
    const jump = r.jumpAt === null ? 1 : Math.min(1, (frame.at - r.jumpAt) / 550);
    setLeap(jump);
    setState(r.engine);
    setSeconds(Math.floor(r.elapsed / 1000));
  }, [frame]);
  return {
    stage,
    fault, setFault, notice,
    release: r.releaseAt === null ? null : Math.min(1, Math.max(0,(frame.at-r.releaseAt)/520)), releaseQ: r.pickup,
    cal,
    note,
    progress,
    fraction,
    setFraction,
    target,
    setTarget,
    paused,
    pause,
    resume: () => {
      setPaused(false);
      r.clock = null;
      r.activationPrevious = null;
    },
    state,
    seconds,
    leap,
    frame,
    q,
    capture,
    countdown,
    cancelCountdown,
    start,
    finish
  };
}
