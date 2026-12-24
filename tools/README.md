# Tools

## Play-test

With `npm run dev` running, this drives the car with key presses in a separate
Chrome window you don't see, then reports errors, frame rate and any crashes:

```bash
npm run playtest -- 25 <folder for screenshots> monza
```

The last word is the circuit, Brands Hatch if you leave it out. Close other copies of the game first, or the frame rate will read low.

## Building a track

`build-track.mjs` turns open data into `src/tracks/<id>.json`:

```bash
node tools/build-track.mjs monza <folder>
```

What it can't work out by itself is in `recipes/<id>.json`: where the circuit is
on the map, which map lines belong to it, its corners, grandstands and start line,
and how much land to include. Places on the lap are in metres from the first
point of the centre line. `level` lists stretches where the height map shows a
tunnel under the road, and `bridge` is where a circuit crosses itself.

The folder holds what you downloaded:

- `track.csv` and `raceline.csv`: the circuit's files from the `tracks` and
  `racelines` folders of the
  [racetrack database](https://github.com/TUMFTM/racetrack-database)
- `osm.json`: the area's raceways, buildings, woods and trees from the
  [Overpass API](https://overpass-api.de), saved with `out geom`
- `t_<x>_<y>.png`: height tiles at zoom 15, from
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/15/<x>/<y>.png`
- `dem.json`, if those tiles aren't good enough: a plain grid of heights from
  somewhere better. In woods the tiles often show the treetops. Compare the
  highest and lowest points with published figures first.
- `wide_<x>_<y>.png` at zoom 11 and `far_<x>_<y>.png` at zoom 9, from the same
  place as the tiles: the hills on the skyline, up to 11 and 70 kilometres away

It lines the centre line up with the map and reads the real heights under it. The
average error it prints should be under two metres. Then add the circuit to
`src/tracks/circuits.js`, `src/world/looks.js` and `HILLS` in
`tests/track.test.mjs`, and its sources to `CREDITS.md`.
