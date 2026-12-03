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
    throw Error('RMS calibration ranges overlap');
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
