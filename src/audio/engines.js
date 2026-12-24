// What each engine sounds like, by the name cars.js gives it.
// - revs: engine speed when idling and at the red line
// - layers: engine speeds that have a loop
// - timing, force: how unevenly each cylinder fires, and how hard
// - fade: how long a bang lasts, in seconds
// - hiss: how rough each bang is
// - pipes: how the exhaust rings, as [pitch, sharpness, loudness]
// - turbo: how loud its whistle and its whoosh are, and how high the whoosh is
export const ENGINES = {
  // Five cylinders and a turbo: an uneven warble.
  warble: {
    revs: [1000, 7500], layers: [1900, 3700, 6300],
    timing: [0, 0.018, -0.022, 0.026, -0.012], force: [1, 0.82, 1.12, 0.78, 1.05], fade: 0.0032, hiss: 0.55, drive: 0.5,
    pipes: [[95, 1.1, 1.5], [230, 1.8, 1.3], [520, 2.4, 1.1], [1150, 2.6, 0.9], [2300, 1.8, 0.55], [3900, 1.4, 0.25]],
    turbo: { whistle: 0.02, blow: 0.5, pitch: 1 },
  },
  // Four cylinders that rev very high, with open intakes and no turbo.
  howl: {
    revs: [1300, 9200], layers: [2400, 4700, 7900],
    timing: [0, 0.006, -0.005, 0.004], force: [1, 0.93, 1.04, 0.95], fade: 0.0021, hiss: 0.4, drive: 0.62,
    pipes: [[160, 1.2, 0.5], [380, 2, 0.8], [820, 3, 1.4], [1600, 3.4, 1.8], [2900, 2.6, 1.4], [4900, 1.6, 0.6]],
  },
  // Six cylinders lying flat, in two banks, and one very big turbo.
  growl: {
    revs: [900, 6800], layers: [1700, 3300, 5700],
    timing: [0, 0.03, 0, 0.03, 0, 0.03], force: [1.15, 0.72, 1.05, 0.7, 1.1, 0.76], fade: 0.0052, hiss: 0.36, drive: 0.5,
    pipes: [[68, 1.2, 2.1], [150, 1.7, 1.9], [330, 2, 1.1], [720, 2.2, 0.5], [1400, 1.6, 0.22]],
    turbo: { whistle: 0.032, blow: 0.85, pitch: 0.72 },
  },
};
