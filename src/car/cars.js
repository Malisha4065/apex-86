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
    // Metres from the middle to each axle, from the middle to each wheel, and the wheel's radius.
    size: { axle: 1.28, half: 0.74, wheel: 0.315 },
  },
};
