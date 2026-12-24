// Every circuit in the game. The track data is only fetched when it is needed.
// `length` is in metres, and `laps` is how long a race is.
export const CIRCUITS = {
  'brands-hatch': {
    name: 'Brands Hatch',
    country: 'United Kingdom',
    length: 3905,
    laps: 3,
    about: 'A plunging first corner, blind crests and a fast run through the woods.',
    load: () => import('./brands-hatch.json').then((file) => file.default),
  },
  monza: {
    name: 'Monza',
    country: 'Italy',
    length: 5790,
    laps: 2,
    about: 'Flat out through a royal park. Long straights, tight chicanes and very late braking.',
    load: () => import('./monza.json').then((file) => file.default),
  },
  spa: {
    name: 'Spa',
    country: 'Belgium',
    length: 7000,
    laps: 2,
    about: 'Seven kilometres of misty forest, with the famous climb through Eau Rouge and Raidillon.',
    load: () => import('./spa.json').then((file) => file.default),
  },
  spielberg: {
    name: 'Spielberg',
    country: 'Austria',
    length: 4315,
    laps: 3,
    about: 'Short and steep, under snowy peaks. Three big climbs and braking zones made for passing.',
    load: () => import('./spielberg.json').then((file) => file.default),
  },
  suzuka: {
    name: 'Suzuka',
    country: 'Japan',
    length: 5803,
    laps: 2,
    about: 'A flowing figure of eight that crosses over its own bridge, at sunset under the big wheel.',
    load: () => import('./suzuka.json').then((file) => file.default),
  },
};
