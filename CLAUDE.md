# Apex 86: project notes for Claude

## The game

An arcade racing game for desktop browsers, built with three.js. Pick a real
circuit, pick a classic 80s or 90s GT or touring car, and race AI opponents.
It is track racing only, not open world.

- **Driving:** arcade first. Easy to pick up and fun straight away, not a
  simulator.
- **Opponents:** fun to race and a bit competitive. They fight for places and
  make mistakes, and they never feel unfair.
- **Look:** stylised realism. Believable car shapes and tracks, with bold,
  exaggerated animation and effects (body roll, squat, drift smoke, sparks,
  speed lines, camera punch). It should feel like an advanced arcade game, not
  a plain or retro-pixel one.
- **Mood:** 80s racing, in the colours, menus, sound and music.
- **Cars:** shaped after real racers of the era, with invented names and
  liveries. Don't use real makers' or sponsors' names or logos in the game.
- **Tracks:** real circuit layouts, built from open data.
- **Speed:** aim for 60 frames per second on integrated laptop graphics (Intel
  Iris Xe).

## Workflow

- **Commit first.** Before starting any new task or change, commit the current
  finished work so each change lands in its own commit. Don't stack a new
  change on top of uncommitted work.
- **Every change to the game gets a Linear issue first.** If a code or asset
  change has no issue yet (for example, it came up in chat or as a follow-up
  to other work), propose one before starting: show the title, description,
  parent epic or issue, and label, and wait for the user's approval. Then
  create it, set it to In Progress, and start the work. Commit it with the
  issue ID as described below. Documentation and tooling changes (this file,
  skills) don't need an issue.
- **Brainstorm Discussions items with the user first.** Before starting any
  sub-issue of the Discussions epic (DUS-95), at any depth, ask the user for a
  brainstorming session: talk through the goals, options and open questions
  together. Then show the plan and wait for their approval. Only then set
  the issue to In Progress and start.

## Subagents

Use Sonnet subagents (`model: "sonnet"`) for grunt work that they can finish
faster: wide searches, gathering and converting track data, repetitive edits,
bulk asset processing, routine test runs. The user has asked for this, so
there is no need to ask each time.

Do the work that needs attention to detail yourself: car handling, opponent
behaviour, car shapes, the look and feel, architecture, and anything subtle to
debug. Check what a subagent hands back before committing it. Never let two
agents edit the same files at once.

## Linear

Issues live in the "Apex 86" project of the DUS team. That team also holds
another game, Heliosphere, and both share the DUS numbers. Always set the
project to "Apex 86", use only the epics below, and never touch issues in the
other project.

| Epic | Issue | What goes in it |
| --- | --- | --- |
| Questions | DUS-93 | Things to clarify |
| Ideas | DUS-94 | Features to build |
| Discussions | DUS-95 | Brainstorm first, then build |
| Bugs | DUS-96 | Bugs found while playing |
| Housekeeping | DUS-97 | Repo and tooling |

Labels are Feature, Improvement and Bug. Epic is only for the five above.

## Running and testing

- `npm run dev` serves the game at http://localhost:8686.
- `npm test` checks the tracks, handling, races, controls and sound in about ten
  seconds. Run it before every commit.
- `npm run playtest -- 25 <folder> <circuit>` drives with key presses in a separate
  Chrome, then reports errors and frame rate and saves screenshots. Close other
  copies of the game first, or the frame rate reads low.
- In development the console has `apex`: `apex.run(10)` drives ten seconds at
  once. This can save a best lap, so clear
  `apex-86.best.brands-hatch.kessler-k3` from local storage afterwards.

## Code layout

- `src/tracks/`: `circuits.js` lists the circuits, next to their track data.
  `track.js` answers where a point is on the track and how high the ground is.
  Everything uses its ground height, so the car and the scenery always agree.
  Suzuka crosses over itself: when you ask about a point near a car, pass
  `car.spot.i` too, so you get the road the car is on.
- `src/car/`: `cars.js` lists the cars and how each one drives. `physics.js` is
  the handling, with its usual numbers at the top. `hull.js` is each car's
  outline seen from above, which is what barriers and other cars touch.
  `kessler.js`, `brenner.js`, `falkner.js`, `hayasei.js` and `veltrano.js` hold
  the shape of each car.
  `bodywork.js` turns that into a body, cabin and interior, using `wheels.js`
  and the building blocks in `shapes.js`; `livery.js` paints it and `model.js`
  puts it together. Each car has a detailed version for nearby cars (under
  40,000 triangles) and a simple one for the rest (under 6,000).
  `visual.js` moves the body, `effects.js` is smoke, sparks and skids.
  `autopilot.js` drives for the tests and `apex.run`.
- `src/race/`: `race.js` is the rules, the drivers and the difficulty levels,
  `driver.js` how an opponent thinks, `pace.js` how fast each corner can be
  taken, `contact.js` cars touching, `comeback.js` getting back on the road,
  `liveries.js` the paint.
- `src/audio/`: `engines.js` describes how each engine sounds, `synth.js`
  makes the engine, tyre and crash sounds in code,
  `mix.js` decides how loud each one is, `sound.js` plays them and the music,
  `jukebox.js` keeps the music going when a track fails to load.
  Files in `files/` must be CC0 or similar, and listed in `CREDITS.md`.
- `src/world/`: road, scenery, sky, and textures painted in code. `looks.js` is
  each circuit's time of day, colours, trees and landmarks, `skyline.js` the
  hills on the horizon, `landmarks.js` the arches, old bridge and big wheel.
- `src/game/`: camera, controls, laps and the on-screen display. `chooser.js` is
  the car and circuit screen, `store.js` is what the game remembers.
- To add a car: list it in `cars.js` with its handling and outline, make its shape and add
  it to `BODIES` in `model.js`, give it an engine in `engines.js`, and give it to
  a few drivers in `FIELD` in `race.js`. Give each car a clear strength and
  weakness, but keep lap times within about a second of the others; the tests check.
  Search the web for its name first, in case it is a real maker or means
  something unpleasant.
- To add a circuit: follow `tools/README.md` to build its data, list it in
  `circuits.js`, and give it a look of its own in `looks.js`.
- `tools/`: the track builder and the play-test. See `tools/README.md`.

Opponents drive the same cars as the player can, and only differ in how hard they
push. Don't give them extra speed or grip.

Keep `track.js`, `circuits.js`, `cars.js`, `hull.js`, `physics.js`, `autopilot.js`,
`laps.js`, `store.js`, `engines.js`, `synth.js`, `mix.js`, `jukebox.js` and all of
`src/race/` free of graphics, so the tests can run them.

## This repository is public

Anyone can read every file, commit message and author line, including old
versions. Before each commit, check the staged changes for personal details:
names, email addresses, account or chat links, paths from someone's computer,
keys, tokens and `.env` files. Leave them out of commit messages too, session
links included.

Only add models, textures, sounds, music, fonts and track data with a licence
that allows sharing them here. Record each one, with its source and licence,
in `CREDITS.md`.

## Commit messages

Commit straight to `main` (no branches or pull requests). When a change
comes from a Linear issue, start the subject with the issue ID and end the
body with a keyword line (DUS-120 is only an example ID):

```
DUS-120: Add drift smoke

The rear tyres now leave smoke when the car slides.

Fixes DUS-120
```

- `Fixes DUS-120` for work that completes the issue, `Part of DUS-120` for
  partial work. Several issues: `Fixes DUS-120, DUS-121`.
- A change with no issue gets a plain subject and no keyword line.
- Linear's GitHub integration picks up pushed commits: it attaches each
  commit to the issues it names, and `Fixes` moves the issue to Done
  (usually within a minute). After pushing, check the issue. If the link
  or status didn't arrive, set it by hand and attach the GitHub commit link.

Commit as the repository's owner, with the GitHub noreply address, never a
personal one. Set this once in each clone, before the first commit:

```bash
git config user.name "Malisha4065"
git config user.email "128911037+Malisha4065@users.noreply.github.com"
```
