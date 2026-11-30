import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';

import {
  WebSocket,
  WebSocketServer
} from 'ws';

import {
  pageSnapshot,
  exerciseSnapshot,
  publishSession
} from '../src/data/sessionTelemetry.js';

import {
  validateSnapshot,
  createSessionMonitor
} from '../bridge/sessionMonitor.mjs';

const session={
  stage:'play',
  state:{phase:'moving',reps:3},
  seconds:12,
  countdown:null,
  progress:0,
  paused:false,
  cal:{threshold:.3},
  frame:{
    valid:true,
    ang:{main:68,hip:92},
    value:.72
  }
};

test('Active exercise snapshot contains session measurements',()=>{
  const d=validateSnapshot(
    exerciseSnapshot(session,'frog','pose')
  );

  assert.equal(d.game,'frog');
  assert.equal(d.mode,'pose');
  assert.equal(d.reps,3);
  assert.equal(d.points,300);
  assert.equal(d.main,68);
  assert.equal(d.hip,92);
  assert.equal(d.emg,.72);
});

test('Paused or invalid input hides measurement values',()=>{
  for(const s of [
    {...session,paused:true},
    {...session,frame:{...session.frame,valid:false}}
  ]){
    const d=exerciseSnapshot(s,'robo','pose');

    assert.equal(d.valid,false);
    assert.equal(d.main,null);
    assert.equal(d.emg,null);
    assert.equal(d.reps,3);
  }
});

test('Calibration countdown is preserved',()=>{
  const d=validateSnapshot(
    exerciseSnapshot({
      ...session,
      stage:'rest',
      countdown:4
    },'robo','pose')
  );

  assert.equal(d.stage,'rest');
  assert.equal(d.countdown,4);
});

test('Idle and completed pages preserve correct state',()=>{
  const idle=validateSnapshot(
    pageSnapshot('home','pose')
  );

  assert.equal(idle.game,null);
  assert.equal(idle.reps,null);

  const result=validateSnapshot(
    pageSnapshot('result','pose',{
      game:'robo',
      mode:'pose',
      reps:6,
      seconds:20
    })
  );

  assert.equal(result.stage,'complete');
  assert.equal(result.reps,6);
  assert.equal(result.points,600);
});

test('Telemetry publisher sends real WebSocket updates',
  {timeout:5000},async t=>{

  const server=new WebSocketServer({
    host:'127.0.0.1',
    port:0
  });

  const controller=createSessionMonitor();

  let stop=()=>{};

  t.after(async()=>{
    stop();
    controller.dispose();

    for(const client of server.clients){
      client.terminate();
    }

    await new Promise(resolve=>server.close(resolve));
  });

  server.on('connection',(client,request)=>{
    controller.handle(client,request);
  });

  await once(server,'listening');

  const url='ws://127.0.0.1:'+server.address().port;

  const monitor=new WebSocket(url+'/monitor');

  t.after(()=>monitor.terminate());

  const read=async()=>{
    const [raw]=await once(monitor,'message');
    return JSON.parse(raw.toString());
  };

  const idle=await read();

  assert.equal(idle.clientConnected,false);

  let snapshot=pageSnapshot('home','pose');

  const initial=read();

  stop=publishSession(
    url,
    ()=>snapshot,
    {Socket:WebSocket,interval:100}
  );

  const connected=await initial;

  assert.equal(connected.clientConnected,true);
  assert.equal(connected.session.page,'home');

  snapshot=exerciseSnapshot(session,'robo','pose');

  let active;

  do{
    active=await read();
  }while(active.session?.page!=='session');

  assert.equal(active.session.game,'robo');
  assert.equal(active.session.points,300);

  snapshot=pageSnapshot('result','pose',{
    game:'robo',
    mode:'pose',
    reps:6,
    seconds:20
  });

  let completed;

  do{
    completed=await read();
  }while(completed.session?.stage!=='complete');

  assert.equal(completed.session.points,600);

  stop();
});
