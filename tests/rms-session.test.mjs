// Real React hooks and simulation clocks in memory. No native view or browser is mounted.
import test from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {useSession} from '../src/core/useSession.js';
const host={nodeType:1,nodeName:'DIV',tagName:'DIV',namespaceURI:'http://www.w3.org/1999/xhtml',addEventListener(){},removeEventListener(){}};
const doc={nodeType:9,addEventListener(){},documentElement:host,activeElement:null,defaultView:{HTMLIFrameElement:class {}}};
host.ownerDocument=doc;
globalThis.window=doc.defaultView;globalThis.document=doc;globalThis.IS_REACT_ACT_ENVIRONMENT=true;

import {
  createRmsCalibration,
  normalizeRms
} from '../src/core/rmsCalibration.js';

// Independent sensor timing integration tests.
// All observations are synthetic test fixtures.

for (const game of ['robo', 'frog']) {
  test(game + ' synthetic RMS session integration', async t => {

    const { simPose } = await import('../src/core/pose.js');

    let now = 1000;
    let id = 0;
    let current;
    let socket;
    let seq = 0;
    let liveQ = 0;

    let poseSeq = 0;
    let emgSeq = 0;
    let poseTime = now;
    let emgTime = now;

    let freezePose = false;
    let freezeEmg = false;
    let skew = 0;
    let bench = true;
    let result = null;

    const rmsCal = createRmsCalibration(
      Array(20).fill(5),
      Array(20).fill(105)
    );

    const timers = new Map();

    t.mock.method(
      performance, 'now', () => now
    );

    t.mock.method(
      globalThis, 'setInterval',
      (fn, period) => {
        timers.set(++id, { fn, period });
        return id;
      }
    );

    t.mock.method(
      globalThis, 'clearInterval',
      key => timers.delete(key)
    );

    const original = globalThis.WebSocket;

    class FixtureSocket {
      constructor() {
        socket = this;
      }

      close() {
        this.onclose?.();
      }
    }

    globalThis.WebSocket = FixtureSocket;

    async function tick(n) {
      for (let i = 0; i < n; i++) {
        now += 50;

        if (!freezePose) {
          poseSeq++;
          poseTime = now - skew;
        }

        if (!freezeEmg) {
          emgSeq++;
          emgTime = now;
        }

        socket.onmessage({
          data: JSON.stringify({
            v: 1,
            origin: 'acquisition',
            seq: ++seq,
            t: now,
            pose: simPose(game, liveQ),
            emg: bench ? {
                status: 'invalid',
                source: 'bench',
                transport: 'ble',
                protocol: 'rms_v1',
                bench_valid: true,
                packet_seq: emgSeq,
                device_t_us: emgTime * 1000,
                sample_count: emgSeq * 50,
                max_gap_us: 1100,
                adc_errors: 0,
                adc: 1090,
                rms_adc_counts: 5
              } : {
                status: 'ok',
                value: normalizeRms(
                  5 + liveQ * 100, rmsCal
                )
              },
            timing: {
              pose: {
                seq: poseSeq,
                t_ms: poseTime,
                age_ms: now - poseTime
              },
              emg: {
                seq: emgSeq,
                t_ms: emgTime,
                age_ms: now - emgTime
              }
            }
          })
        });

        await act(async () => {
          for (const { fn, period }
            of [...timers.values()]) {
            if (now % period === 0) fn();
          }
        });
      }
    }

    function Model() {
      current = useSession({
        game,
        mode: 'full',
        url: 'ws://fixture',
        onFinish: row => { result = row; }
      });

      return null;
    }

    const root = createRoot(host);

    try {
      await act(async () =>
        root.render(React.createElement(Model))
      );

      socket.onopen();
      await tick(4);

      // Diagnostic bench data must not drive scoring.
      assert.equal(current.frame.benchConnected, true);
      assert.equal(current.frame.benchRms, 5);
      assert.equal(current.frame.valid, false);
      assert.equal(current.frame.value, null);

      await act(async () => current.capture());
      await tick(46);
      assert.equal(current.stage, 'rest');

      // Synthetic normalized RMS fixture only.
      bench = false;
      await tick(25);

      assert.equal(current.frame.valid, true);

      // 1. Calibration
      await act(async () => current.capture());
      await tick(46);
      assert.equal(current.stage, 'work');

      liveQ = 1;
      await act(async () => current.capture());
      await tick(46);
      assert.equal(current.stage, 'ready');

      // 2. Begin movement
      liveQ = 0;
      await act(async () => current.start());
      await tick(25);

      liveQ = 1;
      await tick(24);

      assert.equal(current.state.phase, 'return');
      assert.ok(current.state.activeMs > 0);

      // 3. Repeated EMG sample
      let activeBefore = current.state.activeMs;

      freezeEmg = true;
      await tick(3);

      assert.equal(current.frame.emgFresh, false);
      assert.equal(current.frame.fresh, false);
      assert.equal(current.state.activeMs, activeBefore);

      freezeEmg = false;
      await tick(3);

      // 4. Repeated pose sample
      activeBefore = current.state.activeMs;

      freezePose = true;
      await tick(3);

      assert.equal(current.frame.poseFresh, false);
      assert.equal(current.frame.fresh, false);
      assert.equal(current.state.activeMs, activeBefore);

      // 5. Expired sensor sample
      await tick(8);

      assert.equal(current.frame.valid, false);
      assert.equal(current.state.phase, 'reset');
      assert.equal(current.state.reps, 0);

      // 6. Recover both channels
      freezePose = false;
      liveQ = 0;
      await tick(30);

      assert.equal(current.frame.valid, true);

      // 7. Excessive sensor time difference
      skew = 200;
      await tick(12);

      liveQ = 1;
      await tick(24);

      assert.equal(current.frame.pairSkew, 200);
      assert.equal(current.state.activeMs, 0);

      liveQ = 0;
      await tick(30);

      assert.equal(current.state.reps, 0);

      // 8. Restore timing and complete a valid rep
      skew = 0;
      await tick(25);

      liveQ = 1;
      await tick(24);

      liveQ = 0;
      await tick(30);

      assert.equal(current.state.reps, 1);

      for (let i = 2; i <= 6; i++) {
        liveQ = 1;
        await tick(24);

        liveQ = 0;
        await tick(30);

        assert.equal(current.state.reps, i);
      }

      await tick(20);

      assert.ok(result);
      assert.equal(result.reps, 6);
      assert.equal(result.reps * 100, 600);
      assert.equal(result.repetitionAnalysis.length, 6);

    } finally {
      await act(async () => root.unmount());
      globalThis.WebSocket = original;
    }
  });
}
