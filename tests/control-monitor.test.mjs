import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket,WebSocketServer} from 'ws';

import {
  validateSnapshot,
  createSessionMonitor
} from '../bridge/sessionMonitor.mjs';

const sample={
  v:1,
  kind:'session',
  page:'session',
  game:'robo',
  mode:'pose',
  stage:'play',
  phase:'moving',
  reps:3,
  seconds:12,
  countdown:null,
  progress:0,
  paused:false,
  valid:true,
  main:68,
  hip:null,
  emg:.72,
  threshold:.3
};

test('Control Center validates session and computes score',()=>{
  const d=validateSnapshot(sample);

  assert.equal(d.reps,3);
  assert.equal(d.points,300);
  assert.equal(d.main,68);
  assert.equal(d.mode,'pose');
});

test('Invalid session packets are rejected',()=>{
  assert.equal(validateSnapshot({...sample,reps:7}),null);
  assert.equal(validateSnapshot({...sample,emg:2}),null);
  assert.equal(validateSnapshot({...sample,mode:'unknown'}),null);
  assert.equal(validateSnapshot({...sample,main:181}),null);
});

test('Invalid signals never expose stale measurement values',()=>{
  const d=validateSnapshot({...sample,valid:false});

  assert.equal(d.main,null);
  assert.equal(d.emg,null);
  assert.equal(d.valid,false);
});

test('Idle page clears previous exercise information',()=>{
  const d=validateSnapshot({...sample,page:'home'});

  assert.equal(d.game,null);
  assert.equal(d.reps,null);
  assert.equal(d.points,null);
  assert.equal(d.main,null);
});

test('Session monitor receives live exercise updates and disconnects',
  {timeout:5000},async t=>{

  const server=new WebSocketServer({
    host:'127.0.0.1',
    port:0
  });

  const controller=createSessionMonitor();
  const sockets=[];

  t.after(async()=>{
    controller.dispose();

    for(const socket of sockets) socket.terminate();
    for(const socket of server.clients) socket.terminate();

    await new Promise(resolve=>server.close(resolve));
  });

  server.on('connection',(client,request)=>{
    if(!controller.handle(client,request)){
      client.close();
    }
  });

  await once(server,'listening');

  const base='ws://127.0.0.1:'+server.address().port;

  const monitor=new WebSocket(base+'/monitor');
  sockets.push(monitor);

  const read=async()=>{
    const [raw]=await once(monitor,'message');
    return JSON.parse(raw.toString());
  };

  const initial=await read();

  assert.equal(initial.clientConnected,false);
  assert.equal(initial.session,null);

  const publisher=new WebSocket(base+'/session');
  sockets.push(publisher);

  await once(publisher,'open');

  const update=read();

  publisher.send(JSON.stringify(sample));

  const active=await update;

  assert.equal(active.clientConnected,true);
  assert.equal(active.session.reps,3);
  assert.equal(active.session.points,300);

  const disconnected=read();
  publisher.close();

  const ended=await disconnected;

  assert.equal(ended.clientConnected,false);
  assert.equal(ended.session,null);
});

test('Expired session snapshots are removed',
  {timeout:5000},async t=>{

  const server=new WebSocketServer({
    host:'127.0.0.1',
    port:0
  });

  const controller=createSessionMonitor({ttl:500});
  const sockets=[];

  t.after(async()=>{
    controller.dispose();

    for(const socket of sockets) socket.terminate();
    for(const socket of server.clients) socket.terminate();

    await new Promise(resolve=>server.close(resolve));
  });

  server.on('connection',(client,request)=>{
    controller.handle(client,request);
  });

  await once(server,'listening');

  const base='ws://127.0.0.1:'+server.address().port;

  const monitor=new WebSocket(base+'/monitor');
  sockets.push(monitor);

  const read=async()=>{
    const [raw]=await once(monitor,'message');
    return JSON.parse(raw.toString());
  };

  await read();

  const publisher=new WebSocket(base+'/session');
  sockets.push(publisher);

  await once(publisher,'open');

  const pending=read();
  publisher.send(JSON.stringify(sample));

  assert.equal((await pending).clientConnected,true);

  const expired=await read();

  assert.equal(expired.clientConnected,false);
  assert.equal(expired.session,null);
});
