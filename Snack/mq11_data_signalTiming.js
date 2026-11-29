// MyoQuest v1 - independent sensor timing and freshness.

export const MAX_SAMPLE_AGE_MS = 300;

export function channelObservation({
  packet,
  channel,
  receivedAt,
  now,
  simulated = false
}) {
  if (!Number.isFinite(now)) return null;

  if (simulated) {
    return {
      seq: now,
      tMs: now,
      ageMs: 0,
      source: 'sim',
      clock: 'local'
    };
  }

  if (!packet ||
      !Number.isFinite(receivedAt) ||
      now < receivedAt) {
    return null;
  }

  const localAge = now - receivedAt;

  if ('timing' in packet) {
    const timing = packet.timing?.[channel];

    if (!timing ||
        !Number.isSafeInteger(timing.seq) ||
        timing.seq < 0 ||
        !Number.isFinite(timing.t_ms) ||
        timing.t_ms < 0 ||
        !Number.isFinite(timing.age_ms) ||
        timing.age_ms < 0) {
      return null;
    }

    const ageMs = timing.age_ms + localAge;

    if (ageMs > MAX_SAMPLE_AGE_MS) {
      return null;
    }

    return {
      seq: timing.seq,
      tMs: timing.t_ms,
      ageMs,
      source: 'stream',
      clock: 'host'
    };
  }

  // Compatibility with older bridge packets.
  if (localAge > MAX_SAMPLE_AGE_MS ||
      !Number.isSafeInteger(packet.seq) ||
      packet.seq < 0 ||
      !Number.isFinite(packet.t) ||
      packet.t < 0) {
    return null;
  }

  return {
    seq: packet.seq,
    tMs: packet.t,
    ageMs: localAge,
    source: 'legacy',
    clock: 'packet'
  };
}

export function isNewObservation(current, previous) {
  return !!current &&
    (!previous ||
      (
        current.source === previous.source &&
        current.clock === previous.clock &&
        current.seq > previous.seq &&
        current.tMs >= previous.tMs
      ));
}

export function isNewPair(pose, emg, previous = null) {
  return isNewObservation(pose, previous?.pose) &&
    isNewObservation(emg, previous?.emg);
}

export function pairSkewMs(pose, emg) {
  if (!pose || !emg ||
      pose.clock !== 'host' ||
      emg.clock !== 'host') {
    return null;
  }

  return Math.abs(pose.tMs - emg.tMs);
}
