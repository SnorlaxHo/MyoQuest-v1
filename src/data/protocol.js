// v1 carries only observations. The iPad owns session state, scores and source labels.
export function decode(text, previous) {
  if (typeof text !== 'string' || text.length > 24000) throw Error('Invalid packet');
  const d = JSON.parse(text);
  if (!d || d.v !== 1 || d.origin !== 'acquisition' || !Number.isSafeInteger(d.seq) || d.seq < 0 || !Number.isFinite(d.t) || d.t < 0 || previous && (d.seq <= previous.seq || d.t <= previous.t)) throw Error('Old or unsupported packet');
  const e = d.emg;
  const emg = e?.status === 'ok' && Number.isFinite(e.value) && e.value >= 0 && e.value <= 1 ? {
    status: 'ok',
    value: e.value
  } : {
    status: e?.status === 'disconnected' ? 'disconnected' : 'invalid',
    value: null
  };
  return {
    seq: d.seq,
    t: d.t,
    pose: d.pose ?? null,
    emg
  };
}
