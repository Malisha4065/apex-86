# Tools

## Play-test

With `npm run dev` running, this drives the car with key presses in a separate
Chrome window you don't see, then reports errors, frame rate and any crashes:

```bash
npm run playtest -- 25 <folder for screenshots>
```

Close other copies of the game first, or the frame rate will read low.

## Building a track

`build-track.mjs` turns open data into `src/tracks/brands-hatch.json`. It needs
one folder holding:

- `BrandsHatch.csv` from the `tracks` folder of the
  [racetrack database](https://github.com/TUMFTM/racetrack-database)
- `raceline.csv`: `BrandsHatch.csv` from that database's `racelines` folder
- `osm.json`: the area's raceways, buildings, woods and trees from the
  [Overpass API](https://overpass-api.de), saved with `out geom`
- `t_<x>_<y>.png`: height tiles at zoom 15, from
  `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/15/<x>/<y>.png`

```bash
node tools/build-track.mjs <folder>
```

It lines the centre line up with the map, reads the real heights under it and
names the corners. The average error it prints should be under two metres.
