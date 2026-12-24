# Credits

Everything not listed here (code, cars, liveries, textures) was made for this
game. The cars, teams and sponsors are invented.

## Track data: `src/tracks/*.json`

Built by `tools/build-track.mjs`. For every circuit:

- **Centre line, road widths and racing line:** [TUMFTM racetrack-database](https://github.com/TUMFTM/racetrack-database),
  Technical University of Munich, licensed under LGPL-3.0. Its centre lines
  come from OpenStreetMap.
- **Corner positions, woods, trees and buildings:** © [OpenStreetMap](https://www.openstreetmap.org/copyright)
  contributors, licensed under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- **Hills on the skyline:** [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
  on AWS, by Mapzen, described below. Brands Hatch has none.

The heights of the road and the land around it have been resampled, smoothed and
measured from the start line. They come from:

- **Brands Hatch:** Terrain Tiles. United Kingdom terrain data © Environment
  Agency copyright and/or database right 2015. All rights reserved.
- **Monza:** DTM 5x5 (ed. 2015), Regione Lombardia,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Spa:** Source: Service public de Wallonie (SPW), Relief de la Wallonie,
  [Modèle Numérique de Terrain (MNT) 2021-2022](https://geodata.wallonie.be/id/a004e570-99d6-4fe5-b83d-49b774409278),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Spielberg:** Terrain Tiles. © offene Daten Österreichs, Digitales
  Geländemodell (DGM) Österreich, CC BY 3.0 AT.
- **Suzuka:** [GSI Tiles](https://maps.gsi.go.jp/development/ichiran.html)
  (DEM5A, DEM10B), Geospatial Information Authority of Japan,
  [PDL 1.0](https://www.digital.go.jp/resources/open_data/public_data_license_v1.0).

The Terrain Tiles also hold: Europe terrain data produced using Copernicus data
and information funded by the European Union, EU-DEM layers; SRTM data courtesy
of the U.S. Geological Survey; and ETOPO1, U.S. National Oceanic and Atmospheric
Administration.

Because they are derived from OpenStreetMap, the track files themselves are
available under the ODbL 1.0.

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
