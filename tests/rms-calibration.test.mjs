import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createRmsCalibration,
  normalizeRms
} from '../src/core/rmsCalibration.js';

import {
  profile, neutral, advance, travel
} from '../src/core/engine.js';

// Synthetic off-body test fixtures only.
const rows = x => Array(20).fill(x);

const cal = createRmsCalibration(
  rows(5), rows(105)
);

test('RMS baseline calibration', () => {
  assert.equal(cal.rest,5);
  assert.equal(cal.work,105);
  assert.equal(cal.span,100);
});

test('RMS normalization endpoints', () => {
  assert.equal(normalizeRms(5,cal),0);
  assert.equal(normalizeRms(55,cal),.5);
  assert.equal(normalizeRms(105,cal),1);
});

test('RMS normalization bounded', () => {
  assert.equal(normalizeRms(0,cal),0);
  assert.equal(normalizeRms(200,cal),1);
});

test('Invalid RMS rejected', () => {
  for (const v of [null,NaN,-1,3000]) {
    assert.equal(normalizeRms(v,cal),null);
  }
});

test('Overlapping RMS calibration rejected', () => {
  assert.throws(() =>
    createRmsCalibration(rows(5),rows(5))
  );
});

test('Insufficient samples rejected', () => {
  assert.throws(() =>
    createRmsCalibration([5],[100])
  );
});

for (const game of ['robo','frog']) {
  test(game+' synthetic RMS fusion: six reps', () => {
    const pose = q => ({
      main:170-100*q,
      hip:game==='frog'?170-85*q:null
    });

    const makeRow = (q,rms) => ({
      ...pose(q),
      emg:normalizeRms(rms,cal)
    });

    const p = profile(
      Array.from({length:20},
        ()=>makeRow(0,5)),
      Array.from({length:20},
        ()=>makeRow(1,105)),
      game,.35
    );

    let state = neutral();
    let at = 0;

    const hold = (q,rms,n) => {
      for(let i=0;i<n;i++) {
        at += 50;

        state = advance(state,{
          at,
          q:travel(pose(q),p),
          returnQ:travel(pose(q),p,true),
          emg:normalizeRms(rms,cal),
          threshold:p.threshold,
          valid:true,
          activationMs:50
        });
      }
    };

    for(let rep=0;rep<6;rep++){
      hold(0,5,10);
      hold(.5,75,8);
      hold(1,105,10);
      hold(.5,75,8);
      hold(0,5,10);
    }

    assert.equal(state.reps,6);
  });
}
