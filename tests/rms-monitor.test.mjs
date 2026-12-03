import test from 'node:test';
import assert from 'node:assert/strict';

import {
  exerciseSnapshot
} from '../src/data/sessionTelemetry.js';

import {
  validateSnapshot
} from '../bridge/sessionMonitor.mjs';

const source='rms-normalized-experimental';

function fixture(){
  return {
    stage:'play',
    state:{phase:'moving',reps:3},
    seconds:12,
    paused:false,
    frame:{
      valid:true,
      rmsEvaluation:true,
      ang:{main:70,hip:90},
      value:.78
    },
    cal:{
      threshold:.35,
      rms:{method:'distribution-v1'}
    }
  };
}

test('Experimental RMS provenance and activation transmitted',()=>{
  const s=exerciseSnapshot(fixture(),'robo','full');
  const d=validateSnapshot(s);

  assert.equal(d.emgSource,source);
  assert.equal(d.emg,.78);
  assert.equal(d.threshold,.35);
  assert.equal(d.points,300);
});

test('Invalid RMS signal hides activation',()=>{
  const f=fixture();
  f.frame.valid=false;

  const d=validateSnapshot(
    exerciseSnapshot(f,'robo','full')
  );

  assert.equal(d.valid,false);
  assert.equal(d.emg,null);
});

test('Paused RMS session hides activation',()=>{
  const f=fixture();
  f.paused=true;

  const d=validateSnapshot(
    exerciseSnapshot(f,'robo','full')
  );

  assert.equal(d.emg,null);
});

test('Uncalibrated RMS cannot claim normalized provenance',()=>{
  const f=fixture();
  f.cal=null;
  f.frame.valid=false;

  const d=validateSnapshot(
    exerciseSnapshot(f,'robo','full')
  );

  assert.equal(d.emgSource,undefined);
  assert.equal(d.emg,null);
});

test('Experimental provenance rejected outside full mode',()=>{
  const s=exerciseSnapshot(fixture(),'robo','full');

  assert.equal(validateSnapshot({
    ...s,mode:'sim'
  }),null);

  assert.equal(validateSnapshot({
    ...s,threshold:null
  }),null);
});

test('Simulation remains separately identified',()=>{
  const s=exerciseSnapshot(fixture(),'robo','sim');

  assert.equal(s.emgSource,undefined);
  assert.ok(validateSnapshot(s));
});
