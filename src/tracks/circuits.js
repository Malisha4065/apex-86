// Every circuit in the game. The track data is only fetched when it is needed.
export const CIRCUITS = {
  'brands-hatch': {
    name: 'Brands Hatch',
    country: 'United Kingdom',
    length: 3905, // metres
    about: 'A plunging first corner, blind crests and a fast run through the woods.',
    load: () => import('./brands-hatch.json').then((file) => file.default),
  },
};
