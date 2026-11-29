import test from 'node:test';
import assert from 'node:assert/strict';
import {angles,simPose} from '../src/core/pose.js';
import {profile,travel,advance,neutral} from '../src/core/engine.js';
import {decode} from '../src/data/protocol.js';
const rows=(g,q,e)=>Array.from({length:20},()=>({...angles(simPose(g,q),g),emg:e}));
for(const g of ['robo','frog']){
 test(g+' calibrated angles follow a complete movement in a nonsquare image',()=>{
   const a=rows(g,0,.1),b=rows(g,1,.7),cal=profile(a,b,g);
   assert.ok(cal.threshold>.1&&cal.threshold<.7);
   assert.equal(travel(a[0],cal),0);assert.equal(travel(b[0],cal),1);
   const mid=simPose(g,.5);for(const p of Object.values(mid.points))p.x/=1.5;mid.aspect=1.5;
   assert.ok(Math.abs(travel(angles(mid,g),cal)-.5)<.015);
   if(g==='frog')assert.equal(travel({...b[0],hip:a[0].hip},cal),0);
 });
}
test('calibration rejects indistinguishable motion or EMG and short captures',()=>{
 const a=rows('robo',0,.1);
 for(const b of [rows('robo',0,.8),rows('robo',1,.101),[]])assert.throws(()=>profile(a,b,'robo'));
});
test('low visibility and degenerate geometry fail closed',()=>{
 const p=simPose('robo',.4);p.points.wrist.v=.1;assert.equal(angles(p,'robo'),null);
 p.points.wrist=p.points.elbow;assert.equal(angles(p,'robo'),null);
});
function machine(){
 let s=neutral(),at=0;return {get v(){return s;},feed(q,n=1,emg=.8,valid=true,step=50){
 for(let i=0;i<n;i++){at+=step;s=advance(s,{at,q,emg,threshold:.35,valid});}return this;
 }};
}
test('holding a pose never duplicates a rep',()=>{
 const m=machine().feed(0,8).feed(.9,40).feed(0,40);assert.equal(m.v.reps,1);
});
test('weak EMG, partial, too-fast cycles and start-at-peak give no points',()=>{
 const scenarios=[machine().feed(0,8).feed(.9,20,.1).feed(0,15),machine().feed(0,8).feed(.5,30).feed(0,8),machine().feed(0,8).feed(.9,4).feed(0,8),machine().feed(1,30).feed(0,15)];
 for(const m of scenarios)assert.equal(m.v.reps,0);
});
test('stale stream or invalid signal cancels the unfinished movement',()=>{
 for(const gap of [true,false]){
  const m=machine().feed(0,10).feed(1,20);
  if(gap)m.feed(1,1,.8,true,800);else m.feed(1,1,.8,false);
  m.feed(0,10);assert.equal(m.v.reps,0);
  m.feed(1,20).feed(0,10);assert.equal(m.v.reps,1);
 }
});
test('wire validation rejects replay, malformed JSON, unknown version and invalid amplitude',()=>{
 const d={v:1,origin:'acquisition',seq:11,t:1234,pose:null,emg:{status:'ok',value:.4}};
 assert.equal(decode(JSON.stringify(d)).emg.status,'ok');
 for(const f of [()=>decode(JSON.stringify(d),d),()=>decode('{'),()=>decode(JSON.stringify({...d,v:2})),()=>decode('a'.repeat(25000))])assert.throws(f);
 for(const value of [-1,1.1,null,'0.5'])assert.equal(decode(JSON.stringify({...d,emg:{status:'ok',value}})).emg.status,'invalid');
 assert.equal(decode(JSON.stringify({...d,emg:{status:'disconnected'}})).emg.status,'disconnected');
});
test('squat requires both knee and hip to return before awarding a pad',()=>{
 const m=machine().feed(0,10).feed(1,20);let s=m.v,at=s.last;
 for(let i=0;i<20;i++)s=advance(s,{at:at+=50,q:.08,returnQ:.8,emg:.6,threshold:.35,valid:true});
 assert.equal(s.reps,0);assert.equal(s.phase,'return');
 for(let i=0;i<6;i++)s=advance(s,{at:at+=50,q:.04,returnQ:.08,emg:.1,threshold:.35,valid:true});
 assert.equal(s.reps,1);
});
