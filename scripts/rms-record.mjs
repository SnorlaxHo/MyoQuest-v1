import WebSocket from 'ws';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import assert from 'node:assert/strict';

import {decode} from '../src/data/protocol.js';
import {
  createRmsCalibration
} from '../src/core/rmsCalibration.js';

function summarize(rows) {
  if (!rows.length) return null;

  const x = [...rows].sort((a,b)=>a-b);
  const q = p => x[Math.floor((x.length-1)*p)];

  return {
    samples: x.length,
    min: x[0],
    max: x.at(-1),
    mean: x.reduce((a,b)=>a+b,0)/x.length,
    median: q(.5),
    p10: q(.1),
    p90: q(.9),
    spread: q(.9)-q(.1)
  };
}

function compare(a,b) {
  return {
    A: summarize(a),
    B: summarize(b),
    calibration: (() => {
      try {
        return {
          status:'PASS',
          ...createRmsCalibration(a,b)
        };
      } catch(error) {
        return {
          status:'FAIL',
          reason:error.message
        };
      }
    })()
  };
}

function validObservation(packet) {
  const e = packet?.emg;
  const timing = packet?.timing?.emg;

  return !!(
    e?.protocol === 'rms_v1' &&
    (e.bench_valid === true ||
     e.rms_eval_valid === true) &&
    timing &&
    timing.age_ms <= 300 &&
    Number.isFinite(e.rms_adc_counts)
  );
}

if (process.argv.includes('--self-test')) {

  const a = Array(20).fill(4.4);

  const cases = [
    ['Weak separation',Array(20).fill(4.8),'FAIL'],
    ['Minimum boundary',Array(20).fill(5.4),'PASS'],
    ['Strong separation',Array(20).fill(40),'PASS'],
    ['Reversed signal',Array(20).fill(3),'FAIL'],
    ['Unstable signal',
      Array.from({length:20},(_,i)=>i%2?8:40),
      'FAIL'],
    ['Too few samples',[40,41],'FAIL']
  ];

  for (const [name,b,expected] of cases) {
    const result = compare(a,b);

    assert.equal(
      result.calibration.status,
      expected,
      name
    );

    console.log(name+': PASS');
  }

  console.log('RMS ANALYSIS SELF-TEST: PASS');
  process.exit(0);
}

const directory = path.join(
  os.homedir(),'Desktop','MyoQuest-RMS-Logs'
);

fs.mkdirSync(directory,{
  recursive:true,
  mode:0o700
});

const stamp = new Date()
  .toISOString().replace(/[:.]/g,'-');

const file = path.join(
  directory,'rms-'+stamp+'.csv'
);

const header = [
  'elapsed_ms',
  'phase',
  'host_sample_t_ms',
  'host_sample_age_ms',
  'packet_seq',
  'device_t_us',
  'sample_count',
  'max_gap_us',
  'adc_errors',
  'adc_raw',
  'rms_adc_counts',
  'source'
].join(',');

fs.writeFileSync(file,header+'\n',{
  flag:'wx',
  mode:0o600
});

const start = performance.now();
const ws = new WebSocket('ws://127.0.0.1:8765');

let previous = null;
let lastSeq = null;
let sensorSession = null;
let phase = 'unmarked';
let finished = false;
let accepted = 0;
let excluded = 0;

const A = [];
const B = [];

const rl = readline.createInterface({
  input:process.stdin,
  output:process.stdout
});

console.log('\n=== MYOQUEST RMS RECORDER ===');
console.log('A + Enter: mark test interval A');
console.log('B + Enter: mark test interval B');
console.log('Q + Enter: finish and analyze');
console.log('Diagnostic recording only.');
console.log('CSV:',file);

function finish() {
  if(finished)return;
  finished=true;

  clearTimeout(limit);

  const result = {
    accepted,
    excluded,
    ...compare(A,B)
  };

  const summary = file.replace(
    /\.csv$/,'.json'
  );

  fs.writeFileSync(
    summary,
    JSON.stringify(result,null,2),
    {mode:0o600}
  );

  console.log('\n=== RMS SUMMARY ===');
  console.log(JSON.stringify(result,null,2));
  console.log('\nCSV:',file);
  console.log('Summary:',summary);

  rl.close();
  ws.terminate();
}

const limit = setTimeout(finish,120000);

rl.on('line',line=>{
  const key=line.trim().toLowerCase();

  if(key==='a'||key==='b'){
    phase=key.toUpperCase();
    console.log('Recording phase:',phase);
  }

  if(key==='q')finish();
});

rl.on('SIGINT',finish);
process.on('SIGINT',finish);

ws.on('open',()=>{
  console.log('WebSocket connected.');
});

ws.on('message',raw=>{
  if(finished)return;

  let p;

  try {
    p=decode(raw.toString(),previous);
    previous=p;
  } catch {
    excluded++;
    return;
  }

  if(!validObservation(p)){
    excluded++;
    return;
  }

  const e=p.emg;
  const t=p.timing.emg;
  const session=e.rms_session??'bench';

  if(sensorSession===null){
    sensorSession=session;
  }

  if(session!==sensorSession ||
     (lastSeq!==null &&
      e.packet_seq<lastSeq)){
    console.log('Sensor changed or restarted.');
    finish();
    return;
  }

  if(e.packet_seq===lastSeq){
    excluded++;
    return;
  }

  lastSeq=e.packet_seq;

  const rms=e.rms_adc_counts;

  const row=[
    Math.round(performance.now()-start),
    phase,
    t.t_ms,
    t.age_ms,
    e.packet_seq,
    e.device_t_us,
    e.sample_count,
    e.max_gap_us,
    e.adc_errors,
    e.adc,
    rms,
    e.source
  ];

  fs.appendFileSync(file,row.join(',')+'\n');

  if(phase==='A')A.push(rms);
  if(phase==='B')B.push(rms);

  accepted++;

  if(accepted%20===0){
    console.log(
      phase,
      '| RMS:',rms.toFixed(2),
      '| Samples:',accepted
    );
  }
});

ws.on('error',error=>{
  console.error(error.message);
  finish();
});

ws.on('close',finish);
