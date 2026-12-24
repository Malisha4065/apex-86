# Apex 86

An arcade racing game for desktop browsers. Pick a real circuit, pick a classic
80s or 90s GT or touring car, and race a grid of opponents.

- Easy to drive, with big slides and bold effects
- Real circuit layouts, built from open data
- Cars inspired by the racers of the era
- An 80s look and soundtrack

So far you can drive one car around Brands Hatch against the clock. Opponents
come next.

| | Keyboard | Gamepad |
| --- | --- | --- |
| Accelerate, brake | Up, Down or W, S | Triggers |
| Steer | Left, Right or A, D | Left stick |
| Drift | Tap Space while turning | A |
| Change camera | C | Y |
| Back on track | R | B |
| Pause | Esc | Start |

## Running it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:8686. `npm test` checks the game's logic, and
`npm run build` makes the version to put online, in `dist/`.

The track is built from open data. See [CREDITS.md](CREDITS.md).
