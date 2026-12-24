# Credits

Everything not listed here (code, cars, liveries, textures) was made for this
game. The cars, teams and sponsors are invented.

## Track data: `src/tracks/brands-hatch.json`

Built by `tools/build-track.mjs` from:

- **Centre line, road widths and racing line:** [TUMFTM racetrack-database](https://github.com/TUMFTM/racetrack-database),
  Technical University of Munich, licensed under LGPL-3.0. Its centre lines
  come from OpenStreetMap.
- **Corner positions, woods, trees and buildings:** © [OpenStreetMap](https://www.openstreetmap.org/copyright)
  contributors, licensed under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- **Heights:** [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
  on AWS, by Mapzen. United Kingdom terrain data © Environment Agency copyright
  and/or database right 2015. All rights reserved.

Because it is derived from OpenStreetMap, the track file itself is available
under the ODbL 1.0.

This game is not connected to or endorsed by the owners of any circuit.

## Sound and music: `src/audio/files/`

All of these are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
(public domain), so credit isn't required. Thank you all the same.

| File | From |
| --- | --- |
| `vintage-menu.ogg` | [Vintage Menu](https://opengameart.org/content/vintage-menu) by iamoneabe, converted from MP3 |
| `space-city.ogg` | [Space City](https://opengameart.org/content/space-city) by MintoDog |
| `synthwave-house-loop.ogg` | [Synthwave House Loop](https://opengameart.org/content/synthwave-house-loop) by Fupi |
| `click.ogg`, `select.ogg`, `confirm.ogg` | `click_003`, `select_001` and `confirmation_001` from [Interface Sounds](https://opengameart.org/content/interface-sounds) by [Kenney](https://kenney.nl) |

The engine, tyres, wind, crashes and beeps are made in code, in
`src/audio/synth.js`.

## Libraries

- [three.js](https://threejs.org), MIT licence
- [Vite](https://vite.dev), MIT licence (only used to build the game)
