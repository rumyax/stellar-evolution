# Architecture

Node 22.2+, ES modules, no dependencies. All physics in cgs inside; solar units and years at the edges (histories, reports).

## Modules

```
scripts           polytropes.js   zams.js   tracks.js   sun.js                 checks.js (all below)   compare.js
                        │            │         │  │       │
                        │            │      pool.js ── worker.js ── evolution.js     (runs.js: the files of a run)
                        │            │                                 │
                        │            └──────────── star.js ◄───────────┤
                        │                     (static models)          │
                        │                        │      │              │
                  polytrope.js            solver.js   mesh.js ◄────────┘
                                                        │
                        physics.js ── eos.js ── electrons.js
                            └──────── opacity.js
                        oscillations.js ── physics.js
reports           report.js (zams, page, figure, legend)   tracks-report.js   sun-report.js   ← charts.js, runs.js
```

| File | Role | Exports used elsewhere |
|---|---|---|
| `constants.js` | G, c, σ, a, k, amu, Msun, Rsun, Lsun (IAU), TeffSun, year | |
| `polytrope.js` | Lane–Emden by RK4 | `laneEmden`, `atMassFraction` |
| `polytropes.js` | stage 0 checks (`npm run polytropes`) | `henyey`, `exact` |
| `solver.js` | Newton on block-tridiagonal systems | `newton` |
| `electrons.js` | Fermi–Dirac integrals, the electron table, the exchange energy of the electrons | `fermiDirac`, `electronGas`, `electronTable`, `electrons`, `exchange` |
| `eos.js` | equations of state: ideal, Saha, with their derivatives | `idealGas`, `sahaGas`, `differences`, `invert` |
| `opacity.js` | OPAL + Ferguson tables joined and interpolated | `opacityTables`, `tableOpacity` |
| `physics.js` | the microphysics bundle of a composition | `createPhysics`, `hot`, `plasmaNeutrinos`, `conductiveOpacity`, `mixingLength`, `release*` |
| `mesh.js` | the mesh: Lagrangian, floating above the shells of asymptotic giants | `faceMasses`, `cellMasses`, `remesh`, `refine`, `fallAcross`, `regrid`, `bothEnds`, `gatherer`, `shed` |
| `star.js` | the static star: equations, solve, guesses, description | `solve`, `work`, `zams`, `guess`, `rescale`, `describe`, `toutZAMS` |
| `evolution.js` | the time steps of a life | `evolve`, `zamsStar`, `mix`, `overshooting`, `phaseOf`, `wind` |
| `oscillations.js` | radial oscillations of a model or a saved profile | `radialModes`, `frequency`, `period` |
| `runs.js` | the files of a run: written by a star as it goes, read back to go on or to draw a report | `newRun`, `oldRun`, `keeper`, `readHistory`, `readTracks`, `readSun` |
| `pool.js`, `worker.js` | runs `evolve` for many masses on worker threads | `runAll` |
| `zams.js`, `tracks.js`, `sun.js` | the runs (`npm run zams/tracks/sun`) | |
| `compare.js` | runs side by side (`npm run compare`) | |
| `picture.js` | the pictures of the readme from a run: the HR diagram of its tracks in the colors of the stars, the life of the Sun (`npm run picture`) | |
| `checks.js` | the checks (`npm run checks`), groups of them on worker threads; the hard moments start from `data/benches/` | |
| `charts.js` | SVG charts with hover data | `chart`, `logTicks`, `format`, `power`, `escape` |
| `report.js` | the page shell (CSS tokens, light/dark, hover script), the ZAMS report | `page`, `figure`, `legend`, `physicsText`, `timeText`, `thin`, `mass`, `report`, `zoneText` |
| `tracks-report.js`, `sun-report.js` | the reports of tracks and of the Sun, drawn from the files of a run at any time | `writeReport`, `tracksReport`, `sunReport`, `hurleyMS`, `cummings`, `renedo`, `millerBertolami`, `isochrone`, `ageText`, `lifetime`, `remnant`, `threw`, `coolingStart`, `leaving`, `dwarf` |

## Data

**A model** (plain object, arrays are `Float64Array`):

```
{ M,                 total mass, g
  physics,           from createPhysics
  dm[N],             cell masses, g (cell 0 at the center)
  lnRho[N], lnT[N],  of the cells
  lnR[N+1], L[N+1],  of the faces; face k is the inner face of cell k; lnR[0] = −∞, L[0] = 0, face N is the photosphere
  X[N], C[N], O[N], hydrogen, and carbon and oxygen made by burning helium, by mass; helium is 1 − X − Z − C − O, Z (metals) fixed
                     in physics.settings
  CN[N],             of the metals, the nuclei in the CNO cycle, by mass as ¹⁴N: from physics.cycle.start (their carbon and nitrogen) up to
                     physics.cycle.all, as their oxygen joins; no part of the sum above
  owed[N], gave[N] } in an evolution: the heat a gram owes, erg/g, and the mean rate at which it paid over the last step, erg/g/s (NaN:
                     not known, as matter has flowed through the cell); see The static star
```

Near the surface cells hold ~10⁻¹² of the mass, so `faceMasses` sums masses from both ends (`inside` from the center, `above`
from the surface) and positions are told by s = ln(m_inside / m_above).

**`describe(model)`** returns `{ summary, cell, face }`:
- `summary`: M, R, L (solar), Teff, logg, Tc, rhoc, Pc, betac, Xc, Xs, Yc, Cc, Oc, etac (η at the center), the shares of L from
  `pp` and `cno`, `zones` (convective, each `{ q: [from, to], r: [from, to] }`), `Lhelium`, `Lneutrino` (L☉), `Tmax`, `qTmax`,
  `heliumCore` (m/M where X > 0.01 starts), `carbonCore` (where Y > 0.01 starts), `shell` (m/M where 5% and 95% of the hydrogen
  burns), `burning` (m/M and r/R of 50% and 90% of L), `quarterRadius`, `halfRadius`, `cells`
- `cell[k]`: q, r (r/R), X, Y, C, O, CN, rho, T, P, beta, mu, eta, ne, theta, ionized, gradAd, kappa, pp, ppRelease, cno, alpha,
  carbon, neutrino (erg g⁻¹ s⁻¹), joining (the share of the oxygen of the metals that joins the CNO cycle, s⁻¹)
- `face[k]` (faces 1..N): q, r, L (L/L_surface), gradRad, gradAd, grad, hp (pressure scale height in R)

**A history record** (one per model of a track): age, dt (years), iterations, phase, M (Msun), envelope (Msun above the hydrogen
shell), wind (Msun/yr, by `evolution.wind`, without what a star throws off), L, R, Teff, logg, Tc, rhoc, etac, Tmax, qTmax, Xc,
Yc, Cc, Oc, Xs, nuclear, cno, Lhelium, Lneutrino, heliumCore, carbonCore (m/M), zones (q pairs), burning ([q50, q90]),
burntCore. Phases: main sequence, subgiant, red giant, helium flash, helium burning, asymptotic giant (while the envelope holds
more than 1% of the core), post-AGB (a thinner envelope: the crossing to the hot side, the nucleus of a planetary nebula, a late
helium flash and the loop it makes), white dwarf (compact, log g > 6.5, with hydrogen and helium burning below half of L; a cool
white dwarf still burns hydrogen at the base of its envelope, for 20–30% of L at 10⁻³ L☉ from stars of up to 1.5 Msun).
`evolution.phaseOf` gives the phase of a record.

**A profile** (`profile-*.json`, `end-*.json`): a `describe` output plus `age` (years) and `last` for the final model. It does
not keep the raw model arrays.

**A state** of `evolve`, kept every 200 steps after the mesh has followed the star: `{ steps, failures, age, dt (years), clock
(age, dt and the last dt in seconds, as they run), L0, ignited, halved (how many times in a row the step to come has been
halved), rest (the steps for which the floating cells still stay as they are), stuck (the failures in steps far shorter than the
fall of the star since it last took one that was not), smooth (the steps since the last failure), loose (whether it lets its
envelope go), thrown (when it began to, and how much there was), trend (how each shell changed over the last step, from which
Newton starts the next; with `lnDm`, the masses of the cells, where the mesh floats), model }`, all in plain arrays and numbers,
so that it goes through JSON without losing a digit. If a step has failed since the state kept before, or a thermal pulse is on
(L_He > 0.1 L, as long as the star is on the asymptotic giant branch), it has with it as `calm` the last one of which neither is
true, for a star that gets stuck to go back to; so does the last state of a run, if it ends between two kept ones. None is kept
while a star is stuck. `evolve(..., { start: state })` goes on from its model; with the records up to it as `start.history` it
is the same run, digit for digit. The last state of a run is `state-<M>.json`, the one 200–400 steps before the end
`restart-<M>.json` (`state.json`, `restart.json` for the Sun).

## The static star (`star.js`)

Unknowns of block k: ln ρ and ln T of cell k, ln r and L of face k + 1 (L scaled by the surface L of the start). Equations of block
k:

```
mass       3 ln r(k+1) = ln( r³(k) + 3 dm(k) / 4πρ(k) )
energy     L(k+1) − L(k) = dm(k) (ε(k) + ε_grav(k))
pressure   ln P(k) = ln( P(k+1) + G m(k+1) dm̄ / 4π r⁴(k+1) )             dm̄ the mass between the cell centers
transport  ln T(k) − ln T(k+1) = ∇ (ln P(k) − ln P(k+1))                  ∇ = ∇rad, or MLT where ∇rad > ∇ad
```

The last block closes on the photosphere of a grey atmosphere: τ = 2/3, T = Teff, P the weight of the gas above
(`physics.photosphere`).
ε = ε_pp + ε_CNO + ε_3α + ε_¹²C(α,γ) − ε_ν. In a time step a gram gives off the heat H = −(u − u₀ + ∫P d(1/ρ)), by the first law,
u₀, P₀, ρ₀ of the same shell at the start of the step at its new composition, the work (`work`) along a power law from P₀, ρ₀ to
P, ρ (`heat: 'entropy'` selects −cP T (d ln T − ∇ad d ln P) instead, for tests). It goes into the light with a delay of its
free-fall time τ = √(r³/Gm), as otherwise the surface of a giant in balance runs away in short steps ([numerics.md](numerics.md),
The helium flash): it joins what the gram owes, q (`owed`, erg/g), dq/dt = given off − q/τ, and what it pays is ε_grav = q/τ. At
the end of a step

```
ε_grav = (q₀ + H − v dt g₀) / (τ + (1 − v) dt),    q = τ ε_grav,    g = (1 − v) ε_grav + v g₀,    v = w / (1 + w)
```

g (`gave`, erg/g/s) is the mean rate at which it paid over the step, so nothing is lost: q − q₀ = H − g dt. With w = 0 that is
of first order in the step, with w = dt / (dt + the last dt) of second (BDF2): so from the end of the burning of helium in the
center on, once that is degenerate (η_c > 3), in the cells that keep their matter; where matter has flowed through a cell its g₀
is NaN and w counts as 0.

`solve(model, { previous, dt, float, ...newton options })` changes the model in place; `previous` holds ρ, u and P of the cells
before the step (or ln T and ln P for the entropy), `owed`, `gave` and `w`, and the model takes along its own `owed` and `gave`.
A cell's state (EOS, κ, burning) is computed again only when its ln ρ or ln T changed: of the 12 perturbed residual calls of the
Jacobian, those of ln r and L reuse all cells. Newton's scale: 1 for the logs, `1e4 · max(|L|, 0.1 L_surface)` for L (L
converges to 10⁻⁴); damping caps the largest log correction at `maxStep` (0.5); L is not damped. On a floating mesh a correction
below `noise` (10⁻⁵ in the logs, a thousandth of a cell for the place of a face, a thousandth of L) that no longer falls by half
will do; five corrections above 1 in a row after `patience` rounds (20 in an evolution) end a hopeless solve.

**On a floating mesh** (`float: { from, shares }`) the blocks have six unknowns. The two more: the place of face k + 1, by the
mass between it and the face `from` or the surface, whichever is less (in units of the cell as it starts), and the stretch of the
mesh, one number kept in every block. Their equations, for the cells from `from` up:

```
mesh       G m(k+1) dm(k) / 4π r²(k) r²(k+1) P(k) = shares[k] · stretch(k)      the fall of ln P across the cell
stretch    stretch(k) = stretch(k+1)                                            in the last block: no mass above the photosphere
```

`previous` then has the masses of the old cells (`dm`) and what the wind took since (`lost`), and its cells may be others. The
heat of a floating cell is the sum over the pieces of old cells whose matter it now holds (`mesh.gatherer`), each −(u − u₀ + ∫P
d(1/ρ)) of its own, with what it owes; within an old cell the heat runs as the parabola with the mean of the cell and, on its
faces, the values between its own and its neighbors', so that it has no kinks as a face passes an old one. No floating cell may
lose more than 60% of its mass in an iteration. Below `from` the two unknowns are idle. The derivatives by the places of the
faces are taken by the masses of the cells and worked over (`chain`): where cells hold 10⁻⁷ of the mass their faces are counted
by, differences by the unknowns themselves would keep no digits.

`guess(M)` builds the first star: the n = 3 polytrope of Tout's radius under an atmosphere at Tout's luminosity, on 3000 cells,
then remeshed. `rescale(model, M)` moves a model to another mass by homology. `zams(M, physics, { cells, from, passes })` solves
from either, then remeshes and solves again `passes` times. `evolution.zamsStar` reaches a mass from 1 Msun in steps of up to 25%
in mass, halving a step that fails.

## The mesh (`mesh.js`)

- `remesh(model, cells)`: a new mesh whose cells share equally the variation of ln P, ln T, ln ρ, X and C+O (once they vary),
  r/R, m/M and L/L_surface, each counted over the star as one; an old cell's weight is capped at 4 new cells; the composition is
  remapped by mass. Used to build ZAMS stars and in tests (`mesh: 'global'`)
- `refine(model, cells, { merge, from, upTo, trend })`: the evolution's Lagrangian mesh. The weights are those of `remesh` plus ln
  κ (the opacity peaks of an envelope, the iron bump and hydrogen ionization, need their own cells). A cell whose weight exceeds
  two shares is split in up to four (ln ρ, ln T linear between the centers of the neighbors, by the masses of the cells around, so
  that cells of 10⁻¹² of the mass near the surface interpolate as well as the core; the composition of the parent), neighbors
  weighing less than half a share together merge (ρ from the volume, T and composition by mass); cells below the mass `from` and
  from cell `upTo` up are left alone; the mesh stays under 4 times `cells` (the steps of composition left by thermal pulses each
  hold cells). Every untouched cell keeps its values to the last bit, so ε_grav sees no change of state where there was none. A
  `trend`, if given, comes back on the new mesh
- `regrid(model, cells, from, trend)`: the start of a step on a floating mesh: the cells from cell `from` up split and merged by
  the same weights, but along ln P (ln T linear in ln P between the centers of the old cells, ρ from the equation of state, the
  masses ∝ r⁴P); returns the model, the trend that goes with it and the share of the fall of ln P of each cell (`fallAcross`).
  Only a first guess: the heat of the step is told from the model before it, on its own mesh. Both `refine` and `regrid` take what
  goes with the matter, its composition, `owed` and `gave`, along by mass (`matterOf`)
- `bothEnds(dm, from)`: the masses below and above the faces of the floating part, each summed from its own end; `gatherer(dm,
  from, lost, smooth)`: what the matter now in a cell brings along from the old cells it comes from
- `shed(model, dM, m0)`: takes the mass dM off every cell above the mass m0 in proportion, keeping its state and composition

## A time step (`evolution.evolve`)

```
stop?      maxAge; until 'hydrogen' (Xc < 1e-4); 'helium' (the flash: L_He > 100 L☉ with η_c > 3, or Yc < 1e-4);
           'agb' (no H and He in the center, η_c > 3, envelope < 0.1 core: 'AGB tip'; or Tmax > 600 MK: 'carbon');
           'dwarf' (phase white dwarf and L < dwarfL, 10⁻³ L☉ by default: 'white dwarf'; or 'carbon')
float      with no H and He in a degenerate center (η_c > 3) the mesh floats from the lowest cell above which all matter is that of
           the middle of the envelope, to 10⁻³ in X, C, O, CN, to 0.05 below 10⁷ K, to 0.3 below 3·10⁶ K and whatever it is there
           in the last 10⁻³ Msun; and from there on down to 10⁷ K if that is less than a thousandth of what floats already
           (`floatingFrom`); if at least 30 cells do
wind       Ṁ (`evolution.wind`: Reimers; Blöcker on the AGB with a degenerate core while its pulsation period, by Ostlie & Cox,
           exceeds 100 days, fading to 50; past the AGB above 8000–12 000 K the wind of a planetary nebula nucleus, Miller
           Bertolami's after Pauldrach), shed from above the envelope base (X ≥ 0.9 Xs), ≤ half of it; from the outer half of floating
           cells. A `loose` star whose envelope can leave by its own energy (`unbound`) throws it off instead: evenly within three
           falls, the last tenth at a rate that falls with what is left, that rate fading like Blöcker's; at most 5% of it a step
burn       start-of-step rates: X exactly (dX/dt = −aX² − bX), b growing as the oxygen of the metals joins CN by the hydrogen it meets
           over the step (∫X dt); then Y, C, O by backward Euler; convective zones mixed (with the overshoot of a core,
           `overshooting`: by the mass of the star as long as it burns hydrogen, whole when it burns helium; and the surface skin
           with the envelope); a zone whose base is hotter than 10⁸ K is mixed in two parts, below and above the edge of the
           hydrogen-free core (X < 10⁻¹⁰), and so are all zones above it, so a late helium flash takes in no hydrogen; while its
           zone comes within a pressure scale height of the hydrogen of a star that has left the branch, nothing above that edge
           mixes (`flashBelow`)
start      the floating cells split and merged (regrid); then each shell extrapolated as it changed over the last step (if the
           Lagrangian mesh did not change, or where the mesh floats), with the masses of the floating cells
solve      the structure, ε_grav from the start state at the new composition
Heun       burn again from the start at the mean of the rates of both ends, mix, solve again (second order in dt); floating cells
           burn at the rates of the start, and take the composition of the matter now in them, mixed by the convective zones of the
           end of the step, before the second solve and after it
fail?      on a Newton failure, back to the start, dt / 2; 'failed' below 10⁻⁶ yr, on a small star below 10⁻³ √(R³/GM). The next try
           is not extrapolated. Where the mesh floats, first the same dt once more with the floating cells neither split nor merged,
           which then stay so for ten steps (`rest`); then dt / 2, and only a second halving in a row drops the extrapolation. A
           giant that would fail so, or fails more than ten times with dt below 10⁻³ √(R³/GM), or 150 times since it was calm,
           goes back to the last calm state it kept, the history with it, and is `loose` from there on; the next time it 'failed'
dt next    the largest of the changes against their allowances, ×(0.3…1.25), ×0.8 if Newton took more than 15 iterations:
           Xc 0.01, Yc 0.01, helium core min(coreStep, shellStep × shell width, half of that between thermal pulses), or coreStep
           alone once helium is out in a degenerate center and the shell makes less than 1% of L or the core shrinks, C/O core
           coreStep (both in units of the mass),
           envelope 5% (when there is a wind), Tc 1%, ρc 3%, Tmax 1%, L_He + 10⁻³ L 10% (inside); L 2%, R 2%, Teff 1% (the
           surface; all in ln). Where the mesh floats, the surface cannot hold dt below 0.03 √(R³/GM), nor below the whole of it
           once the star has left the branch and hydrogen makes less than 1% of its light
record     history line; profiles at the requested ages (onProfile); onStep(record, steps, model, { model, age, dt, L0, ignited })
mesh       refine, holding the helium core (from = helium core mass) while 'helium flash', or L_He > L, or L_He > 0.01 L
           changing by more than 2% a step, and the floating cells; a refined mesh with any value not finite is dropped (the old one goes on)
keep       every 200 steps (`keepEvery`) the state, the last two in memory; onKeep(state, history), which the worker writes to disk
```

Options of `evolve` for tests: `mesh` ('local', 'global', 'split'), `floating` (false: Lagrangian to the end), `remeshEvery`,
`heun`, `heat`, `newton` (passed to `solver.newton`, e.g. `{ maxStep }`), `maxIterations` (15: the Newton iterations above which
the next dt shrinks by 0.8), `start` (a state, or a model alone as `{ model, age, dt, L0, ignited }`), `onIteration`, `onFail`;
`dwarfL` sets where 'dwarf' stops; `maxHours` ends a star after that much time on the clock. The result: `{ M, history, profiles,
reason, steps, failures, thrown, settings, restart, state }`.

## The microphysics (`physics.js` and below)

`createPhysics({ X, Z, eos, opacity, convection, alpha, neutrinos, nitrogen, overshoot, mltpp })` returns `{ settings, cycle,
state, pressure, thermo, opacity, burning, density, temperature, gradient, photosphere }`, each taking the local composition
last (X, C, O; the burning CN as well):

- `state(ρ, T, X, C, O)`: P, u, β, μ, ionized, ne, η, θ, and the derivatives χρ, χT, cV by formulas, Γ1, ∇ad, cP, δ from them;
  `differences` takes the same three by central differences of P and u, for the checks
- `sahaGas`: Saha balance of H and He in logs with logistic shares, occupation probabilities, electrons from the table (bicubic
  over log ne 8–34, log T 3–10), C, O and metals fully ionized, the Chabrier–Potekhin Coulomb correction, the exchange energy of
  the free electrons by formulas (`exchange`), radiation; `invert` (Illinois regula falsi) finds ρ or T at a given P
- `opacity(ρ, T, X, C, O, state)`: tables at Z + C + O (up to 0.1), κ bicubic in log T and log R, linear in X and in Z;
  conduction (Yakovlev & Urpin) added in parallel when the state is given
- `burning(ρ, T, X, C, O, CN, state)`: pp (branches by ³He equilibrium, `ppRelease` the energy per gram of hydrogen), CNO at the
  pace of ¹⁴N(p,γ) on CN (`nitrogen` its S(0), 1.68 keV b; `tunnelling` makes a rate of an S-factor), `joining` by ¹⁶O(p,γ), 3α,
  ¹²C(α,γ) (the fit of deBoer et al. 2017), screening min(weak, ion sphere), plasma neutrinos (Itoh et al.)
- `photosphere(M, R, L, X)`: T, ρ and P at τ = 2/3 of a grey atmosphere, dP/dτ = g/κ integrated from τ = 10⁻³ in 24 implicit
  steps of ln τ, 0.4 ms a call; on hot stars (`hot`, below) the light holds up no more than 95% of the weight, softly from 90%
  on (`holds`): beyond that, on nuclei of some 0.6 Msun and more, a real star blows a wind
- `gradient(∇rad, ∇ad, state)`: mixing length theory (Böhm-Vitense in Kippenhahn's form), α H_P; with `mltpp` (the default)
  a convective ∇ is held softly below ∇_E = 1/4(1 − β), where radiation alone would carry the Eddington luminosity and the gas
  pressure would rise outward: ∇ = ∇ad + x / (1 + (x/w)⁴)^¼, x = ∇ − ∇ad, w = ∇_E − ∇ad (at least 10⁻³). In the spirit of
  MESA's MLT++ (Paxton et al. 2013): convection carries what radiation cannot in the envelopes of luminous giants. On hot stars
  (`hot`, from 0 at 80 000 K to 1 at 100 000) `holds` bounds ∇rad here as well, so that no skin swells under their atmospheres

## Runs

Every star writes its own files from its worker thread as it goes (`runs.js`), the name being `-<M>` for a track and empty for
the Sun: `history<name>.jsonl` (a record a line) and `state<name>.json` every 200 steps, `profile<name>-<age in Gyr>.json` at
the ages asked for, and at its end `end<name>.json` (`profile-end.json` for the Sun), `restart<name>.json` and
`track<name>.json` (`{ M, reason, error, steps, failures, thrown, seconds }`). A star that went back to an earlier state has its
history written anew. So the main thread holds no histories until it draws the report, a run can be stopped at any time, and
`--resume` finds everything it needs; `run.pid`, there while the run goes, keeps a second process off it. `sun.js` adds
`sun.json`, the calibration (`{ Y0, alpha, physics, iterations, seconds }`), and `writeReport` of either report `report.html`
(and `isochrones.json` for tracks). `readTracks` and `readSun` put a run together from these files, a star still under way up to
its last state; they also read the runs of earlier versions, which kept all histories in one `tracks.json` or in `sun.json`.

## Reports

`chart({ width, height, x, y, series, bands, labels, hover, label, left })` draws one SVG: axes `{ min, max, log, reverse,
ticks, format, label }`; a series `{ name, slot, points, dots, dotsOnly }` with slot 1–5 (categorical), `o1`–`o5` (ordinal) or
`ref` (gray); bands `{ x0, x1, y0, y1, kind }`; hover `{ columns }` (crosshair) or `{ points }` (nearest), each with rows
`[slot, value, name]`. `page(title, body)` wraps the page with its CSS tokens (light and dark) and the hover script; `figure`
and `legend` make the cards. Palettes follow validated categorical and ordinal ramps.

## Conventions

- comments say what and why in full sentences, in the style of the readme; units in names or comments (`Msun`, `L☉`, cgs)
- q = m/M; masses of cores in m/M in `describe` and in the history, in Msun (× `M`) in the reports
- a new end of a track: a stop line at the top of the `evolve` loop, its name in `ends` of `tracks-report.js` and in the readme
- a new history field: `record` in `evolution.js`, then the reports and the readme's outputs
- new physics goes into `physics.js`, behind a setting of `createPhysics` where the old choice is worth comparing with (as
  `nitrogen`)
