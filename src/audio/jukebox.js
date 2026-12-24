// Keeps one music track playing. If a track fails to load, it loads the file
// again by itself, waiting a little longer after each failure.
const FIRST_WAIT = 1000; // milliseconds
const LONGEST_WAIT = 15000;
const FADE = 1200; // how long an old track gets to fade out

// `players` are audio elements by name. `fadeOut(name)` turns one down.
export function createJukebox(players, fadeOut, later = setTimeout) {
  let playing = null;
  let asleep = false;
  let wait = FIRST_WAIT;
  let retrying = false;

  function start(name) {
    const player = players[name];
    // A player that has failed refuses to play until it is told to load again.
    if (player.error) player.load();
    player.play().then(() => { if (playing === name) wait = FIRST_WAIT; }, (problem) => {
      if (playing !== name) return; // cancelled by a change of track
      // The browser wants a key press first, and the next one asks again.
      if (problem?.name === 'NotAllowedError') playing = null;
      else retry();
    });
  }

  function retry() {
    if (retrying || asleep) return;
    retrying = true;
    later(() => {
      retrying = false;
      if (playing && !asleep) start(playing);
    }, wait);
    wait = Math.min(wait * 2, LONGEST_WAIT);
  }

  // A track can also fail partway through, when the connection drops.
  for (const [name, player] of Object.entries(players)) player.onerror = () => { if (playing === name) retry(); };

  return {
    play(name, { fromTop = false } = {}) {
      if (playing === name) return;
      const old = playing;
      if (old) {
        fadeOut(old);
        later(() => { if (playing !== old) players[old].pause(); }, FADE);
      }
      playing = name;
      wait = FIRST_WAIT;
      if (fromTop) players[name].currentTime = 0;
      start(name);
    },
    // Forgets the track that just finished, so the same one can follow it.
    finished() { playing = null; },
    sleep(hidden) {
      asleep = hidden;
      if (!playing) return;
      if (hidden) players[playing].pause(); else start(playing);
    },
    get playing() { return playing; },
    get heard() {
      const player = players[playing];
      return Boolean(player && !player.paused && !player.error && player.readyState > 2);
    },
  };
}
