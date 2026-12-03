// v1 carries only observations. The iPad owns session state, scores and source labels.
function nonnegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function decodeTiming(value) {
  if (!value ||
      !nonnegativeInteger(value.seq) ||
      !nonnegativeInteger(value.t_ms) ||
      !nonnegativeInteger(value.age_ms) ||
      value.age_ms > 300) {
    return null;
  }

  return {
    seq: value.seq,
    t_ms: value.t_ms,
    age_ms: value.age_ms
  };
}

export function decode(text, previous) {
  if (typeof text !== 'string' || text.length > 24000) throw Error('Invalid packet');
  const d = JSON.parse(text);
  if (!d || d.v !== 1 || d.origin !== 'acquisition' || !Number.isSafeInteger(d.seq) || d.seq < 0 || !Number.isFinite(d.t) || d.t < 0 || previous && (d.seq <= previous.seq || d.t <= previous.t)) throw Error('Old or unsupported packet');
  const e = d.emg;

  const diagnostic =
    e?.source === 'sim' ||
    e?.source === 'rms-eval' ||
    e?.source === 'bench' ||
    e?.transport === 'serial' ||
    e?.transport === 'ble';
  const emg = !diagnostic && e?.status === 'ok' && Number.isFinite(e.value) && e.value >= 0 && e.value <= 1 ? {
    status: 'ok',
    value: e.value
  } : {
    status: e?.status === 'disconnected' ? 'disconnected' : 'invalid',
    value: null
  };
  if (e?.source === 'sim' ||
      e?.source === 'bench' ||
      e?.source === 'rms-eval') {
    emg.source = e.source;
  }

  if (e?.transport === 'serial' || e?.transport === 'ble') {
    emg.transport = e.transport;
  }

  for (const key of [
    'sample_seq',
    'device_t_ms',
    'received_t_ms'
  ]) {
    if (nonnegativeInteger(e?.[key])) {
      emg[key] = e[key];
    }
  }

  const adcMax = e?.transport === 'ble' ? 4095 : 1023;
  if (nonnegativeInteger(e?.adc) && e.adc <= adcMax) {
    emg.adc = e.adc;
  }

  if (Number.isFinite(e?.adc_fraction) &&
      e.adc_fraction >= 0 &&
      e.adc_fraction <= 1) {
    emg.adc_fraction = e.adc_fraction;
  }

  if (
    (e?.source === 'bench' ||
     e?.source === 'rms-eval') &&
    e?.transport === 'ble' &&
    e?.protocol === 'rms_v1'
  ) {
    emg.protocol = 'rms_v1';

    for (const key of [
      'packet_seq',
      'device_t_us',
      'sample_count',
      'max_gap_us',
      'adc_errors'
    ]) {
      if (nonnegativeInteger(e[key])) {
        emg[key] = e[key];
      }
    }

    const rmsValid =
      e.bench_valid === true &&
      e.adc_errors === 0 &&
      nonnegativeInteger(e.packet_seq) &&
      nonnegativeInteger(e.device_t_us) &&
      nonnegativeInteger(e.sample_count) &&
      Number.isInteger(e.adc) &&
      e.adc > 0 &&
      e.adc < 4095 &&
      Number.isFinite(e.rms_adc_counts) &&
      e.rms_adc_counts >= 0 &&
      e.rms_adc_counts <= 2047.5;

    const evaluation = e.source === 'rms-eval';

    emg.bench_valid = !evaluation && rmsValid;

    emg.rms_eval_valid =
      evaluation &&
      rmsValid &&
      typeof e.rms_session === 'string' &&
      /^[0-9a-f]{32}$/.test(e.rms_session);

    if (emg.rms_eval_valid) {
      emg.rms_session = e.rms_session;
    }

    if (emg.bench_valid || emg.rms_eval_valid) {
      emg.rms_adc_counts = e.rms_adc_counts;
    }

    emg.status = 'invalid';
    emg.value = null;
  }

  const result = {
    seq: d.seq,
    t: d.t,
    pose: d.pose ?? null,
    emg
  };

  if ('timing' in d) {
    result.timing = {
      pose: decodeTiming(d.timing?.pose),
      emg: decodeTiming(d.timing?.emg)
    };
  }

  return result;
}
