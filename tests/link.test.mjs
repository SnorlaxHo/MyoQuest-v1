import test from 'node:test';
import assert from 'node:assert/strict';
import {connect} from '../src/data/bridge.js';
test('transport drops malformed, delayed and replayed packets and cancels reconnect on disposal',t=>{
 const timers=new Map();let id=0,now=1000,socket,last;
 t.mock.method(performance,'now',()=>now);
 for(const key of ['setTimeout','setInterval'])t.mock.method(globalThis,key,(fn,ms)=>{timers.set(++id,{fn,ms});return id;});
 for(const key of ['clearTimeout','clearInterval'])t.mock.method(globalThis,key,id=>timers.delete(id));
 const Original=globalThis.WebSocket;
 class Fake{constructor(){socket=this;}close(){this.onclose?.();}}
 globalThis.WebSocket=Fake;
 const packet=(seq,time)=>JSON.stringify({v:1,origin:'acquisition',seq,t:time,pose:null,emg:{status:'disconnected'}});
 const stop=connect('ws://fixture',(status,data)=>{last={status,data};});
 try{
  socket.onopen();assert.equal(last.status,'Awaiting data');
  socket.onmessage({data:packet(3,5000)});assert.equal(last.status,'Connected');
  socket.onmessage({data:packet(3,5000)});assert.deepEqual(last,{status:'Invalid packet',data:null});
  socket.onmessage({data:'bad'});assert.equal(last.data,null);
  now+=900;socket.onmessage({data:packet(4,5050)});assert.equal(last.status,'Reconnecting');
  assert.ok([...timers.values()].some(t=>t.ms===1600));
 }finally{stop();globalThis.WebSocket=Original;}
 assert.equal(timers.size,0);
});
