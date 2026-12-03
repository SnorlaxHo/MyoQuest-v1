// Experimental RMS calibration.
// Input: RMS ADC counts.
// Output: relative activation, not %MVC.

const validRms = x =>
  Number.isFinite(x) &&
  x >= 0 &&
  x <= 2047.5;

function summarize(rows) {
  if (!Array.isArray(rows) ||
      rows.length < 12 ||
      !rows.every(validRms)) {
    throw Error('Invalid RMS calibration samples');
  }

  const sorted = [...rows].sort((a,b) => a-b);

  const quantile = p =>
    sorted[Math.floor((sorted.length-1)*p)];

  return {
    median: quantile(.5),
    spread: quantile(.9)-quantile(.1)
  };
}

export function createRmsCalibration(rest, work) {
  const a = summarize(rest);
  const b = summarize(work);
  const span = b.median-a.median;

  // Experimental signal-separation criterion.
  // Not a clinical or electrical safety threshold.
  const minimum = Math.max(
    1,
    3*a.spread,
    3*b.spread
  );

  if (span < minimum) {
    throw Error(
      'RMS calibration ranges overlap'+
      ' | Rest: '+a.median.toFixed(2)+
      ' | Work: '+b.median.toFixed(2)+
      ' | Rest spread: '+a.spread.toFixed(2)+
      ' | Work spread: '+b.spread.toFixed(2)+
      ' | Delta: '+span.toFixed(2)+
      ' | Required: '+minimum.toFixed(2)+
      ' | Rest N: '+rest.length+
      ' | Work N: '+work.length
    );
  }

  return {
    rest: a.median,
    work: b.median,
    span,
    restSpread: a.spread,
    workSpread: b.spread,
    units: 'ADC counts'
  };
}

// Experimental distribution-based RMS separation.
// Not a physiological or clinical validation criterion.
export function createSeparatedRmsCalibration(rest, work) {
  const a = summarize(rest);
  const b = summarize(work);

  const q = (rows, p) => {
    const sorted = [...rows].sort((x,y) => x-y);
    return sorted[Math.floor((sorted.length-1)*p)];
  };

  const span = b.median - a.median;
  const minimum = Math.max(1, 3*a.spread);
  const noiseFloor = q(rest,.9) + minimum;
  const workP20 = q(work,.2);

  const activeFraction =
    work.filter(x => x > noiseFloor).length / work.length;

  if (span < minimum || workP20 <= noiseFloor) {
    throw Error(
      'RMS separation insufficient' +
      ' | Rest: '+a.median.toFixed(2) +
      ' | Work: '+b.median.toFixed(2) +
      ' | Noise floor: '+noiseFloor.toFixed(2) +
      ' | Work P20: '+workP20.toFixed(2) +
      ' | Above floor: '+(activeFraction*100).toFixed(1)+'%'
    );
  }

  return {
    rest: a.median,
    work: b.median,
    span,
    restSpread: a.spread,
    workSpread: b.spread,
    noiseFloor,
    workP20,
    activeFraction,
    method: 'distribution-v1',
    units: 'ADC counts'
  };
}

export function normalizeRms(rms, cal) {
  if (!validRms(rms) ||
      !cal ||
      !Number.isFinite(cal.rest) ||
      !Number.isFinite(cal.span) ||
      cal.span <= 0) {
    return null;
  }

  return Math.max(
    0,
    Math.min(1,(rms-cal.rest)/cal.span)
  );
}


// Off-body diagnostic normalization.
// Synthetic reference; never used for scoring.
export function createBenchNormalizer() {
  let rows = [];
  let lastSeq = null;
  let cal = null;
  let value = null;
  let error = false;

  function snapshot() {
    return {
      count: rows.length,
      baseline: cal?.rest ?? null,
      reference: cal?.work ?? null,
      value,
      error,
      source: 'bench',
      referenceType: 'synthetic'
    };
  }

  function reset() {
    rows = [];
    lastSeq = null;
    cal = null;
    value = null;
    error = false;
    return snapshot();
  }

  function observe(seq, rms) {
    if (!Number.isSafeInteger(seq) ||
        seq < 0 || !validRms(rms)) {
      return reset();
    }

    if (lastSeq !== null && seq < lastSeq) {
      reset();
    }

    if (seq === lastSeq) return snapshot();

    lastSeq = seq;

    if (!cal && !error) {
      rows.push(rms);

      if (rows.length >= 40) {
        const sorted = [...rows].sort((a,b)=>a-b);
        const median = sorted[19];

        try {
          cal = createRmsCalibration(
            rows,
            Array(20).fill(median+100)
          );
        } catch {
          error = true;
        }
      }
    }

    value = cal ? normalizeRms(rms,cal) : null;

    return snapshot();
  }

  return {observe, reset};
}


// Convert independently captured RMS observations
// to the existing relative-activation interface.
export function calibrateRmsRows(rest, work) {
  const rows = [...rest, ...work];

  if (!rows.length ||
      !rows.every(row => validRms(row.rms))) {
    throw Error('Missing RMS observations');
  }

  const session = rows[0].rmsSession;

  if (typeof session !== 'string' ||
      !session ||
      !rows.every(row => row.rmsSession === session)) {
    throw Error('Sensor connection changed. Recalibrate.');
  }

  const calibration = createSeparatedRmsCalibration(
    rest.map(row => row.rms),
    work.map(row => row.rms)
  );

  const convert = row => ({
    ...row,
    emg: normalizeRms(row.rms, calibration)
  });

  return {
    rest: rest.map(convert),
    work: work.map(convert),
    rms: {
      ...calibration,
      session,
      referenceType: 'measured'
    }
  };
}
