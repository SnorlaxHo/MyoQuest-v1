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
for(const game of ['robo','frog'])test(game+' session hook completes calibration, pause/resume and six scored repetitions',async t=>{
 let now=1000,id=0,current,result,finished=0;
 const timers=new Map();
 t.mock.method(performance,'now',()=>now);
 t.mock.method(globalThis,'setInterval',fn=>{timers.set(++id,fn);return id;});
 t.mock.method(globalThis,'clearInterval',key=>timers.delete(key));
 async function tick(n){for(let i=0;i<n;i++){now+=50;await act(async()=>{for(const f of [...timers.values()])f();});}}
 function Model(){current=useSession({game,mode:'sim',url:'',onFinish:r=>{result=r;finished++;}});return null;}
 const root=createRoot(host);
 try{
  await act(async()=>root.render(React.createElement(Model)));await tick(4);
  await act(async()=>current.capture());await tick(46);assert.equal(current.stage,'work');
  await act(async()=>current.capture());await tick(46);assert.equal(current.stage,'ready');
  await act(async()=>current.start());await tick(26);
  await act(async()=>current.setTarget(1));await tick(24);
  await act(async()=>current.pause());await tick(20);
  await act(async()=>current.resume());await tick(25);assert.equal(current.state.reps,0);
  for(let i=1;i<=6;i++){
   await act(async()=>current.setTarget(1));await tick(24);
   assert.equal(current.frame.state,'active');
   await act(async()=>current.setTarget(0));await tick(33);assert.equal(current.state.reps,i);
  }
  assert.equal(finished,1);assert.equal(result.mode,'sim');assert.equal(result.game,game);
  assert.equal(result.reps,6);assert.ok(result.seconds>10);

  assert.equal(result.analysisVersion, 1);
  assert.equal(result.repetitionAnalysis.length, 6);

  assert.deepEqual(
    result.repetitionAnalysis.map(r => r.rep),
    [1, 2, 3, 4, 5, 6]
  );

  for (const rep of result.repetitionAnalysis) {
    assert.equal(rep.sourceMode, 'sim');
    assert.equal(rep.status, 'available');

    const m = rep.metrics;

    assert.equal(m.game, game);
    assert.ok(m.durationMs > 0);
    assert.ok(m.observedMs > 0);
    assert.ok(m.activeMs > 0);
    assert.ok(m.activeMs <= m.observedMs);
    assert.ok(m.coverage > 0 && m.coverage <= 1);
    assert.ok(m.rom.main > 50);

    if (game === 'robo') {
      assert.equal(m.rom.hip, null);
      assert.ok(m.phases.flexion.durationMs > 0);
      assert.ok(m.phases.extension.durationMs > 0);
    } else {
      assert.ok(m.rom.hip > 0);
      assert.ok(m.phases.descent.durationMs > 0);
      assert.ok(m.phases.ascent.durationMs > 0);
    }
  }
 }finally{await act(async()=>root.unmount());}
});

// The values received through this in-memory socket are test fixtures, never device data.
for(const mode of ['pose','emg','full'])test(mode+' adapter calibrates, rejects lost signal, then recovers for one rep',async t=>{
 const {simPose}=await import('../src/core/pose.js');
 let now=1000,id=0,current,socket,seq=0,liveQ=0,emit=true;
 const timers=new Map();
 t.mock.method(performance,'now',()=>now);
 t.mock.method(globalThis,'setInterval',(fn,period)=>{timers.set(++id,{fn,period});return id;});
 t.mock.method(globalThis,'clearInterval',key=>timers.delete(key));
 const original=globalThis.WebSocket;
 class FixtureSocket{constructor(){socket=this;}close(){this.onclose?.();}}
 globalThis.WebSocket=FixtureSocket;
 async function tick(n){for(let i=0;i<n;i++){
  now+=50;
  if(emit)socket.onmessage({data:JSON.stringify({v:1,origin:'acquisition',seq:++seq,t:now,
    pose:mode==='emg'?null:simPose('frog',liveQ),
    emg:mode==='pose'?{status:'disconnected'}:{status:'ok',value:.06+liveQ*.66}})});
  await act(async()=>{for(const {fn,period} of [...timers.values()])if(now%period===0)fn();});
 }}
 function Model(){current=useSession({game:'frog',mode,url:'ws://fixture',onFinish:()=>{}});return null;}
 const root=createRoot(host);
 try{
  await act(async()=>root.render(React.createElement(Model)));socket.onopen();await tick(4);
  await act(async()=>current.capture());await tick(46);assert.equal(current.stage,'work');
  liveQ=1;await act(async()=>current.capture());await tick(46);assert.equal(current.stage,'ready');
  liveQ=0;await act(async()=>current.start());await tick(25);
  liveQ=1;await act(async()=>current.setTarget(1));await tick(24);assert.equal(current.state.phase,'return');
  emit=false;await tick(18);assert.equal(current.frame.valid,false);assert.equal(current.frame.link,'Stream stale');
  liveQ=0;emit=true;await act(async()=>current.setTarget(0));await tick(30);assert.equal(current.state.reps,0);
  liveQ=1;await act(async()=>current.setTarget(1));await tick(24);
  liveQ=0;await act(async()=>current.setTarget(0));await tick(30);assert.equal(current.state.reps,1);
 }finally{await act(async()=>root.unmount());globalThis.WebSocket=original;}
});

for (const game of ['robo','frog']) test(game+' QA scenarios preserve score, time, and visible failure', async t=>{
 let now=1000,id=0,session,result;
 const timers=new Map();
 t.mock.method(performance,'now',()=>now);
 t.mock.method(globalThis,'setInterval',fn=>{timers.set(++id,fn);return id;});
 t.mock.method(globalThis,'clearInterval',key=>timers.delete(key));
 async function tick(n){for(let i=0;i<n;i++){now+=50;await act(async()=>{for(const f of timers.values())f();});}}
 const change=fn=>act(async()=>{fn();});
 function Model(){session=useSession({game,mode:'sim',url:'',onFinish:r=>{result=r;}});return null;}
 const root=createRoot(host);
 try {
  await change(()=>root.render(React.createElement(Model)));
  await change(()=>session.capture());await tick(46);
  await change(()=>session.capture());await tick(46);
  await change(()=>session.start());await tick(55);
  const neutralAngle=session.frame.ang.main;
  await change(()=>session.setTarget(1));await tick(8);
  assert.ok(session.frame.ang.main<neutralAngle);
  await change(()=>session.setTarget(0));await tick(13);
  assert.match(session.notice.message,/Partial movement/);
  const at=session.notice.at;
  while(now+50<at+1500)await tick(1);
  assert.match(session.notice.message,/Partial movement/);assert.equal(session.state.phase,'ready');
  await tick(6);assert.equal(session.notice,null);assert.equal(session.state.reps,0);
  await change(()=>session.setFault('weak'));await tick(12);
  await change(()=>session.setTarget(1));await tick(26);
  assert.equal(session.frame.state,'inactive');
  await change(()=>session.setTarget(0));await tick(28);
  assert.equal(session.state.reps,0);assert.match(session.notice.message,/Movement missed/);
  await change(()=>session.setFault('normal'));await change(()=>session.setTarget(1));await tick(26);
  assert.equal(session.state.phase,'return');assert.equal(session.release,1);
  await change(()=>session.setFault('lost'));await tick(3);
  assert.equal(session.frame.valid,false);assert.equal(session.frame.state,'disconnected');
  await change(()=>{session.setTarget(0);session.setFault('normal');});await tick(34);
  await change(()=>session.pause());assert.equal(session.frame.state,'paused');assert.equal(session.frame.link,'On device');
  await change(()=>session.resume());await tick(12);
  for(let i=0;i<6;i++){
   await change(()=>session.setTarget(1));await tick(25);await change(()=>session.setTarget(0));await tick(34);
  }
  assert.equal(result.reps,6);assert.equal(result.reps*100,600);assert.equal(result.invalidAttempts,3);

  assert.equal(result.repetitionAnalysis.length, 6);

  assert.deepEqual(
    result.repetitionAnalysis.map(r => r.rep),
    [1, 2, 3, 4, 5, 6]
  );

  assert.ok(
    result.repetitionAnalysis.every(
      r => r.status === 'available'
    )
  );
  assert.ok(result.meanRange>50);assert.ok(result.movementSeconds>0&&result.seconds>result.movementSeconds+2);
 }finally{await change(()=>root.unmount());}
});

// Independent sensor timing integration tests.
// All observations are synthetic test fixtures.

for (const game of ['robo', 'frog']) {
  test(game + ' timed multimodal session validation', async t => {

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
            emg: {
              status: 'ok',
              value: .06 + liveQ * .66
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
        onFinish: () => {}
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

    } finally {
      await act(async () => root.unmount());
      globalThis.WebSocket = original;
    }
  });
}
