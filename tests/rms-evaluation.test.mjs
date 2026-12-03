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

// Synthetic raw RMS packets.
// No human-connected measurements.

for (const game of ['robo','frog']) {
  test(game+' raw RMS evaluation and timeout', async t => {
    const {simPose} = await import('../src/core/pose.js');

    let now=1000, id=0, seq=0;
    let current, socket, result;
    let q=0, rms=5;
    let sensorSession='a'.repeat(32);

    const timers=new Map();

    t.mock.method(performance,'now',()=>now);

    t.mock.method(globalThis,'setInterval',fn=>{
      timers.set(++id,fn);
      return id;
    });

    t.mock.method(globalThis,'clearInterval',
      key=>timers.delete(key));

    const original=globalThis.WebSocket;

    class FixtureSocket {
      constructor(){socket=this;}
      close(){this.onclose?.();}
    }

    globalThis.WebSocket=FixtureSocket;

    async function tick(n){
      for(let i=0;i<n;i++){
        now+=50;
        seq++;

        socket.onmessage({
          data:JSON.stringify({
            v:1,
            origin:'acquisition',
            seq,
            t:now,
            pose:simPose(game,q),
            emg:{
              status:'invalid',
              source:'rms-eval',
              transport:'ble',
              protocol:'rms_v1',
              bench_valid:true,
              packet_seq:seq,
              device_t_us:now*1000,
              sample_count:seq*50,
              max_gap_us:1100,
              adc_errors:0,
              adc:1090,
              rms_adc_counts:rms,
              rms_session:sensorSession
            },
            timing:{
              pose:{seq,t_ms:now,age_ms:0},
              emg:{seq,t_ms:now,age_ms:0}
            }
          })
        });

        await act(async()=>{
          for(const f of [...timers.values()])f();
        });
      }
    }

    function Model(){
      current=useSession({
        game,
        mode:'full',
        url:'ws://fixture',
        onFinish:row=>{result=row;}
      });
      return null;
    }

    const root=createRoot(host);

    try{
      await act(async()=>
        root.render(React.createElement(Model)));

      socket.onopen();
      await tick(4);

      // 1. Scoring unavailable before calibration.
      assert.equal(current.frame.rmsEvaluation,true);
      assert.equal(current.frame.captureValid,true);
      assert.equal(current.frame.valid,false);
      assert.equal(current.frame.value,null);

      // 2. Capture raw resting RMS.
      await act(async()=>current.capture());
      await tick(46);
      assert.equal(current.stage,'rest');
      await tick(60);
      assert.equal(current.stage,'work');

      // 3. Capture raw active RMS.
      q=1;
      rms=85;

      await act(async()=>current.capture());
      await tick(46);
      assert.equal(current.stage,'work');
      await tick(60);
      await tick(5);

      assert.equal(current.stage,'ready');
      assert.equal(current.cal.rms.rest,5);
      assert.equal(current.cal.rms.work,85);
      assert.ok(Math.abs(current.cal.threshold-.35)<.01);

      // 4. Start the game.
      q=0;
      rms=5;
      await tick(25);

      assert.equal(current.frame.valid,true);

      await act(async()=>current.start());
      await tick(25);

      // 5. Correct pose, insufficient RMS: reject.
      q=1;
      rms=5;
      await tick(24);
      q=0;
      await tick(30);

      assert.equal(current.state.reps,0);

      // 6. Correct pose and sufficient RMS.
      const goal=game==='robo'?6:1;

      for(let i=1;i<=goal;i++){
        q=1;
        rms=85;
        await tick(24);

        q=0;
        rms=5;
        await tick(30);

        assert.equal(current.state.reps,i);
      }

      if(game==='robo'){
        await tick(20);

        assert.ok(result);
        assert.equal(result.reps,6);
        assert.equal(result.reps*100,600);
        assert.equal(result.rmsEvaluation.rest,5);
        assert.equal(result.rmsEvaluation.work,85);
        assert.equal(result.repetitionAnalysis.length,6);
      }else{
        // 7. A new sensor connection invalidates calibration.
        sensorSession='b'.repeat(32);
        await tick(8);

        assert.equal(current.frame.valid,false);
        assert.equal(current.frame.value,null);
        assert.equal(current.state.reps,1);

        // 8. Elapsed wall-clock limit ends the session.
        now+=60000;
        await tick(2);

        assert.ok(result);
        assert.equal(result.reps,1);
      }

    }finally{
      await act(async()=>root.unmount());
      globalThis.WebSocket=original;
    }
  });
}
