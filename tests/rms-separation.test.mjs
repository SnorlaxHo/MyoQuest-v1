import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createSeparatedRmsCalibration as calibrate,
  normalizeRms
} from '../src/core/rmsCalibration.js';

const rest = Array.from(
  {length:40}, (_,i)=>4.9+(i%8)*.1
);

test('Elevated but variable RMS accepted', () => {
  const work = Array.from(
    {length:40},(_,i)=>25+(i%10)*4
  );

  const cal = calibrate(rest,work);

  assert.equal(cal.method,'distribution-v1');
  assert.equal(cal.activeFraction,1);
  assert.equal(normalizeRms(cal.rest,cal),0);
  assert.equal(normalizeRms(cal.work,cal),1);
});

test('Identical references rejected', () => {
  assert.throws(()=>calibrate(rest,rest));
});

test('Weak separation rejected', () => {
  assert.throws(()=>calibrate(
    rest,Array(40).fill(5.5)
  ));
});

test('Reversed references rejected', () => {
  assert.throws(()=>calibrate(
    rest,Array(40).fill(3)
  ));
});

test('Transient spike rejected', () => {
  assert.throws(()=>calibrate(
    rest,[...Array(38).fill(5.2),100,150]
  ));
});

test('Mixed rest and activation rejected', () => {
  assert.throws(()=>calibrate(
    rest,[...Array(12).fill(5.2),...Array(28).fill(40)]
  ));
});

test('Invalid or insufficient samples rejected', () => {
  assert.throws(()=>calibrate(rest,[40,50]));
  assert.throws(()=>calibrate(
    rest,Array(40).fill(NaN)
  ));
});
