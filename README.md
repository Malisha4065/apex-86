# Apex 86

An arcade racing game for desktop browsers. Pick a real circuit, pick a classic
80s or 90s GT or touring car, and race a grid of opponents.

- Easy to drive, with big slides and bold effects
- Real circuit layouts, built from open data
- Cars inspired by the racers of the era
- An 80s look and soundtrack

There are five circuits, each with its own time of day:

- **Brands Hatch**, United Kingdom: blind crests and woods on a summer evening.
- **Monza**, Italy: long straights and tight chicanes in a golden royal park.
- **Spa**, Belgium: seven kilometres of misty forest and big climbs.
- **Spielberg**, Austria: short and steep, under snowy peaks.
- **Suzuka**, Japan: a figure of eight over its own bridge, at sunset.

And five cars:

- **Kessler K3:** a turbo touring car. Steady, and good for learning a circuit.
- **Brenner S23:** a nimble saloon. Quick through corners, slower on straights.
- **Falkner T9:** a rear-engined turbo. Leaps out of corners and loves to drift,
  but swings its tail if you lift off halfway round.
- **Hayasei RZ6:** a turbo coupe. Best off the line and very stable, but heavy in
  tight corners.
- **Veltrano V8:** a wedge supercar. Fastest on the straights, but slow to stop
  and clumsy in slow corners.

Race nine opponents over two or three laps on easy, normal or hard, or drive alone in time
trial. You start last. Choose **Car and circuit** on the title screen to change
either one. If you end up in the sand, go back on track with R or B: it costs you a
few seconds. Your choice is remembered, and so is your best lap for each car on
each circuit.

| | Keyboard | Gamepad |
| --- | --- | --- |
| Accelerate, brake | Up, Down or W, S | Triggers |
| Steer | Left, Right or A, D | Left stick |
| Drift | Tap Space while turning | A |
| Change camera | C | Y |
| See the front of your car | Hold V | Hold the right stick back |
| See the side of your car | Hold B | Hold the right stick left or right |
| Car and circuit (title screen) | C | Y |
| Back on track | R | B |
| Pause | Esc | Start |
| Sound on or off | M | |

## Running it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:8686. `npm test` checks the game's logic, and
`npm run build` makes the version to put online, in `dist/`.

The tracks are built from open data, and the music is free to share. See [CREDITS.md](CREDITS.md).
