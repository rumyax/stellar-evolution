# :star: Stellar Evolution

The life of a star, from the main sequence to a white dwarf or to the ignition of carbon, as a sequence of 1D models in balance. A
star like the Sun swells into a red giant, ignites helium in a flash, pulses on the asymptotic giant branch, loses its envelope,
lights it up as the nucleus of a planetary nebula and cools for billions of years; a model fitted to the Sun of today tells its
past and its future. It is written from scratch in JavaScript, after the method that the codes of the field use (Henyey's, as in
MESA), with published opacities, and every stage is held against observations and other models.

![The HR diagram of 13 stars of 0.8–15 solar masses, each line in the color of the star: from the main sequence to the red giants, and most of them on across the top to the nuclei of planetary nebulae and down to the white dwarfs](docs/images/hr.png)

*The lives of 13 stars of 0.8–15 M☉, each drawn in the color it would show to the eye. The dots are their beginnings on the main
sequence, the circle is the Sun of today, the gray lines join stars of one size. Stars of 0.9–5 M☉ are followed all the way to
white dwarfs, four of them through a last flash of helium after they had left the asymptotic giant branch, which keeps one a
giant for centuries and makes the others giants once more (the white tangle is two of these, whose thin envelopes swing); 7, 10
and 15 M☉ end where carbon would ignite, and 0.8 M☉ is still on the main sequence after 20 billion years.*

![The radius of the Sun by the time left until it leaves the giant branch and by the time since, in its color, among the orbits of the planets](docs/images/life.png)

*The size and the color of the Sun through its life. On the left the time left until it leaves the giant branch runs down, on the
right the time since runs up, both on log scales. The orbits of the planets are drawn where they are now; they widen as the Sun
loses mass.*

**Status:** work in progress; results are not peer-reviewed. Stages 0–5 below are done. The Sun and stars of 0.9–5 Msun are
followed from the main sequence to white dwarfs of 10⁻³ L☉ (2 and 2.5 Msun, which lose the hydrogen of their surfaces on the
way, to 2·10⁻³), heavier ones to where carbon would ignite. The computation of 5 Msun gets stuck after one of its last thermal
pulses, by a fault of the mesh, and the star throws the last 1.8 Msun of its envelope off by a rule of the model. Every known
limit, what it costs the model and what lifting it would take, and where the model disagrees with others and why:
[docs/limits.md](docs/limits.md).

**Running it:** Node 22.2 or newer and nothing to install (no dependencies). `npm run checks` tests the model in under four
minutes; each stage below ends with its settings and outputs, and [docs/running.md](docs/running.md) says how long the runs take
on a laptop, how to stop them and carry them on. The engineering notes — the work report, the code, the numerical problems met
and how they were solved, what is next — are in [docs](docs/readme.md).

## :sunny: Stage 1: stars in equilibrium

***Model:*** a spherical star on a Lagrangian mesh of mass shells, from the center to the photosphere. A star lives on three
clocks: it restores its hydrostatic balance in about half an hour (the Sun), radiates away its heat in some 30 million years and
burns its hydrogen in some 10 billion. So at any moment it is a static model, and its life will be a sequence of them. A static
star obeys four equations:

```
dr/dm = 1 / 4πr²ρ                  mass
dP/dm = −Gm / 4πr⁴                 hydrostatic equilibrium
dL/dm = ε                          thermal equilibrium: the burning makes all of the luminosity
dT/dm = −GmT / 4πr⁴P · ∇           transport: ∇ = ∇rad = 3κLP / 16πacGmT⁴ (radiative diffusion), or that of convection where ∇rad > ∇ad
```

They are solved by the Henyey method, as in MESA: Newton–Raphson over all shells at once. The unknowns of a shell are ln ρ and ln T
of the cell and ln r and L of its outer face; an equation couples only neighboring shells, so the Jacobian is block-tridiagonal
and solved in O(N). The Jacobian comes from finite differences: an unknown perturbed in every third shell at once yields three
blocks per call of the equations, 12 calls in all. The outer boundary is the photosphere of a grey atmosphere (Eddington): τ = 2/3,
T = Teff, and for P the weight of the gas above it, dP/dτ = g/κ integrated from the top. The mesh follows the solution: its cells
share out equally the variation of ln P, ln T, ln ρ, r, m and L, so the outer 10⁻¹² of the mass, where the pressure falls by ten
orders, gets as many cells as the core.

The first star starts from a polytrope n = 3 under an atmosphere and converges in 10–20 iterations; every next mass starts from
its neighbor by homology. 800 cells hold the luminosity and the radius to 10⁻⁴.

***Microphysics:***
- equation of state: hydrogen and helium ionized by the Saha equation (ionization stores energy and drops ∇ad to 0.1 in the
  ionization zones, which drives the convective envelopes of cool stars), pressure ionization by occupation probabilities
  (Hummer & Mihalas 1988: a bound state needs room of its own size, so the center of the Sun is fully ionized), the Coulomb
  energy of the ions, electrons at any degeneracy (both from stage 3) and the exchange energy of these (those of like spin keep
  apart, which takes 0.3% off the pressure in the center of the Sun), radiation pressure; the thermodynamic derivatives (∇ad,
  cP, δ) by formulas
- opacity: the OPAL tables (Iglesias & Rogers 1996) above log T = 4.1 and those of Ferguson et al. (2005, with molecules and
  grains) below 3.9, blended between, for the metals of Grevesse & Noels (1993); bicubic in log T and log R = log ρ − 3 log T₆,
  κ itself linear in X and Z
- hydrogen burning, with screening: the pp chain (Kippenhahn, Weigert & Weiss 2012; by its branches since stage 3) and the CNO
  cycle at the pace of its slowest reaction, ¹⁴N(p,γ)¹⁵O (Solar fusion III, Acharya et al. 2025). The cycle runs on the carbon and
  nitrogen of the metals, and their oxygen joins it only as fast as ¹⁶O(p,γ)¹⁷F lets it in: by the age of the Sun 6% of the
  oxygen in its center
- convection: the Schwarzschild criterion, the gradient by the mixing length theory (Böhm-Vitense 1958, in the form of
  Kippenhahn et al.), ℓ = α H_P: adiabatic deep inside, superadiabatic in the thin layers under the photosphere

The first version had formulas instead (fully ionized gas, Kramers' opacities, adiabatic convection); `config.json` still takes
them, to see what each piece does.

***How good:*** checked against the zero-age main sequence of Tout et al. (1996), fits to models of Pols et al. (1998).
- 2–30 Msun: L 3–6% above, R 2% below at 2 Msun, 4% at 5 and 11% at 30. That is the rate of ¹⁴N(p,γ), measured since at half of
  what their stars had: with the old one (`nitrogen: 3.2`) R is 0.2% above theirs at 5 Msun, 3% below at 15 and 7% at 30.
  Convective cores of 20% of the mass at 3 Msun, 32% at 10 and 55% at 30, and thin convective layers under the surface: the
  ionization zones of H and He, and from 8 Msun up the opacity bump of iron at 200 000 K
- 0.6–1.6 Msun: L 5–9% above, R within −1…+2%. The Sun: L = 0.74 (0.70 by Tout, 0.71–0.74 by the Geneva and Padova tracks), R =
  0.90 (0.89), Teff = 5630 K, Tc = 13.5 MK, ρc = 83 g/cm³, convective envelope from 0.73 R (2.5% of the mass). The convective
  core appears at 1.11 Msun. Until stage 3 brought degenerate electrons and the branches of the pp chain, 0.6–1.6 Msun were
  8–19% too bright, the Sun L = 0.79
- 0.3–0.5 Msun: L is 0.3–0.8 of Tout's, R 9–20% larger. The envelopes of red dwarfs are denser than the opacity tables reach
  (log R up to 2.8 against their edge at 1), and they need molecular hydrogen in the equation of state and model atmospheres
  instead of a grey photosphere
- the first version, all formulas, was within 15% only above 3 Msun; it put the Sun at L = 0.42 and R = 1.10 with almost no
  convective envelope, and 0.3 Msun 13 times too faint

***Stage 0, the checks of the solvers:*** `npm run polytropes`
- the Lane–Emden integrator (RK4) against the exact polytropes n = 0, 1, 5 (errors ~10⁻¹³) and the tabulated n = 1.5, 3 (~10⁻⁹)
- the Henyey solver, with the same mesh and the same Newton iterations as the stars, finds the polytropes n = 1 and 1.5 of a given
  K from a uniform sphere: the central density converges as N^−1.9 (10⁻⁵ at 800 cells)

***`config.json`*** (cgs and solar units):
- `X`, `Z` — mass fractions of hydrogen and of metals (default: 0.70, 0.02)
- `eos` — `saha` or `ideal` (fully ionized gas plus radiation; default: `saha`)
- `opacity` — `tables` or `kramers` (formulas; default: `tables`)
- `convection` — `mlt` or `adiabatic` (default: `mlt`)
- `alpha` — the mixing length in pressure scale heights (default: 1.66, that of the calibrated Sun)
- `nitrogen` — optional, S(0) of ¹⁴N(p,γ)¹⁵O in keV b, which sets the pace of the CNO cycle (default: 1.68; 3.2 in works before
  2004)
- `masses` — `from`, `to` and `count` of the masses, evenly in log M (default: 0.3, 30, 41)
- `profiles` — masses whose profiles are saved and drawn, added to the grid (default: none)
- `cells` — number of cells of a star (default: 800)
- `runsPath` — optional, directory where every run goes (default: ./runs/)

***A run*** goes into `runsPath/<its start>/`:
- `config.json` — its settings
- `zams.json` — a star a line: `M`, `R`, `L` (solar units), `Teff` (K), `logg`, the central `Tc`, `rhoc`, `Pc`, `betac`, the shares
  of the luminosity from `pp` and `cno`, the convective `zones` (`q`: from–to in m/M, `r`: in r/R), `burning` (m/M and r/R
  inside which 50% and 90% of L are made), `quarterRadius` and `halfRadius` (m/M at r = R/4 and R/2), `cells`, `iterations`,
  `milliseconds`, and the fits of Tout et al. `tout: { R, L }`
- `profile-<M>.json` — the star in full: `summary` as above, `cell` (by cell: `q`, `r`, `rho`, `T`, `P`, `beta`, `mu`, the
  ionized share of hydrogen `ionized`, `gradAd`, `kappa`, `pp`, `cno`) and `face` (by face: `q`, `r`, `L` / L, `gradRad`,
  `gradAd` and the gradient of the gas `grad`)
- `report.html` — the charts: the HR diagram and the mass–luminosity relation against Tout et al., the convective zones across the
  masses, the profiles and the temperature gradients of the `profiles` stars, the table of all; open it in a browser

***Data:*** `data/opacity/GN93hz` (OPAL, Iglesias & Rogers 1996) and `data/opacity/ferguson-gn93/` (Ferguson et al. 2005), both as
MESA keeps them in `kap/preprocessor/kap_input_data.tar.xz` of github.com/MESAHub/mesa.

***How to use:***
```bash
# Checks of the solvers on polytropes
npm run polytropes

# The zero-age main sequence with config.json, or another file
npm run zams
npm run zams -- other.json
```

Needs Node 22.2+, no dependencies. 43 stars take 12 seconds.

## :hourglass: Stage 2: the main sequence

***Model:*** a star lives as a sequence of static models, each a time step after the one before. A step
1. burns hydrogen in every cell at the rates of the model at the start of the step, dX/dt = −ε_pp/Q_pp − ε_CNO/Q_CNO (Q of 26.20
   MeV per helium nucleus in pp I and 25.02 in the CNO cycle, what the neutrinos leave), integrated exactly as ε_pp ∝ X² and ε_CNO
   ∝ X; meanwhile the oxygen of the metals joins the CNO cycle at the rate of its own first reaction;
2. mixes every convective zone to a uniform X, as convection takes days and a step thousands of years and more;
3. solves the structure with the new composition, and now the shells give off heat as they contract and take it up as they
   expand: ε_grav = −T ds/dt joins the burning in dL/dm (by the first law since stage 3).

The step grows by at most 1.25 times and shrinks to keep the central X within 0.01 a step, L and R within 2%, Teff and Tc within 1%
and ρc within 3%; a step whose Newton iterations fail is taken again at half its length. The mesh follows the star, now also the
profile of X, which it keeps by mass (by splitting and merging cells since stage 3). A track starts from the zero-age main
sequence of its mass, reached from 1 Msun by steps of up to 25% in mass, and ends when the center runs out of hydrogen
(X < 10⁻⁴), or with `tracks.until: "helium"` much later (stage 3).
A cell is computed again only when its ρ or T change, which makes the Newton iterations 2.6 times faster; the tracks run on
worker threads.

***Tracks:*** `npm run tracks` evolves the masses of `tracks.masses` side by side. The report draws them in the HR diagram (the
hook of the massive stars at the end of the main sequence, where the whole star contracts as the convective core runs low on
hydrogen), isochrones from them, the lifetimes and Kippenhahn diagrams. At this stage the lifetimes came out short against the
fits of Hurley et al. (2000) to the models of Pols et al. (1998): 0.95–0.98 of theirs at 20–30 Msun, 0.83–0.91 at 2–15 Msun, as
their convective cores overshoot and so burn more hydrogen, and 0.74–0.80 below 1.5 Msun, which shone 10–20% too bright; stage 3
brings both closer.

***The Sun:*** `npm run sun` finds the initial helium Y₀ and the mixing length α of a 1 Msun star that has L☉ and R☉ at 4.57 Gyr,
by Newton's method over three stars at a time (2 iterations), with Z/X = 0.0245 of the surface of the Sun; then it
follows the Sun on to its white dwarf (stages 3–5). It gives Y₀ = 0.265, α = 1.66, and at 4.57 Gyr:

| | this model | the Sun |
|---|---|---|
| Teff | 5772 K | 5772 K |
| base of the convective zone | 0.731 R☉ | 0.713 ± 0.001 R☉ (helioseismology) |
| helium at the surface | 0.265 | 0.2485 ± 0.0035 (helioseismology) |
| initial helium | 0.265 | ≈ 0.27 (standard solar models) |
| center: T, ρ, X | 15.4 MK, 149 g/cm³, 0.37 | ≈ 15.7 MK, 150 g/cm³, 0.34 |
| light of the CNO cycle | 0.5% | of the order of 1% (its neutrinos, Borexino 2020) |
| luminosity at the zero-age main sequence | 0.73 of today | ≈ 0.70 |
| main sequence | 9.6 Gyr | ≈ 10 Gyr |

Standard solar models let helium and metals sink below the convective zone, which lowers the surface helium by some 0.03, heats
the center and deepens the convective zone to 0.713. The model of Bahcall et al. (2001) without that settling is all but this one:
Y₀ = 0.266, 15.4 MK, 149 g/cm³ and X = 0.365 in the center, but a convective zone from 0.726. With the pp chain by one
formula, at stage 2, Y₀ came out at 0.254: the calibration absorbed the excess luminosity of the formula, as a dimmer star needs
less helium to shine as the Sun does.

***`config.json`*** for stage 2, beside the physics above:
- `tracks.masses` — the masses of the tracks, Msun
- `tracks.cells` — cells of a star (default: 600)
- `tracks.maxAge` — the longest track, years (default: 2e10)
- `tracks.threads` — optional, number of threads (default: CPU cores)
- `tracks.isochrones` — ages of the isochrones, years
- `tracks.kippenhahn` — masses whose Kippenhahn diagrams are drawn
- `tracks.maxSteps`, `tracks.maxHours` — optional, where to end a star that takes too long (default: 50 000 steps, no limit of
  time)
- `tracks.profiles` — optional, ages at which the models of the tracks are saved in full, years
- `sun.age` — the age of the Sun, years (default: 4.57e9); `sun.ZX` — its Z/X (default: 0.0245); `sun.Y0`, `sun.alpha` — where the
  search starts (default: 0.265, 1.66); `sun.cells` (default: 600); `sun.profiles` — ages of the saved models of the Sun

***A run of tracks*** goes into `runsPath/<its start>-tracks/`:
- `history-<M>.jsonl` — the history of each star, a model a line, written as the star evolves: `age`, `dt` (years), `L`, `R`,
  `Teff`, `logg`, `Tc`, `rhoc`, central and surface `Xc`, `Xs`, the share of L from burning `nuclear` and from the CNO cycle
  `cno`, the convective `zones` (m/M), m/M of 50% and 90% of L `burning`, the hydrogen-depleted core `burntCore`
- `track-<M>.json` — once it has ended: why (`reason`), its `steps`, `failures` and `seconds`, and `thrown`, when it began to
  throw its envelope off and how much there was (stage 5), if it did
- `state-<M>.json` — where it is now, every 200 steps: a run stopped at any time is carried on from there, digit for digit, with
  `npm run tracks -- --resume runs/<its start>-tracks`
- `isochrones.json` — by age the stars on it (`M`, `L`, `Teff`, `Xc`, `phase`); `report.html`, which `node src/tracks-report.js
  runs/<its start>-tracks` draws at any time, also while the run goes

***A run of the Sun*** goes into `runsPath/<its start>-sun/`: `sun.json` (`Y0`, `alpha`, `physics` and the `iterations`),
`history.jsonl`, `track.json` and `state.json` as those of a track, `profile-<age in Gyr>.json` (models in full, as the profiles of
stage 1, with `X` by cell), `report.html`. `npm run compare -- runs/<a> runs/<b>` puts two runs side by side.

```bash
# Tracks to white dwarfs or to the ignition of carbon, isochrones, lifetimes, Kippenhahn diagrams
npm run tracks

# The solar model, and the Sun to its white dwarf
npm run sun
```

## :red_circle: Stage 3: red giants and the helium flash

***Model:*** once the center runs out of hydrogen, hydrogen burns on in a shell around a helium core. The core grows by the ash
of the shell and contracts, while the envelope swells and cools: the star becomes a subgiant, then a red giant, a hundred times
larger and thousands of times brighter. Below about 2 Msun the core gets so dense (10⁵–10⁶ g/cm³) that its electrons are
degenerate: they fill every state up to the Fermi energy, and their pressure no longer depends on the temperature. Neutrinos
born in the plasma carry heat out of the center, so the hottest point moves out, and there helium ignites, at some 100 MK.
Degenerate gas does not expand as it heats, so the burning runs away: the helium flash. Here the tracks of this stage end;
stage 4 follows the flash. A heavier star ignites helium in its center calmly and burns it in a convective core into
carbon and oxygen.

***Physics:***
- electrons at any degeneracy, with relativity: the Fermi–Dirac integrals by Gauss–Legendre quadrature, tabulated over
  log n_e = 8…34 and log T = 3…10 at the first run (3 s, kept in `data/electrons.bin`) and interpolated bicubically; within
  0.15% of the exact limits
- the Coulomb energy of the ions by the fit of Chabrier & Potekhin (1998) to the one-component plasma: Debye–Hückel where the
  plasma is dilute, the energy of a lattice where the ions are strongly coupled
- electron conduction (Yakovlev & Urpin 1980), a path for heat beside radiation: in a degenerate core the electrons carry it, as
  in a metal, and keep the core almost isothermal
- plasma neutrinos (Itoh et al. 1996): photons dressed by the plasma decay into neutrino pairs, which leave the star
- helium burning: the triple alpha (Kippenhahn et al. 2012) and ¹²C(α,γ)¹⁶O (deBoer et al. 2017, known to some 20%); every reaction
  screened weakly or by the ion sphere, whichever is less; hydrogen, helium, carbon and oxygen by cell
- the pp chain by its branches: ³He at its equilibrium abundance ends with another ³He (pp I) or with ⁴He in ⁷Be, which takes an
  electron (pp II) or a proton (pp III), by the rates of Caughlan & Fowler (1988). In the Sun today 13% of the chains go through
  ⁷Be and 0.015% through ⁸B (standard solar models: 15% and 0.02%), in its center 51%. The branches and the degenerate electrons
  brought the Sun at the zero-age main sequence from L = 0.79 to 0.73 (0.74 now, with their exchange energy) (Tout et al.: 0.70)
- overshooting: a convective core mixes beyond its edge by `overshoot` pressure scale heights (each counted no longer than the
  radius of the core) as long as it burns helium. While it burns hydrogen it does so from 2 Msun on, by less below and not at
  all up to 1.2 Msun, as eclipsing binaries tell (Claret & Torres 2016, 2019). With 0.2 the main-sequence lifetimes of 2–15 Msun
  come out 0–5% shorter than those of Hurley et al. (2000), against 14–23% without any at 1.2–15 Msun. At 1.2 and 1.5 Msun,
  which overshoot not at all and by less, they are 0.78 and 0.83 of theirs, as Hurley's stars overshoot at every mass. Below 1.1
  Msun they are 0.84–0.88, but only because those end the main sequence of such stars later, at 0.95 of the time to the base of
  the giant branch: that base itself is reached at 0.96–1.01 of their time. What eclipsing binaries say of the overshooting:
  [docs/limits.md](docs/limits.md)

***Numerics:*** what the giants took:
- the heat of a shell by the first law, ε_grav = −(Δu + ∫P d(1/ρ)) / Δt, with u and P from the equation of state at both ends of
  the step and the work along a path between them: it holds however far a shell moves in a step, as when gas of the envelope sinks
  into the degenerate core
- helium burns implicitly (backward Euler), as its rate ∝ Y³ runs away. Then Heun's method: once the structure is solved, the
  step burns again from its start at the mean of the rates of both ends and solves once more, second order in dt, so that a
  burning shell moving out through the mesh burns what it passes
- the mesh changes locally, as in MESA: a cell splits where the star changes much across it, neighbors merge where it changes
  little, and all the others keep their values. Refitting the whole mesh smeared the temperature of the core, which then seemed
  to gain heat: at L ≈ 2200 L☉ the center came out at 48 or 64 MK, by the steps and by how often the mesh was refitted
- on the red giant branch the core grows by at most a quarter of the burning shell a step (the layer that makes 5–95% of L,
  4×10⁻⁴ Msun at 300 L☉, 2×10⁻⁴ at the tip); a longer step lets the shell jump over itself
- Newton starts from the last step extrapolated, each shell going on changing as it did; L is not damped and is measured against
  at least a tenth of the surface luminosity, as a degenerate core makes almost none
- the zero-age main sequence of a mass is reached from 1 Msun by steps of up to 25% in mass, halved where they fail

***How good:***
- the steps and the mesh: continued from a red giant at 300 L☉, the local mesh and one refitted every 10 steps agree at
  900 L☉ within 0.03% in the core mass and 0.3% in Tc; steps twice as long take half the time but leave the hottest point 1.5%
  cooler, so the steps here are good to about a percent in temperature. Most sensitive is the core mass at the flash: a core
  1% hotter ignites helium some 0.003 Msun earlier
- 0.9–1.5 Msun (X = 0.70, Z = 0.02) reach the helium flash with a core of 0.471–0.473 Msun, at 2640–2680 L☉, 173–217 R☉ and Teff
  = 2820–3150 K. Helium ignites 0.18–0.19 Msun out from the center, at 98–99 MK, while neutrinos keep the center at 77 MK; there
  ρ = 9×10⁵ g/cm³ and η = 20, the Fermi energy of the electrons 20 kT. Four other codes give 1 Msun a core of 0.462–0.472 Msun
  (Silva Aguirre et al. 2020), and the rate of ¹⁴N(p,γ) as measured since adds 0.002–0.003 (Serenelli et al. 2017): 0.473 here
- the Sun leaves the main sequence at 9.6 Gyr and flashes at 12.4 Gyr with a core of 0.476 Msun: 2670 L☉, 202 R☉ = 0.94 AU,
  2920 K (Sackmann et al. 1993, with mass loss: 2350 L☉, 166 R☉, 3110 K)
- 2 Msun grows a core that is barely degenerate (η = 5.4 at the center), and helium ignites in its center at a core of only
  0.32 Msun and 93 L☉, about the smallest core in which helium can ignite
- 2.5–7 Msun ignite helium calmly and burn it in a convective core for 14–31% of their main-sequence time, as red giants of
  3700–4900 K (7 Msun on a blue loop out to 7700 K), into cores of carbon and oxygen of 0.2–0.75 Msun, 21–36% carbon:
  ¹²C(α,γ)¹⁶O turns most of it into oxygen
- 10 and 15 Msun stopped at this stage on their way to red supergiants, at 5400–6500 K: 15 Msun just after helium ignites, 10
  Msun halfway through burning it. In the hydrogen ionization zone of their envelopes convection is too inefficient to carry the
  luminosity, the density rises outward, and Newton's iterations cycle between a few points; shorter steps, a line search
  and a lower floor on the step did not get them through

***What is missing:*** mass loss (by the tip of the red giant branch the Sun of stage 4 has lost 0.06 Msun in its wind, that of
Sackmann et al. 1993 0.28 Msun) and the flash itself and the horizontal branch after it, both in stage 4; the blue loops of 5–10
Msun during helium burning, of which the model of that stage made none (now 7 and 10 Msun have them); neutrinos other than those
of the plasma (of pairs, photons and bremsstrahlung, which count in the late cores of massive stars); conduction by a formula
rather than the tables of Cassisi et al. (2007).

***`config.json`*** for stage 3:
- `overshoot` — how far convective cores mix beyond their edge at the most, in pressure scale heights (default: 0; 0.2 in
  `config.json`)
- `tracks.until` — `helium`: until helium ignites in a degenerate core or the center runs out of helium (default), or `hydrogen`:
  the main sequence only

***Outputs:*** the `history` of a track adds the `phase` (main sequence, subgiant, red giant, helium burning, after helium), the
central `Yc`, `Cc`, `Oc` and electron degeneracy `etac` (η, the chemical potential in kT: degenerate above some 3), the hottest
point `Tmax` and its mass coordinate `qTmax` (m/M), the luminosities of helium burning `Lhelium` and of the neutrinos
`Lneutrino` (L☉), the `heliumCore` (where X < 0.01) and the `carbonCore` (where Y < 0.01) in m/M. A run of tracks also keeps the
last model of every track in full, `end-<M>.json`; that of the Sun is `profile-end.json`.

Tracks to the flash take long, as each low-mass star takes some 3600 steps and solves its structure twice in each (the times are in
[docs/running.md](docs/running.md)). With `tracks.until: "hydrogen"` the main sequence alone takes minutes.

## :boom: Stage 4: after the helium flash

***Model:*** the flash itself is followed: as helium burning runs away in the degenerate core, the steps shrink to hours, until
its heat lifts the degeneracy, the core expands and the burning dies down. Further flashes follow, each nearer the center, until
the burning reaches it some two million years later; then helium burns calmly in a convective core, and the star sits in the red
clump (the horizontal branch of metal-poor stars). Once the core runs out of helium, helium burns in a shell beneath the
hydrogen one, the star climbs the asymptotic giant branch, and that shell, thin and hot, flashes again and again: the thermal
pulses. Cool giants lose mass in winds all the while, and the wind of the asymptotic giant branch grows so steeply with L that
it blows the envelope away: the core left becomes a white dwarf. A track ends at the tip of that branch, once the wind has left
an envelope of a tenth of the core: the superwind takes the rest within some hundred to some fifty thousand years, a static
model of that thin envelope does not converge (see below), and the core is the white dwarf.

***Physics:***
- winds: by Reimers (1975), Ṁ = 4·10⁻¹³ η L R / M (Msun/yr, solar units), once a star leaves the main sequence; on the asymptotic
  giant branch by Blöcker (1995) where that is more, Ṁ = 4.83·10⁻⁹ M^−2.1 L^2.7 times Reimers', as the envelope pulsates and dust
  drives it (the superwind). Both fade out from 8000 to 12 000 K; η = 0.1 each in `config.json`. For Reimers' that is what the
  oscillations of giants with the metals of the Sun tell of the mass they lose (Li 2025, Brogaard et al. 2024); the 0.3–0.5 of
  many models is that of the metal-poor giants of globular clusters
- the mass goes from the envelope as a whole: every cell above the hydrogen-burning shell (on the floating mesh of stage 5, of
  the outer half of the envelope) loses the same share of its mass and keeps its state, so the shell and the core below are
  untouched
- a convective envelope that reaches within a thousandth of the mass of the surface mixes the thin radiative skin above it, as
  the surface shows the composition of the envelope

***Numerics:*** what the flashes took:
- the mesh of the helium core stays as it is through a flash (while the center is degenerate and helium burns, while helium
  burns faster than the star shines, or its burning runs away or dies down): with steps of hours, the error of splitting a cell
  read as a burst of heat, and the steps failed one after the other. The envelope is still refined, as it shrinks from 200 to 30
  R☉ in five thousand years and to 10 in some 45 000
- L converges to 10⁻⁴ of itself: in steps of hours the heat of a shell, a difference of internal energies over dt, carries the
  last digits of the equation of state up to a millionth of L, which Newton could not get below
- the cores are measured in Msun rather than m/M, as the wind takes the mass away; the envelope changes by at most 5% a step; a
  star fails where a step of a millionth of a year does (on a small star, of a thousandth of its fall), or where it gets stuck
  again after it began to throw its envelope off (stage 5)
- the heat of a layer goes into the light with a delay of the time it would take to fall. Where hydrogen recombines under its
  surface, a giant that is in balance at all times flares up or dies down within hours; a real one takes months to fall and can
  only pulsate, as Mira does. Before that, the flash ended the tracks of some stars at its peak. What a short step leaves unpaid
  a layer still owes, so no energy is lost
- from the end of the burning of helium in the center on, once that is degenerate, that heat is of second order in the step: the
  thermal pulses grow out of a slow swing of the helium shell, and with the first order the next one came 5% off in time; now 2%

***How good:***
- the Sun, with its wind, reaches the tip of the red giant branch at 12.41 Gyr having lost 0.06 Msun: 2670 L☉, 207 R☉ = 0.96 AU,
  2880 K (Schröder & Smith 2008, with a stronger wind: 2730 L☉, 1.2 AU, 2600 K; Sackmann et al. 1993: 2350 L☉, 0.77 AU, 3110 K).
  Helium ignites 0.18 Msun from the center and its burning peaks at 6·10⁹ L☉ for some days; six weaker flashes follow, each
  nearer the center, 1.8 Myr in all, while L swings between 37 and 173 L☉; detailed models give a peak of 10⁹–10¹⁰ L☉ and a
  handful of such flashes over some two million years (Bildsten et al. 2012). Then the red clump: 47 L☉, 11 R☉, 4540 K, for 133
  Myr; red clump giants shine at about 50 L☉
- on the asymptotic giant branch the Sun goes through five thermal pulses. After the last it is as large as it ever gets, 386 R☉
  = 1.80 AU at 5800 L☉ and 2560 K. By then it weighs 0.70 Msun, so the Earth, left to itself, would circle it at 1.42 AU. The
  Sun is larger than that orbit, which widens from 1.1 to 1.4 AU meanwhile, for 57 000 years in all, and than that of Venus for
  300 000, after 900 000 at the top of the red giant branch. This hangs on the winds: in the runs before, with Reimers' three
  times as strong, less was left for this branch, and the Sun grew to 1.35 AU at the most, inside the orbit of the Earth. At the
  tip, 12.57 Gyr, 0.608 Msun are left on a core of 0.553 Msun, the white dwarf to be
- 0.9–1.5 Msun (X = 0.70, Z = 0.02) flash at cores of 0.471–0.473 Msun and 2640–2660 L☉, burn helium in the red clump at 45–59
  L☉ for 134–137 Myr, and go through 3–8 thermal pulses. 2 Msun ignites helium at the center of a core of 0.32 Msun, hardly
  degenerate, and burns it for 354 Myr at 40 L☉ (the secondary clump); 2.5 and 3 Msun for 190 and 98 Myr. They go through 15–20
  thermal pulses
- the masses left at the tip of the asymptotic giant branch, against the white dwarfs of open clusters (Cummings et al. 2018):

| M at the start, Msun | 1 | 1.2 | 1.5 | 2 | 2.5 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|---|---|
| left at the tip, Msun | 0.555 | 0.568 | 0.584 | 0.599 | 0.637 | 0.694 | 0.838 | 0.925 |
| Cummings et al., Msun | 0.569 | 0.585 | 0.609 | 0.649 | 0.689 | 0.745 | 0.899 | 1.006 |

  2–4% below the clusters up to 1.5 Msun, 7–8% from 2 Msun on: the core would still grow a little while the superwind takes the
  rest of the envelope, and a weaker superwind would let it grow more on the branch
- 10 Msun burns helium partly on a blue loop (out to 10 600 K), 15 Msun as a red supergiant throughout. Both end as red
  supergiants, of 45 000 and 98 000 L☉, once their centers reach 600 MK, where carbon would ignite: at 26.4 and 14.3 Myr, with
  helium cores of 3.0 and 4.7 Msun, their winds having taken 0.05 and 0.14 Msun
- what failed at this stage and comes to its end now (stage 5): 4 and 5 Msun in a thermal pulse halfway through their envelopes, 7
  Msun on its blue loop, 0.9 Msun at the peak of its flash

***What is missing:*** the last tenth of the envelope at the tip of the asymptotic giant branch: its base then runs on radiation
pressure (β ≈ 0.3) at the iron opacity bump, Newton's corrections of the density there hit their limit, and the steps fall to
days, while the superwind needs thousands of years (stage 5 got through it). Then: the star crossing to the hot side as a
planetary nebula nucleus, and the white dwarf cooling. Also a third dredge-up, which brings carbon up from the pulses into the
envelope, deep enough to make carbon stars: that needs mixing beyond the edges of the convective zones. And hot bottom burning,
hydrogen that burns at the foot of the envelope of the heavier of these stars: the superwind takes the envelope before its foot
gets hot ([docs/limits.md](docs/limits.md)).

***`config.json`*** for stage 4:
- `wind.reimers`, `wind.blocker` — the efficiencies η of the winds (default: 0, no wind; 0.1 each in `config.json`)
- `tracks.until`, `sun.until` — `agb`: to the tip of the asymptotic giant branch, or `helium`, `hydrogen` as before

***Outputs:*** the `history` adds the mass of the star `M` (Msun), the `envelope` above the hydrogen shell (Msun) and the
`wind` (Msun/yr); the phases are now main sequence, subgiant, red giant, helium flash (from ignition until the center
burns), helium burning, asymptotic giant. The report of tracks draws the Kippenhahn diagrams by the mass coordinate in Msun,
under the mass of the star, and the masses left at the tip of the asymptotic giant branch against the initial–final mass
relation of Cummings et al. (2018); that of the Sun its future by the time left and its track in the HR diagram.

The tracks take up to 20 300 steps a star, at 2–5 Msun most of them in the thermal pulses. Runs of this length want the machine
to themselves: each thread holds some 200 MB.

## :white_circle: Stage 5: the white dwarf

***Model:*** past the tip of the asymptotic giant branch. The superwind takes the last of the envelope, and the star leaves the
branch at a nearly constant luminosity: it shrinks and heats as its hydrogen shell burns what is left of the envelope from
below. Above some 30 000 K its light ionizes the gas it blew away, and it shines as the nucleus of a planetary nebula; at about
100 000 K the burning dies out, and the star turns down onto the white dwarf track, where it only cools: first through the
neutrinos of its hot core, then by its light alone, for billions of years, a sphere of carbon and oxygen the size of the Earth
under thin layers of helium and hydrogen. As the hydrogen burning dies out, the helium shell may flash once more (a very late
thermal pulse), and the star swells back to a giant for a few centuries before it returns: a born-again star. A track now ends
once its white dwarf is fainter than 10⁻³ L☉.

***Physics:***
- convection in luminous envelopes: where radiation alone would carry more than the Eddington luminosity, the gradient is held
  softly below ∇_E = 1/4(1 − β), at which the gas pressure would start to rise outward, and convection carries the rest (in the
  spirit of MESA's MLT++, Paxton et al. 2013). It is what lets the thin envelope cross from the cool side to the hot, through
  ~6000 K, where the opacity of hydrogen ionization peaks. It leaves the Sun as it was: at the zero-age main sequence still L =
  0.7284 L☉, R = 0.8975 R☉
- a convective zone whose base is hotter than 10⁸ K does not mix across the edge of the hydrogen-free core: hydrogen carried
  into it would burn within seconds on its way down, which mixing at once cannot represent. So the convective zone of a very
  late thermal pulse takes in no hydrogen (in real stars it burns there, in a flash of its own, and the star becomes
  hydrogen-poor: Sakurai's object), nor do cooler zones above it while it burns, and if it burns right under the hydrogen, that
  layer does not mix at all until it is over; all others mix across, as the envelope of 4–7 Msun does on the early AGB (the
  second dredge-up)
- the rest was there already: conduction by degenerate electrons, plasma neutrinos, the Coulomb energy of the ions; the white
  dwarf needed no new physics to cool, only the numerics to get there
- the superwind dies as the star leaves the branch and its pulsation quickens (Blöcker 1995: from a period of 100 to 50 days
  in the fundamental mode, log P = −1.92 − 0.73 log M + 1.86 log R after Ostlie & Cox 1986), Reimers' wind going on; and the
  nucleus of a planetary nebula blows a wind driven by its radiation, Ṁ = 9.78·10⁻¹⁵ L^1.674 (Z/Z☉)^⅔ M☉/yr (Miller Bertolami
  2016, after Pauldrach et al. 2004), taking over from the cool wind from 8000 to 12 000 K. Both came after the first runs of
  this stage, whose superwind faded from 8000 to 12 000 K; the runs below have them

***Numerics:*** what the last of the envelope and the white dwarf took:
- the mesh may grow to 4 times `cells` (it was 2): the thermal pulses leave steps of composition under the hydrogen shell that
  each hold cells, and with the mesh full, the base of the envelope got none. And ln κ is now among the variations the cells
  share, so the opacity peaks of a thin envelope (the iron bump at 1.5·10⁵ K, hydrogen ionization at 10⁴ K) get cells. These
  two solved the tip of the branch, which stage 4 could not get past
- a split cell is interpolated by the masses of the cells around it, not by the mass from the center, which at the surface of a
  white dwarf (cells of 10⁻¹² of the mass) has no digits left to tell them apart; a mesh with any value not finite is dropped
- a convective zone near the surface mixes the radiative skin above it only if the skin is lighter than the zone: the whole
  hydrogen layer of a white dwarf is a few 10⁻⁴ of its mass, and a thin zone under it would have mixed it with the helium
- between the burning shells of a luminous giant and its swollen envelope lies a cliff: over a millionth of the mass ρ falls by
  up to five orders of magnitude. The matter goes through it, and the mass shells had to fall down it one after the other, which
  stopped 1.5–2.5 Msun as they left the branch. So from the start of the asymptotic giant branch the mesh floats above the
  shells, after an idea of Eggleton (1971): its cells keep not their matter but their share of the fall of ln P, their masses
  come out of the Newton iterations with the rest, and each piece of matter gives off its heat from the state it had where it
  was before. The cliff stays in its cells, and from the asymptotic giant branch on about one step in a hundred of 0.9–3 Msun
  fails
- every 200 steps the state of the run is kept, the model and all the next step hangs on, and a run goes on from it, digit for
  digit (see [docs/running.md](docs/running.md))
- some of the largest giants, whose envelopes light holds up all but alone, come to a state from which no other in balance leads
  on: at the opacity peak of iron the gas has next to no weight left to give (Lau et al. 2012). Such a star goes back to the
  last calm state it kept and throws its envelope off, within three of its falls, if that has the energy to leave: with what its
  ions give as they recombine, it has. The code tells such a state by steps that fail again and again, so a fault of the mesh
  may pass for one, as at 5 Msun below
- the outer layers of the hottest nuclei are so opaque, by their iron, that the light pushes harder than gravity pulls. A real star
  blows a dense wind from there; here the light holds up 95% of the weight of a layer at the most
- a shell that settles from the thin envelope onto the burning ones may be squeezed a hundredfold within a step. Its work by the
  mean of the pressures before and after came out tens of times too large, heat out of nothing, which had swelled the envelopes of
  the first runs of this stage; it is taken along a power law between the two states now

***How good:*** the runs of 2026-12-25 (the earlier ones are in [docs/report.md](docs/report.md)); a star takes two to four
hours on a laptop's core with most of them busy.
- The Sun leaves the asymptotic giant branch at 12.57 Gyr, its envelope down to 1% of its mass (0.0058 Msun on a core of 0.554
  Msun), at 4060 L☉, 156 R☉ and 3690 K. It reaches 7080 K after 4.6 kyr and 126 000 K, at 1190 L☉ and 7.8 Earth radii, 15 kyr
  later: the nucleus of a planetary nebula. There its hydrogen shell dies down, and it turns into a white dwarf. In the run
  before, its helium shell flashed once more right then and made it a giant again for some centuries.
- Its white dwarf of 0.555 Msun cools to 1 L☉ in 3.0 Myr (44 000 K), shedding up to 1.6 times as much energy in neutrinos as in
  light, to 0.1 L☉ in 16 Myr, 10⁻² L☉ in 181 Myr (15 400 K) and 10⁻³ L☉ in 929 Myr (8800 K); Renedo et al. (2010), for white
  dwarfs of 0.525–0.609 Msun from progenitors of Z = 0.01: 170 and 800 Myr. At 10⁻³ L☉, at 13.50 Gyr, it has 1.47 Earth radii,
  its center 7.4 MK and 2.9·10⁶ g/cm³.
- Hydrogen goes on burning at the base of the envelope of a white dwarf, and what a star has left of it sets how long it cools:
  to 10⁻³ L☉ 869 Myr where it gives 20% of the light by then (1.5 Msun), 886 Myr at 23% (1.2 Msun), 909 Myr at 26% (1 Msun), 929
  Myr at 30% (the Sun).
- 0.9–5 Msun (X = 0.70, Z = 0.02) go through 3–20 thermal pulses, cross to the hot side and cool as white dwarfs. Against the
  white dwarfs of open clusters (Cummings et al. 2018), the post-AGB models of Miller Bertolami (2016, Z = 0.02) and the cooling
  of Renedo et al.:

| M at the start, Msun | 1 | 1.2 | 1.5 | 2 | 2.5 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|---|---|
| white dwarf, Msun | 0.558 | 0.570 | 0.585 | 0.598 | 0.635 | 0.694 | 0.838 | 0.925 |
| Cummings et al. | 0.569 | 0.585 | 0.609 | 0.649 | 0.689 | 0.745 | 0.899 | 1.006 |
| Miller Bertolami | 0.528 | 0.562 (1.25) | 0.576 | 0.580 | | 0.657 | 0.833 | |
| from an envelope of 1% to 7080 K, kyr | 9.9 | 4.6 | 2.1 | 0.77 | 0.36 | 0.20 | 0.046 | |
| Miller Bertolami | 9.1 | 4.1 | 3.4 | 2.3 | | 1.2 | 0.59 | |
| from there to the hottest point, kyr | 22.9 | 13.5 | 7.5 | 2.8 | 5.2 | 0.72 | 0.17 | 0.059 |
| Miller Bertolami | 24.9 | 6.0 | 4.5 | 2.0 | | 0.38 | 0.050 | |
| the hottest, 1000 K | 118 | 134 | 147 | 171 (176 after its late flash) | 202 | 228 | 303 | 366 |
| cooling to 10⁻² / 10⁻³ L☉, Myr (Renedo et al.: 170 / 800) | 179 / 909 | 172 / 886 | 170 / 869 | 144 / – | 151 / – | 175 / 896 | 205 / 1029 | 229 / 1141 |

- To 7080 K 1 and 1.2 Msun take as long as the models of Miller Bertolami, 1.5 Msun 0.6 of their time, 2 Msun a third, 3 Msun a
  sixth and 4 Msun a thirteenth: at an envelope of 1% the superwind still blows at full strength there, and dies only as the
  pulsation quickens. From there on 1.2–4 Msun take 1.4–3.4 times as long as his.
- Of the ten that cross to the hot side, the Sun and 0.9–5 Msun, four go through a last helium flash after they have left the
  branch; of real stars a fifth to a quarter become poor in hydrogen that way (Blöcker 2001). Two have it while they are still
  giants. 0.9 Msun, 260 years after it left, shrinks from 139 to 3.6 R☉ within 180 years, and 300 years later it is a giant of
  167 R☉. 2.5 Msun has it 35 years after it left and stays a giant for three centuries more, of 120–200 R☉ in the first and
  mostly 70–107 R☉ after that. The other two have it as young white dwarfs, 1 Msun at 81 000 K and 160 L☉, 38 000 years after it
  left, 2 Msun at 68 000 K and 32 L☉ after 7800 years. Some centuries later they are giants of 85 and 101 R☉ at 5300 and 5600 K.
  All four return to the hot side, at 109 000–202 000 K.
- 2 and 2.5 Msun lose the hydrogen of their surfaces as such late giants: their convective envelopes reach down into the helium
  and carbon that the flash has mixed, and X falls from 0.68 and 0.67 to 0.011 and 0.005 within a few centuries. What is left on
  top is 70% helium, 25–27% carbon and under 2% oxygen; the stars of type PG 1159 have 30–85, 15–60 and 2–20% (Werner & Herwig
  2006). A flash such as that of 2 Msun burns the hydrogen in real stars, which is beyond this model.
- 5 Msun gets stuck in the bright decades after its thirteenth pulse, 900 R☉ large at 32 500 L☉ and with 1.6 Msun of its
  envelope left. It goes back to the quiet before that pulse and throws the envelope off, 1.76 Msun in 3.2 years. Its nucleus,
  of 0.925 Msun, has 3·10⁻⁵ Msun of it left and gets as hot as 366 000 K. It was a fault of the mesh that had stopped the star,
  as was found since. With the mesh mended in a copy of the code the star goes on, and one pulse later, with 1.0 Msun left, its
  envelope loses its stability ([docs/numerics.md](docs/numerics.md)). How such an envelope leaves is a question for
  hydrodynamics; the core is settled by then.
- 4 Msun loses its envelope in its wind, after its eighth pulse, on a core of 0.838 Msun, and crosses to 303 000 K within 220
  years. Its light, 17 500 L☉, could hold up 1.8 times the weight of the outer layers, which have the opacity of iron, and here
  holds 95% of it.
- 7 Msun ends in its second dredge-up, at 53.7 Myr and 23 200 L☉, before a thermal pulse. Neutrinos cool its center, of 1.09 Msun
  of carbon and oxygen, to 530 MK, and carbon ignites 0.18 Msun out, at 600 MK. Stars like it go on to white dwarfs of oxygen
  and neon (Doherty et al. 2015).
- The first pulses of a star, some strong and some weak, still hang on the lengths of the steps, though less since the heat is
  of second order, and with them whether and when 0.9–1.5 Msun, which have only a few, go through a last flash; the masses they
  leave changed by up to 0.003 Msun with the heat of first order ([docs/numerics.md](docs/numerics.md)).
- 10 and 15 Msun reach 600 MK in the center, where carbon would ignite.

***What is missing:*** the crystallization of the core, whose latent heat and separation of carbon and oxygen slow the cooling
below ~10⁻³ L☉; conductive opacities from tables; model atmospheres for white dwarfs cooler than ~6000 K, and than ~12 000 K if
their surfaces are of helium and carbon, where the grey atmosphere and the opacity tables end; gravitational settling, which
leaves a white dwarf a surface of pure hydrogen or helium. The born-again flash itself: the hydrogen burnt in the convective
zone of the late pulse, which needs mixing at a finite speed coupled with the burning. The wind of the most luminous nuclei,
which hides their surface. The burning of carbon, from 7 Msun on. And the envelopes of the brightest giants are near the
Eddington limit, where physics that a static model lacks (turbulent pressure, porosity, pulsation) may keep real ones from
swelling so far.

***`config.json`*** for stage 5:
- `tracks.until`, `sun.until` — `dwarf` (`config.json`; the default of `sun.until`): on past the tip of the asymptotic giant
  branch until a white dwarf of 10⁻³ L☉, or carbon ignition; `agb`, `helium`, `hydrogen` as before
- the Eddington cap is on by default; `createPhysics({ mltpp: false })` turns it off

***Outputs:*** the phases add post-AGB (an envelope of less than 1% of the core: the crossing, the nucleus of a planetary nebula,
a late flash and its loop) and white dwarf (compact, log g > 6.5, its burning below half of its light). Each track leaves its last
model, `end-<M>.json`, and its state 200–400 steps before the end, `restart-<M>.json`, to look into a failure from. The report of
tracks adds the cooling of the white dwarfs against Renedo et al. (2010), and the crossing and the masses left against the models
of Miller Bertolami (2016) besides the clusters of Cummings et al. (2018); its Kippenhahn diagrams end where a star leaves the
branch. That of the Sun adds the white dwarf: the crossing, the late flash and the cooling.

On to their white dwarfs the Sun and 0.9–5 Msun take 9200–20 300 steps; how long that is: [docs/running.md](docs/running.md).

## :telescope: Next

1. White dwarfs done more carefully: the crystallization of the core (latent heat, the separation of carbon and oxygen),
   conductive opacities from tables, model atmospheres of cool white dwarfs, gravitational settling; the born-again flash.
2. Massive stars up to an iron core: first through the envelopes of red supergiants, then a network for carbon, neon, oxygen
   and silicon burning, the neutrinos of pairs and photons; the collapse itself as a separate project, in hydrodynamics.
3. Birth: the contraction of a protostar to the main sequence along the Hayashi and Henyey tracks, burning deuterium.
4. The settling of helium and metals for the Sun, ³He out of equilibrium in its outer core.
5. Red dwarfs: molecular hydrogen in the equation of state, model atmospheres as the outer boundary.

## :books: Citing, license and support

To cite the model, use [citation.cff](citation.cff) (GitHub shows it as "Cite this repository"). The code is under the MIT license
([license](license)); the opacity tables in `data/opacity` are those of Iglesias & Rogers (1996) and Ferguson et al. (2005), as
distributed with MESA. It is shared as is: no support is promised, and issues and pull requests may go unanswered.
