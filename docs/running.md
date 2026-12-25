# Running

## Commands and how long they take

Measured on the development machine, a laptop with an Intel i3-N300 (8 efficiency cores) and 7.5 GB of memory, while other work
held five of the cores.

| Command | What | Time |
|---|---|---|
| `npm run checks` | the checks of the solvers, the microphysics, static stars, an evolution, the Sun and the hard moments of a life | 217 s on 4 threads |
| `npm run polytropes` | the solvers on polytropes, with their orders of convergence | seconds |
| `npm run zams` | 43 stars of 0.3–30 Msun, 800 cells | 32 s (12 s with all the cores free) |
| `npm run sun` | the calibration (2 iterations of 3 stars at once), then the Sun to a white dwarf of 10⁻³ L☉ | 1 min, then 2.4 hours with all the cores busy |
| `npm run tracks` with `tracks.until: "hydrogen"` | main-sequence tracks | under a minute a track on one thread |
| `npm run tracks` with `"helium"`, `"agb"` | to the helium flash or the end of helium burning; to the tip of the AGB or carbon ignition | 21 min to the flash and some 45 to the tip for 1 Msun on one thread, two and a half times as long with all the cores busy |
| `npm run tracks` with `"dwarf"` (`config.json`) | to white dwarfs of 10⁻³ L☉ or carbon ignition, 13 masses | with seven of them at once 2.5–3.5 hours each for 0.9–1.5, 4 and 5 Msun, 3.5–4 hours for 2–3 Msun, 36 min for 7 Msun, 7–11 min for 10 and 15 Msun; some 5 hours in all |
| `npm run compare -- runs/<a> runs/<b>` | runs side by side: how and when each star ended, the mass it left, its crossing, late flash and cooling, its steps | seconds |
| `node src/tracks-report.js runs/<run>-tracks` | the page of a run of tracks again from its files, ended or under way | seconds |
| `node src/sun-report.js runs/<run>-sun` | the same for the Sun | a second |
| `npm run picture -- runs/<run>-tracks` (or `-sun`) | the HR diagram in the colors of the stars (`hr.svg`), or the life of the Sun (`life.svg`) | seconds |

0.9–1.5 Msun take 5600–6000 steps to the asymptotic giant branch (some 3600 to the flash, 1800–2000 for the flash and its
subflashes, 300 while helium burns in the center), 1800–5000 on it and 1200–2500 from there to a white dwarf; 2–5 Msun, which
ignite helium quietly, 610–880, 7100–18 200 and 1400–3800. A step takes some 0.3–0.5 s, 0.7–1.1 s with most of the cores busy.
The first run builds `data/electrons.bin` (3 s, not in the repository).

Any file of the same shape as `config.json` can be passed: `npm run tracks -- other.json`. To try something quickly, copy
`config.json` with fewer masses, `"until": "hydrogen"` or `"helium"`, or fewer `"threads"`.

## Memory and threads

A worker thread holds some 200 MB, so eight tracks fit beside a desktop into 7.5 GB. `tracks.threads` limits them (default: all
cores), `--threads` for one time.

## Long runs: look, stop, carry on

- Start them in the background, at a low priority if the machine is in use, with the output to a file:
  `nohup nice -n 19 node src/tracks.js > run.log 2>&1 &`. `tracks.js` prints a line as each mass ends; `sun.js` prints each
  calibration iteration and the end.
- Every star writes its history and its state to disk every 200 steps. The page of a run under way can be drawn at any time
  (`node src/tracks-report.js runs/<run>-tracks`), and `tail -1 runs/<run>-tracks/history-1.jsonl` is the star as it is now.
- Stop a run as you like (Ctrl+C, `kill`, a power cut), and carry it on with `--resume`: `npm run tracks -- --resume
  runs/<run>-tracks`, `npm run sun -- --resume runs/<run>-sun`. It goes on from the last state of every star, at most 200 steps
  back, or more if the star has been failing in steps far shorter than its fall, as no state is kept then. It comes out the same,
  digit for digit, as if it had never stopped; the stars that have ended stay as they are.
- The states of runs before 2026-12-24 do not hold the nuclei of the CNO cycle (`CN`), and the code cannot carry them on. Those of
  2026-12-24 do not hold the heat that the layers owe; from them a star goes on as if they owed none, which it forgets within a
  few of its falls.
- A star that no static model follows goes back to the last calm state it kept, one between thermal pulses with no step failed in
  the 200 before it, which may lie many hundreds of steps back, and its files go back with it (see [numerics.md](numerics.md), An
  envelope that no static model follows): then its history grows shorter for once, and `track-<M>.json` tells when it began to
  throw its envelope off and how much there was.
- `tracks.maxSteps` (default 50 000) and `tracks.maxHours` (default none) end a star that crawls. `maxSteps` counts the steps
  taken, not the tries, so a star that keeps failing at steps of hours may take days within it; `maxHours` counts the clock.
  Carried on with a higher limit (`--resume ... --max-steps 80000` or `--max-hours 5`), such stars go on.
- A worker loads the modules when it starts. `tracks.js` starts all its workers at once, so editing `src/` during a run does not
  reach it, but a run carried on after an edit goes on with the new code.

## Outputs

Every run goes into `runsPath/<start time>[-tracks|-sun]/` (`./runs/` by default, not in the repository): `config.json`, the files
of its stars and `report.html`; file by file in [architecture.md](architecture.md), field by field in the readme's stages.

## Checks

`npm run checks` runs all of them side by side, `npm run checks -- eos sun` the groups named: `solvers`, `eos`, `physics`,
`star`, `mesh` (the floating one), `mixing` (the overshooting of cores by the mass of the star, what a late flash leaves
unmixed, and that no matter is lost or made), `heat` (of a shell squeezed in one step, and its order in the step), `evolution`
(its energy, in long steps and very short ones, and that a run stopped and carried on repeats itself digit for digit), `files`
(a run killed and carried on), `sun`, `reading` (how the reports read a track) and the hard moments of the lives of 1, 1.2, 2,
2.5, 4 and 5 Msun, each from a state saved shortly before it (`data/benches/`). `codes` holds a star of 1 Msun with the physics
that nine other codes were given to the mean of the nine ([references.md](references.md)). A check passes within its bound,
which is what the code reached when the check was written, with some room: a failure means that something has changed, for
better or worse. Run them after any change of the code; when a change improves something for good, move the bound.

## Recipes

### Look into a failure, or go on after a fix

Every track leaves `restart-<M>.json` (the Sun `restart.json`), its state 200–400 steps before the end. To see what happens there:

```js
import { readFileSync } from 'node:fs';
import { createPhysics } from './src/physics.js';
import { evolve } from './src/evolution.js';

const dir = 'runs/<run>-tracks', M = 3, read = file => JSON.parse(readFileSync(`${dir}/${file}`));
const { X, Z, eos, opacity, convection, alpha, overshoot, wind } = read('config.json'); // a -sun run: X, Z and alpha from read('sun.json').physics
const run = evolve(M, createPhysics({ X, Z, eos, opacity, convection, alpha, overshoot }), { cells: 600, until: 'dwarf', ...wind,
    start: read(`restart-${M}.json`), maxSteps: 400, onStep: (h, n) => n % 20 || console.log(n, h.phase, h.age, h.dt, h.L, h.Teff),
    onFail: (error, dt) => console.log(error.message, dt) });
```

Once a fix is found, delete `track-<M>.json` in the folder of the run, copy `restart-<M>.json` over `state-<M>.json`, and
`--resume` the run: the star goes on from there. If the star had gone back to throw its envelope off, its states have `loose: true`
since; to take it on without that, set `loose` to false and `thrown` to null in the state.

### Keep states more often

`evolve(M, physics, { ...options, keepEvery: 20, onKeep: state => states.push(state) })` gives a state every 20 steps; any of
them, through JSON or not, serves as `start`. A state taken a few steps before the trouble saves hours in studying the late
phases: the flash, the tip of the AGB and the supergiants were each worked on so, not from the zero-age main sequence. None is
kept while a star is stuck, and `keepEvery` is also the number of steps without a failure that make a state calm, for a star
that gets stuck to go back to.

### Run a few masses again in a finished run

When a fix touches only some masses, delete their `track-<M>.json`, `state-<M>.json` and `history-<M>.jsonl` in a copy of the run's
folder and `--resume` it: they run again from the zero-age main sequence, and the report is drawn with the rest. Only do this when
the fix leaves the other masses as they were; `npm run compare` shows two runs side by side.
