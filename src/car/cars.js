// Every car in the game: its name, how it drives and where its wheels are. No
// graphics here, so races can be run in the tests. The shape of each car goes
// in BODIES in model.js, under the same id.
import { HANDLING } from './physics.js';

export const CARS = {
  'kessler-k3': {
    name: 'Kessler K3',
    kind: 'Turbo touring car',
    about: 'Steady and easy to trust. A good car for learning a circuit.',
    handling: HANDLING,
    engine: 'warble', // one of ENGINES in audio/engines.js
    // Metres from the middle to each axle, from the middle to each wheel, and
    // the wheel's radius. `rear` is for wider back wheels.
    size: { axle: 1.28, half: 0.74, wheel: 0.315 },
  },
  'brenner-s23': {
    name: 'Brenner S23',
    kind: 'Sports saloon',
    about: 'Light on its feet and quick to change direction, but short of breath on the straights.',
    handling: { ...HANDLING, topSpeed: 62, push: 10.8, grip: 18.2, driftGrip: 16.8, tightest: 5.8, turnIn: 11, rough: 0.94, gears: [13.5, 22.5, 32, 43, 63.5] },
    engine: 'howl',
    size: { axle: 1.29, half: 0.72, wheel: 0.305 },
  },
  'falkner-t9': {
    name: 'Falkner T9',
    kind: 'Rear-engined turbo',
    about: 'Leaps out of corners and loves to drift. Lift off halfway round one and the tail comes too.',
    handling: { ...HANDLING, topSpeed: 66.5, push: 12.4, grip: 16.1, driftGrip: 16.8, turnIn: 8, driftAngle: 0.36, rough: 0.92, liftOff: 0.2, gears: [17, 30, 46, 69.5] },
    engine: 'growl',
    size: { axle: 1.16, half: 0.75, rear: 0.785, wheel: 0.315 },
  },
};
