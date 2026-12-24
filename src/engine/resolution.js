// Keeps the game smooth by drawing fewer pixels when frames take too long.
export function createResolution(renderer, camera) {
  const most = Math.min(devicePixelRatio || 1, 1.5);
  let scale = 1;
  let time = 0;
  let frames = 0;
  let calm = 0;
  let slow = 0;
  let settled = 0;

  function apply() {
    renderer.setPixelRatio(most * scale);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', apply);
  apply();

  return {
    get scale() { return scale; },
    fps: 0,
    update(dt, active) {
      // Gaps this long mean the page was in the background, not that it's slow.
      if (!active || document.hidden || dt > 0.25) { time = 0; frames = 0; return; }
      time += dt;
      frames += 1;
      if (time < 1) return;
      const fps = frames / time;
      this.fps = fps;
      time = 0;
      frames = 0;
      // The first seconds are always uneven, and one bad second is just a hiccup.
      settled += 1;
      slow = fps < 50 && settled > 3 ? slow + 1 : 0;
      if (slow >= 2 && scale > 0.55) { scale = Math.max(0.55, scale - 0.1); calm = -20; slow = 0; apply(); }
      // Only step back up after a long smooth spell, so it doesn't flicker.
      else if (fps > 58 && scale < 1) { calm += 1; if (calm > 8) { scale = Math.min(1, scale + 0.05); calm = 0; apply(); } } else calm = Math.min(calm, 0);
    },
  };
}
