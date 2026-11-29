import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {emptyWindow,updateWindow,pathFor} from '../src/data/monitor.js';
import {review,goalValue,progress,sources,weekStart} from '../src/core/review.js';
import {sessionCsv,sessionPdf} from '../src/data/report.js';

const session={id:'sim-test',game:'robo',mode:'sim',date:100000,seconds:32,reps:2,analysisVersion:1,
  repetitionAnalysis:[1,2].map((rep,i)=>({rep,sourceMode:'sim',status:'available',
    metrics:{game:'robo',rom:{main:60+i*10},durationMs:1000+i*1000,observedMs:500+i*1000,
      phases:{flexion:{durationMs:500+i*1000,activeMs:0,meanEmg:i/2}}}}))};
function frame(at,opts={}) {
  const t={seq:at,tMs:at,ageMs:0,clock:'local'};
  return {at,ang:{main:90,hip:0},value:0,poseTiming:t,emgTiming:t,emgFresh:true,poseFresh:true,...opts};
}
test('monitor uses timestamps, independent freshness, units and true zero',()=>{
  const w=updateWindow(updateWindow(emptyWindow(),frame(100)),frame(200,{emgFresh:false}));
  assert.equal(w.emg.length,1);assert.equal(w.pose.length,2);
  assert.equal(pathFor(w.emg,'value',200,1),'M272.00 58.00');
  assert.equal(pathFor(w.pose,'main',200,180),'M272.00 31.00 L280.00 31.00');
});
test('unavailable or stale samples and long gaps break the plot',()=>{
  let w=emptyWindow();
  for(const f of [frame(50),frame(100,{value:null}),frame(150),frame(450),frame(500,{poseTiming:{ageMs:301}})])w=updateWindow(w,f);
  assert.equal(w.emg[1].data,null);assert.equal(w.pose.at(-1).data,null);
  assert.equal((pathFor(w.emg,'value',500,1).match(/M/g)||[]).length,3);
  w=updateWindow(w,frame(4500));assert.equal(w.emg.length,1);
});
test('channel ages shift plot times and buffer stays bounded',()=>{
  let w=updateWindow(emptyWindow(),frame(1000,{poseTiming:{ageMs:80,tMs:90,clock:'host'}}));
  assert.equal(w.pose[0].at,920);
  for(let i=1001;i<1500;i++)w=updateWindow(w,frame(i));
  assert.ok(w.pose.length<=96 && w.emg.length<=96);
});
test('session uses pooled observed time, unique scored reps and separate per-joint denominators',()=>{
 const a=review(session);
 assert.deepEqual(a.rom,{n:2,mean:65,spread:10});
 assert.equal(a.time.spread,1000);assert.equal(a.coverage,2/3);assert.equal(a.hip.mean,null);
 const phase=a.phases[0];assert.equal(phase.emg,.375);assert.equal(phase.active,0);
});
test('legacy, malformed, incompatible and partial records leave nulls visible',()=>{
 for(const repetitionAnalysis of [undefined,{},[null,3],[{...session.repetitionAnalysis[0],sourceMode:'full'}],
    [{...session.repetitionAnalysis[0],metrics:{game:'frog',rom:{main:50}}}]]){
   const a=review({...session,repetitionAnalysis});assert.equal(a.rom.mean,null);assert.equal(a.coverage,null);
 }
 const old={...session,analysisVersion:undefined};assert.equal(review(old).time.n,0);
 const zero=review({...session,reps:0});assert.equal(zero.reps.length,0);
});
test('mode alone cannot establish physical EMG or valid input observation',()=>{
 assert.equal(sources({mode:'full'}).emg,'Bridge input configured');
 assert.match(sources({mode:'full',inputEvidence:{emg:true}}).verification,/unverified/);
 assert.match(sources({mode:'pose'}).emg,/Simulated from pose/);
});
test('local Monday boundary, game/mode isolation, future exclusion and all-time reps',()=>{
 const monday=new Date(2026,10,23).getTime(),now=monday+360000;
 const base={...session,date:monday};
 const history=[base,{...base,date:monday-1},{...base,game:'frog'},{...base,mode:'full'},{...base,date:now+1}];
 assert.equal(weekStart(now),monday);
 const a=progress(history,'sim','robo',now);
 assert.equal(a.weekly.length,1);assert.equal(a.totalReps,4);assert.equal(a.seconds,32);
});
test('personal goals are optional whole session counts',()=>{
 assert.equal(goalValue(null),null);assert.equal(goalValue('2'),2);
 for(const v of [0,1.3,-1,15,'broken'])assert.equal(goalValue(v),null);
});
test('CSV retains timestamps, units, empty metrics, escaping and one row per rep',()=>{
 const csv=sessionCsv({...session,id:'="group,one"'});
 assert.ok(csv.startsWith('\uFEFF'));assert.equal(csv.trim().split('\r\n').length,3);
 assert.ok(csv.includes('"\'=""group,one"""'));assert.ok(csv.includes('flexion_analysis_active_ms'));
 assert.ok(csv.includes(new Date(session.date).toISOString()));assert.ok(!csv.includes('null'));
 assert.equal(sessionCsv({...session,reps:0}).trim().split('\r\n').length,2);
});
test('PDF pages, offsets and phase tables remain readable even with six legacy reps',()=>{
 for(const s of [session,{...session,reps:6,analysisVersion:null}]) {
  const pdf=sessionPdf(s);assert.match(pdf,/^%PDF-1.4/);assert.ok(pdf.includes('EMG: Simulated'));
  const start=Number(pdf.match(/startxref\n(\d+)/)[1]);assert.equal(pdf.slice(start,start+4),'xref');
  for(const [i,m] of [...pdf.matchAll(/(\d{10}) 00000 n /g)].entries())
    assert.ok(pdf.slice(Number(m[1])).startsWith((i+1)+' 0 obj'));
  assert.ok(pdf.includes('Mean EMG'));assert.ok(pdf.includes('Repetition '+s.reps));
 }
});
test('actual session storage round-trips nested analytics; failure can be retried and goal stays separate',async()=>{
 const registry=registerHooks({resolve(spec,ctx,next){
  if(spec==='./history' && ctx.parentURL?.endsWith('/sessions.js'))return next('./history.web.js',ctx);
  return next(spec,ctx);
 }});
 const store=new Map(),previous=globalThis.localStorage;
 globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 try {
  const {readSessions,saveSession}=await import('../src/data/sessions.js');
  const {writeText,readText}=await import('../src/data/history.web.js');
  await saveSession(session);await writeText('4','goal');assert.equal(goalValue(await readText('goal')),4);
  assert.deepEqual(review((await readSessions())[0]),review(session));
  globalThis.localStorage.setItem=()=>{throw Error('quota');};await assert.rejects(saveSession(session),/quota/);
  globalThis.localStorage.setItem=(k,v)=>store.set(k,v);
  await saveSession({...session,id:'partial',reps:0});assert.equal((await readSessions()).length,2);
  await writeText('[null,{},'+JSON.stringify({...session,repetitionAnalysis:null})+']');
  assert.equal(review((await readSessions())[0]).rom.mean,null);
 } finally {registry.deregister();globalThis.localStorage=previous;}
});
