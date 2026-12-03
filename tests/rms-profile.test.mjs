import test from 'node:test';
import assert from 'node:assert/strict';

import {profile} from '../src/core/engine.js';

import {
  calibrateRmsRows
} from '../src/core/rmsCalibration.js';

function capture(rms, main, hip) {
  return rms.map(value=>({
    main,
    hip,
    rms:value,
    rmsSession:'test-sensor'
  }));
}

function fixture() {
  return calibrateRmsRows(
    capture(
      Array.from({length:40},(_,i)=>4.9+(i%8)*.1),
      170,170
    ),
    capture(
      Array.from({length:40},(_,i)=>25+(i%10)*4),
      80,90
    )
  );
}

for (const game of ['robo','frog']) {
  test(game+' variable RMS profile accepted',()=>{
    const c=fixture();

    const p=profile(
      c.rest,c.work,game,.35,c.rms
    );

    assert.ok(p.threshold>0);
    assert.ok(p.threshold<1);
  });
}

test('Legacy EMG stability gate preserved',()=>{
  const c=fixture();

  assert.throws(
    ()=>profile(c.rest,c.work,'robo',.35),
    /Signal varied/
  );
});

test('Unstable joint position still rejected',()=>{
  const c=fixture();

  const work=c.work.map((row,i)=>({
    ...row,
    main:i%2?60:100
  }));

  assert.throws(
    ()=>profile(c.rest,work,'robo',.35,c.rms),
    /Signal varied/
  );
});

test('Mixed activation remains rejected',()=>{
  assert.throws(()=>calibrateRmsRows(
    capture(Array(40).fill(5),170,170),
    capture([
      ...Array(15).fill(5),
      ...Array(25).fill(40)
    ],80,90)
  ));
});

test('Threshold remains above baseline noise',()=>{
  const c=calibrateRmsRows(
    capture(Array(40).fill(5),170,170),
    capture(Array(40).fill(6.2),80,90)
  );

  const p=profile(
    c.rest,c.work,'robo',.35,c.rms
  );

  const floor =
    (c.rms.noiseFloor-c.rms.rest)/c.rms.span;

  assert.ok(p.threshold>=floor);
});
