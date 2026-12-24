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
    // the wheel's radius. `rear` is for wider back wheels. `hull` is how far the
    // body reaches to each side, to the front and to the back.
    size: { axle: 1.28, half: 0.74, wheel: 0.315, hull: [0.88, 2.24, 2.26] },
  },
  'brenner-s23': {
    name: 'Brenner S23',
    kind: 'Sports saloon',
    about: 'Light on its feet and quick to change direction, but short of breath on the straights.',
    handling: { ...HANDLING, topSpeed: 64.5, push: 10.8, grip: 17.7, driftGrip: 16.8, tightest: 5.8, turnIn: 11, rough: 0.94, gears: [13.5, 22.5, 32, 44, 66.5] },
    engine: 'howl',
    size: { axle: 1.29, half: 0.72, wheel: 0.305, hull: [0.87, 2.21, 2.22] },
  },
  'falkner-t9': {
    name: 'Falkner T9',
    kind: 'Rear-engined turbo',
    about: 'Leaps out of corners and loves to drift. Lift off halfway round one and the tail comes too.',
    handling: { ...HANDLING, topSpeed: 66.5, push: 12.4, grip: 16.1, driftGrip: 16.8, turnIn: 8, driftAngle: 0.36, rough: 0.92, liftOff: 0.2, gears: [17, 30, 46, 69.5] },
    engine: 'growl',
    size: { axle: 1.16, half: 0.75, rear: 0.785, wheel: 0.315, hull: [0.92, 2.16, 2.21] },
  },
  'hayasei-rz6': {
    name: 'Hayasei RZ6',
    kind: 'Turbo coupe',
    about: 'Shoots off the line and stays calm at any speed, but feels its weight in tight corners.',
    handling: { ...HANDLING, topSpeed: 68, push: 11.2, launch: 0.3, grip: 17.7, slowGrip: 0.87, tightest: 7.4, turnIn: 8.2, driftAngle: 0.25, rough: 0.97, gears: [16, 27, 40, 54, 70.5] },
    engine: 'straight',
    size: { axle: 1.3, half: 0.765, rear: 0.78, wheel: 0.325, hull: [0.9, 2.2, 2.26] },
  },
  'veltrano-v8': {
    name: 'Veltrano V8',
    kind: 'Wedge supercar',
    about: 'The fastest car on the straights. Brake early, and be patient in slow corners.',
    handling: { ...HANDLING, topSpeed: 72.5, push: 10.7, brakes: 14.6, grip: 18, slowGrip: 0.9, driftGrip: 15.8, tightest: 7.2, turnIn: 9.4, rough: 0.88, gears: [17, 30, 44, 59, 76.5] },
    engine: 'thunder',
    size: { axle: 1.24, half: 0.78, rear: 0.82, wheel: 0.315, hull: [0.94, 2.19, 2.21] },
  },
};
