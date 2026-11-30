import test from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../src/data/protocol.js';

function packet(emg) {
  return decode(JSON.stringify({
    v: 1,
    origin: 'acquisition',
    seq: 1,
    t: 1000,
    pose: null,
    emg
  })).emg;
}

test('BLE 12-bit ADC metadata preserved', () => {
  for (const adc of [1, 1024, 2048, 4094]) {
    const e = packet({
      status: 'invalid',
      source: 'bench',
      transport: 'ble',
      adc,
      adc_fraction: adc / 4095
    });

    assert.equal(e.adc, adc);
    assert.equal(e.adc_fraction, adc / 4095);
    assert.equal(e.transport, 'ble');
    assert.equal(e.source, 'bench');
  }
});

test('BLE bench signal cannot drive scoring', () => {
  const e = packet({
    status: 'ok',
    source: 'bench',
    transport: 'ble',
    value: 0.8
  });

  assert.equal(e.status, 'invalid');
  assert.equal(e.value, null);
});

test('Unlabelled BLE signal remains invalid', () => {
  const e = packet({
    status: 'ok',
    transport: 'ble',
    value: 0.8
  });

  assert.equal(e.status, 'invalid');
  assert.equal(e.value, null);
});

test('Out-of-range BLE ADC rejected', () => {
  for (const adc of [-1, 4096, 1.5]) {
    assert.equal(
      packet({transport:'ble', adc}).adc,
      undefined
    );
  }
});

test('Serial ADC remains limited to 10 bits', () => {
  assert.equal(
    packet({transport:'serial', adc:1023}).adc,
    1023
  );
  assert.equal(
    packet({transport:'serial', adc:1024}).adc,
    undefined
  );
});

test('Disconnected BLE remains unavailable', () => {
  const e = packet({
    status:'disconnected',
    transport:'ble'
  });

  assert.equal(e.status, 'disconnected');
  assert.equal(e.value, null);
});
