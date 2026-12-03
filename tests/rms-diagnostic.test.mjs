import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createBenchNormalizer
} from '../src/core/rmsCalibration.js';

test('Bench baseline uses distinct samples',()=>{
  const n=createBenchNormalizer();

  for(let i=0;i<40;i++){
    n.observe(1,4.4);
  }

  assert.equal(n.observe(1,4.4).count,1);

  for(let i=2;i<=40;i++){
    n.observe(i,4.4);
  }

  const d=n.observe(41,4.6);

  assert.equal(d.count,40);
  assert.equal(d.baseline,4.4);
  assert.equal(d.referenceType,'synthetic');
  assert.ok(Math.abs(d.value-.002)<1e-8);
});

test('Bench normalization resets after signal loss',()=>{
  const n=createBenchNormalizer();

  for(let i=1;i<=40;i++){
    n.observe(i,4.4);
  }

  const d=n.reset();

  assert.equal(d.value,null);
  assert.equal(d.count,0);
});

test('Invalid or restarted sequence clears baseline',()=>{
  const n=createBenchNormalizer();

  for(let i=1;i<=40;i++){
    n.observe(i,4.4);
  }

  assert.equal(n.observe(1,4.5).count,1);
  assert.equal(n.observe(2,NaN).value,null);
  assert.equal(n.observe(2,NaN).count,0);
});
