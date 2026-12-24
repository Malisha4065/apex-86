// Lap timing. Counts the distance driven along the track, so a lap only
// finishes after a full one: turning round at the line doesn't count.
export function createLaps(length, startS, best = null) {
  const laps = { current: 0, last: null, best, lap: 0, started: false, finished: 0, isBest: false };
  let s = startS;
  let driven = startS > length / 2 ? startS - length : startS;
  if (driven >= 0) { laps.started = true; laps.lap = 1; }

  // Returns true on the step that finishes a lap.
  laps.update = (now, dt) => {
    let moved = now - s;
    if (moved > length / 2) moved -= length;
    if (moved < -length / 2) moved += length;
    s = now;
    driven += moved;
    if (!laps.started) {
      if (driven < 0) return false;
      laps.started = true;
      laps.lap = 1;
      laps.current = moved > 0 ? (driven / moved) * dt : 0;
      return false;
    }
    laps.current += dt;
    if (driven < laps.lap * length) return false;
    const past = moved > 0 ? ((driven - laps.lap * length) / moved) * dt : 0;
    laps.last = laps.current - past;
    laps.isBest = laps.best === null || laps.last < laps.best;
    if (laps.isBest) laps.best = laps.last;
    laps.current = past;
    laps.lap += 1;
    laps.finished += 1;
    return true;
  };
  return laps;
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined) return '-:--.---';
  const ms = Math.round(seconds * 1000);
  const minutes = Math.floor(ms / 60000);
  const rest = ((ms % 60000) / 1000).toFixed(3).padStart(6, '0');
  return `${minutes}:${rest}`;
}
