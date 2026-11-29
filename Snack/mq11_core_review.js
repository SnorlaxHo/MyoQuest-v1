// Read the stored v1 analysis defensively, without re-scoring the game.
import {GAMES, MODES, GOAL} from './mq11_core_catalog';
import {PHASES} from './mq11_core_phaseAnalysis';

export const number = (v,max=Infinity) => Number.isFinite(v) && v>=0 && v<=max ? v : null;
export const fmt = (n,places=1) => Number.isFinite(n) ? n.toFixed(places) : 'N/A';
export const sec = ms => fmt(Number.isFinite(ms)?ms/1000:null,2);
export const percent = ratio => Number.isFinite(ratio)?Math.round(ratio*100)+'%':'N/A';
export function sources(s) {
  const mode=MODES[s.mode];
  const channel=k=>mode[k]==='sim' ? (k==='emg' && s.mode==='pose'?'Simulated from pose':'Simulated') :
    s.inputEvidence?.[k]===true?'Bridge input observed':'Bridge input configured';
  return {pose:channel('pose'),emg:channel('emg'),verification:mode.emg==='sim'?'Simulated EMG':'Physical EMG unverified'};
}
export function phaseNames(game) {
  const p=PHASES[game];
  return [p.forward,p.hold,p.backward,'transition','rest'];
}
function readPhase(p) {
  const ms=number(p?.durationMs);
  return {ms,emg:ms>0?number(p?.meanEmg,1):null,active:ms>0?number(p?.activeMs,ms):null};
}
export function repetitions(s) {
  const raw=s.analysisVersion===1 && Array.isArray(s.repetitionAnalysis)?s.repetitionAnalysis:[];
  const count=Number.isInteger(s.reps)?Math.max(0,Math.min(s.reps,GOAL)):0;
  return Array.from({length:count},(_,i)=>{
    const id=i+1;
    const stored=raw.find(r=>r?.rep===id && r.sourceMode===s.mode);
    const m=stored?.status==='available' && stored.metrics?.game===s.game ? stored.metrics:null;
    const ms=number(m?.durationMs),observed=ms===null?null:number(m?.observedMs,ms);
    return {id,rom:number(m?.rom?.main,180),hip:s.game==='frog'?number(m?.rom?.hip,180):null,
      ms,observed,coverage:ms>0 && observed!==null?observed/ms:null,
      phases:Object.fromEntries(phaseNames(s.game).map(k=>[k,readPhase(m?.phases?.[k])])),
      accepted:number(m?.acceptedSamples),excluded:number(m?.rejectedIntervals),estimated:number(m?.estimatedIntervals)};
  });
}
function stats(values) {
  const valid=values.filter(Number.isFinite);
  return {n:valid.length,mean:valid.length?valid.reduce((a,b)=>a+b,0)/valid.length:null,
    spread:valid.length>=2?Math.max(...valid)-Math.min(...valid):null};
}
export function review(s) {
  const reps=repetitions(s), paired=reps.filter(r=>r.ms>0 && r.observed!==null);
  const total=paired.reduce((v,r)=>v+r.ms,0);
  const phases=phaseNames(s.game).map(name=>{
    const rows=reps.map(r=>r.phases[name]);
    const weighted=rows.filter(p=>p.emg!==null);
    const weight=weighted.reduce((v,p)=>v+p.ms,0);
    const sum=key=>rows.some(p=>p[key]!==null)?rows.reduce((v,p)=>v+(p[key]??0),0):null;
    return {name,ms:sum('ms'),active:sum('active'),emg:weight?weighted.reduce((v,p)=>v+p.emg*p.ms,0)/weight:null};
  });
  return {reps,phases,rom:stats(reps.map(r=>r.rom)),hip:stats(reps.map(r=>r.hip)),time:stats(reps.map(r=>r.ms)),
    coverage:total?paired.reduce((v,r)=>v+r.observed,0)/total:null,coverageCount:paired.length};
}
export function weekStart(now) {
  const d=new Date(now);
  d.setHours(0,0,0,0);
  d.setDate(d.getDate()-(d.getDay()+6)%7);
  return d.getTime();
}
export function progress(history,mode,game,now) {
  const start=weekStart(now);
  const all=history.filter(s=>s.mode===mode && s.game===game && s.date<=now).sort((a,b)=>b.date-a.date);
  const weekly=all.filter(s=>s.date>=start);
  return {all,weekly,weekReps:weekly.reduce((v,s)=>v+s.reps,0),seconds:weekly.reduce((v,s)=>v+s.seconds,0),
    totalReps:all.reduce((v,s)=>v+s.reps,0)};
}
export function goalValue(text) {
  const n=Number(text);
  return Number.isInteger(n) && n>=1 && n<=14?n:null;
}
export function jointName(game) {return GAMES[game].joint;}
