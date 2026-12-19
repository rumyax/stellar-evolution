# :star: Stellar Evolution

## :sunny: Stage 1: stars in equilibrium

***Model:*** a spherical star on a Lagrangian mesh of mass shells, from the center to the photosphere. A star lives on three clocks:
it restores its hydrostatic balance in about half an hour (the Sun), radiates away its heat in some 30 million years and burns its
hydrogen in some 10 billion. So at any moment it is a static model, and its life will be a sequence of them. A static star obeys
four equations:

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
T = Teff, P = (2/3)(g/κ + σTeff⁴/c). The mesh follows the solution: its cells share out equally the variation of ln P, ln T,
ln ρ, r, m and L, so the outer 10⁻¹² of the mass, where the pressure falls by ten orders, gets as many cells as the core.

The first star starts from a polytrope n = 3 under an atmosphere and converges in 10–20 iterations; every next mass starts from
its neighbor by homology. 800 cells hold the luminosity and the radius to 10⁻⁴.

***Microphysics:***
- equation of state: hydrogen and helium ionized by the Saha equation (ionization stores energy and drops ∇ad to 0.1 in the
  ionization zones, which drives the convective envelopes of cool stars), pressure ionization by occupation probabilities
  (Hummer & Mihalas 1988: a bound state needs room of its own size, so the center of the Sun is fully ionized), the Coulomb
  energy of the ions, electrons at any degeneracy (both from stage 3), radiation pressure; the thermodynamic derivatives (∇ad,
  cP, δ) from central differences of P(ρ, T) and u(ρ, T)
- opacity: the OPAL tables (Iglesias & Rogers 1996) above log T = 4.1 and those of Ferguson et al. (2005, with molecules and
  grains) below 3.9, blended between, for the metals of Grevesse & Noels (1993); bicubic in log T and log R = log ρ − 3 log T₆,
  linear in X and Z
- hydrogen burning: the pp chain (by its branches since stage 3) and the CNO cycle by formulas with screening (Kippenhahn,
  Weigert & Weiss 2012)
- convection: the Schwarzschild criterion, the gradient by the mixing length theory (Böhm-Vitense 1958, in the form of
  Kippenhahn et al.), ℓ = α H_P: adiabatic deep inside, superadiabatic in the thin layers under the photosphere

The first version had formulas instead (fully ionized gas, Kramers' opacities, adiabatic convection); `config.json` still takes
them, to see what each piece does.

***How good:*** checked against the zero-age main sequence of Tout et al. (1996), fits to models of Pols et al. (1998).
- 2–30 Msun: L within −3…+2%, R within −1…+7%; convective cores of 20% of the mass at 3 Msun, 32% at 10 and 55% at 30, and thin
  convective layers under the surface: the ionization zones of H and He, and in 8–21 Msun the opacity bump of iron at 200 000 K
- 0.6–1.6 Msun: L within −1…+7%, R within −1…+3%. The Sun: L = 0.73 (0.70 by Tout, 0.71–0.74 by the Geneva and Padova
  tracks), R = 0.89 (0.89), Teff = 5650 K, Tc = 13.5 MK, ρc = 83 g/cm³, convective envelope from 0.73 R (2.7% of the mass).
  The convective core appears at 1.06 Msun. Until stage 3 brought degenerate electrons and the branches of the pp chain,
  0.6–1.6 Msun were 8–19% too bright, the Sun L = 0.79
- 0.3–0.5 Msun: L is 0.3–0.9 of Tout's, R 5–20% larger. The envelopes of red dwarfs are denser than the opacity tables reach
  (log R up to 2.8 against their edge at 1), and they need molecular hydrogen in the equation of state and model atmospheres
  instead of a grey photosphere
- the first version, all formulas, was within 15% only above 3 Msun; it put the Sun at L = 0.42 and R = 1.10 with almost no
  convective envelope, and 0.3 Msun 13 times too faint

***Stage 0, the checks of the solvers:*** `npm run polytropes`
- the Lane–Emden integrator (RK4) against the exact polytropes n = 0, 1, 5 (errors ~10⁻¹³) and the tabulated n = 1.5, 3 (~10⁻⁹)
- the Henyey solver, with the same mesh and the same Newton iterations as the stars, finds the polytropes n = 1 and 1.5 of a given
  K from a uniform sphere: the central density converges as N⁻² (10⁻⁵ at 800 cells)

***`config.json`*** (cgs and solar units):
- `X`, `Z` — mass fractions of hydrogen and of metals (default: 0.70, 0.02)
- `eos` — `saha` or `ideal` (fully ionized gas plus radiation; default: `saha`)
- `opacity` — `tables` or `kramers` (formulas; default: `tables`)
- `convection` — `mlt` or `adiabatic` (default: `mlt`)
- `alpha` — the mixing length in pressure scale heights (default: 2.0)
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

Needs Node 22.2+, no dependencies. 43 stars take 75 seconds.

## :hourglass: Stage 2: the main sequence

***Model:*** a star lives as a sequence of static models, each a time step after the one before. A step
1. burns hydrogen in every cell at the rates of the model at the start of the step, dX/dt = −ε_pp/Q_pp − ε_CNO/Q_CNO (Q of 26.20 MeV
   per helium nucleus in pp I and 25.02 in the CNO cycle, what the neutrinos leave), integrated exactly as ε_pp ∝ X² and ε_CNO ∝ X;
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

***Tracks:*** `npm run tracks` evolves the masses of `tracks.masses` side by side. The report draws them in the HR diagram (the hook
of the massive stars at the end of the main sequence, where the whole star contracts as the convective core runs low on
hydrogen), isochrones from them, the lifetimes and Kippenhahn diagrams. At this stage the lifetimes came out short against the
fits of Hurley et al. (2000) to the models of Pols et al. (1998): 0.95–0.98 of theirs at 20–30 Msun, 0.83–0.91 at 2–15 Msun, as
their convective cores overshoot and so burn more hydrogen, and 0.74–0.80 below 1.5 Msun, which shone 10–20% too bright; stage 3
brings both closer.

***The Sun:*** `npm run sun` finds the initial helium Y₀ and the mixing length α of a 1 Msun star that has L☉ and R☉ at 4.57 Gyr,
by Newton's method over three stars at a time (3 iterations, 5 minutes), with Z/X = 0.0245 of the surface of the Sun; then it
follows the Sun on to its helium flash (stage 3). With the physics of stage 3 it gives Y₀ = 0.266, α = 1.94, and at 4.57 Gyr:

| | this model | the Sun |
|---|---|---|
| Teff | 5772 K | 5772 K |
| base of the convective zone | 0.734 R☉ | 0.713 ± 0.001 R☉ (helioseismology) |
| helium at the surface | 0.266 | 0.2485 ± 0.0035 (helioseismology) |
| initial helium | 0.266 | ≈ 0.27 (standard solar models) |
| center: T, ρ, X | 15.5 MK, 149 g/cm³, 0.35 | ≈ 15.7 MK, 150 g/cm³, 0.34 |
| luminosity at the zero-age main sequence | 0.73 of today | ≈ 0.70 |
| main sequence | 9.3 Gyr | ≈ 10 Gyr |

Standard solar models let helium and metals sink below the convective zone, which lowers the surface helium by some 0.03 and
deepens the convective zone to 0.713; without that settling, models end at 0.72–0.73, about as this one. With the pp chain by one
formula, at stage 2, Y₀ came out at 0.254: the calibration absorbed the excess luminosity of the formula, as a dimmer star needs
less helium to shine as the Sun does.

***`config.json`*** for stage 2, beside the physics above:
- `tracks.masses` — the masses of the tracks, Msun
- `tracks.cells` — cells of a star (default: 600)
- `tracks.maxAge` — the longest track, years (default: 2e10)
- `tracks.threads` — optional, number of threads (default: CPU cores)
- `tracks.isochrones` — ages of the isochrones, years
- `tracks.kippenhahn` — masses whose Kippenhahn diagrams are drawn
- `sun.age` — the age of the Sun, years (default: 4.57e9); `sun.ZX` — its Z/X (default: 0.0245); `sun.Y0`, `sun.alpha` — where the
  search starts (default: 0.27, 2.0); `sun.cells` (default: 600); `sun.profiles` — ages of the saved models of the Sun

***A run of tracks*** goes into `runsPath/<its start>-tracks/`: `tracks.json` (a track a mass: `M`, why it ended `reason`, `steps`, `failures`, `seconds` and
its `history`, a model a line: `age`, `dt` (years), `L`, `R`, `Teff`, `logg`, `Tc`, `rhoc`, central and surface `Xc`, `Xs`, the share of
L from burning `nuclear` and from the CNO cycle `cno`, the convective `zones` (m/M), m/M of 50% and 90% of L `burning`, the
hydrogen-depleted core `burntCore`), `isochrones.json` (by age the stars on it: `M`, `L`, `Teff`, `Xc`), `report.html`.
***A run of the Sun*** goes into `runsPath/<its start>-sun/`: `sun.json` (`Y0`, `alpha`, `physics`, the `iterations` and the `history`),
`profile-<age in Gyr>.json` (models in full, as the profiles of stage 1, with `X` by cell), `report.html`.

```bash
# Tracks to the helium flash or the end of helium burning, isochrones, lifetimes, Kippenhahn diagrams
npm run tracks

# The solar model, and the Sun to its helium flash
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
- helium burning: the triple alpha (Kippenhahn et al. 2012) and ¹²C(α,γ)¹⁶O (Caughlan & Fowler 1988, times 1.7); every reaction
  screened weakly or by the ion sphere, whichever is less; hydrogen, helium, carbon and oxygen by cell
- the pp chain by its branches: ³He at its equilibrium abundance ends with another ³He (pp I) or with ⁴He in ⁷Be, which takes an
  electron (pp II) or a proton (pp III), by the rates of Caughlan & Fowler (1988). In the Sun today 13% of the chains go through
  ⁷Be and 0.015% through ⁸B (standard solar models: 15% and 0.02%), in its center 53%. The branches and the degenerate
  electrons brought the Sun at the zero-age main sequence from L = 0.79 to 0.73 (Tout et al.: 0.70)
- overshooting: a convective core mixes beyond its edge by `overshoot` pressure scale heights (no farther than its radius).
  With 0.2 the main-sequence lifetimes of 1.2–15 Msun come out 0–6% longer than those of Hurley et al. (2000), against 11–21%
  shorter without; below 1.1 Msun, without a convective core, they are 0.82–0.85 of theirs (0.74–0.80 with pp I alone)

***Numerics:*** what the giants took:
- the heat of a shell by the first law, ε_grav = −(Δu + P̄ Δ(1/ρ)) / Δt, with u and P from the equation of state at both ends of
  the step: it holds however far a shell moves in a step, as when gas of the envelope sinks into the degenerate core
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
- 0.9–1.5 Msun (X = 0.70, Z = 0.02) reach the helium flash with a core of 0.466–0.471 Msun, at 2630–2800 L☉, 150–190 R☉ and
  Teff = 3100–3350 K. Helium ignites 0.19 Msun out from the center, at 98 MK, while neutrinos keep the center at 77 MK; there
  ρ = 9×10⁵ g/cm³ and η = 20, the Fermi energy of the electrons 20 kT. Detailed models put the core near 0.47 Msun
- the Sun leaves the main sequence at 9.3 Gyr and flashes at 12.3 Gyr with a core of 0.474 Msun: 2795 L☉, 179 R☉ = 0.83 AU,
  3140 K (Sackmann et al. 1993, with mass loss: 2350 L☉, 166 R☉, 3110 K)
- 2 Msun grows a core that is barely degenerate (η = 4 at the center), and helium ignites in its center at a core of only
  0.32 Msun and 106 L☉, about the smallest core in which helium can ignite
- 2.5–7 Msun ignite helium calmly and burn it in a convective core for 14–29% of their main-sequence time, as red giants of
  4000–4600 K (no blue loops), into cores of carbon and oxygen of 0.18–0.73 Msun, a fifth to a quarter carbon: ¹²C(α,γ)¹⁶O
  turns most of it into oxygen
- 10 and 15 Msun stop on their way to red supergiants, at 5400–6500 K: 15 Msun just after helium ignites, 10 Msun halfway
  through burning it. In the hydrogen ionization zone of their envelopes convection is too inefficient to carry the
  luminosity, the density rises outward, and Newton's iterations cycle between a few points; shorter steps, a line search
  and a lower floor on the step did not get them through

***What is missing:*** mass loss (by the tip of the red giant branch a star like the Sun has lost some 0.3 Msun in its wind,
which keeps it smaller: 166 R☉ at 2350 L☉ in Sackmann et al. 1993) and the flash itself and the horizontal branch after it,
both in stage 4; the blue loops of 5–10 Msun during helium burning, which this model did not make yet; neutrinos other than those of the plasma (of
pairs, photons and bremsstrahlung, which count in the late cores of massive stars); conduction by a formula rather than the
tables of Cassisi et al. (2007).

***`config.json`*** for stage 3:
- `overshoot` — how far convective cores mix beyond their edge, in pressure scale heights (default: 0; 0.2 in `config.json`)
- `tracks.until` — `helium`: until helium ignites in a degenerate core or the center runs out of helium (default), or `hydrogen`:
  the main sequence only

***Outputs:*** the `history` of a track adds the `phase` (main sequence, subgiant, red giant, helium burning, after helium), the
central `Yc`, `Cc`, `Oc` and electron degeneracy `etac` (η, the chemical potential in kT: degenerate above some 3), the hottest
point `Tmax` and its mass coordinate `qTmax` (m/M), the luminosities of helium burning `Lhelium` and of the neutrinos `Lneutrino`
(L☉), the `heliumCore` (where X < 0.01) and the `carbonCore` (where Y < 0.01) in m/M. A run of tracks also keeps the last model of
every track in full, `end-<M>.json`; the Sun is followed to its flash, `profile-end.json`.

Tracks to the flash take long: the 13 masses of `config.json` ran 2 h 10 min on 6 threads, as each low-mass star takes some
3400 steps and solves its structure twice in each; the Sun, with its calibration, as long. With `tracks.until: "hydrogen"` the
main sequence alone takes minutes.

## :boom: Stage 4: after the helium flash

***Model:*** the flash itself is followed: as helium burning runs away in the degenerate core, the steps shrink to hours, until
its heat lifts the degeneracy, the core expands and the burning dies down. Further flashes follow, each nearer the center, until
the burning reaches it some two million years later; then helium burns calmly in a convective core, and the star sits in the
red clump (the horizontal branch of metal-poor stars). Once the core runs out of helium, helium burns in a shell beneath the
hydrogen one, the star climbs the asymptotic giant branch, and that shell, thin and hot, flashes again and again: the thermal
pulses. Cool giants lose mass in winds all the while, and the wind of the asymptotic giant branch grows so steeply with L that
it blows the envelope away: the core left becomes a white dwarf. A track ends at the tip of that branch, once the wind has left
an envelope of a tenth of the core: the superwind takes the rest within a thousand years or so, a static model of that thin
envelope does not converge (see below), and the core is the white dwarf.

***Physics:***
- winds: by Reimers (1975), Ṁ = 4·10⁻¹³ η L R / M (Msun/yr, solar units), once a star leaves the main sequence; on the asymptotic
  giant branch by Blöcker (1995) where that is more, Ṁ = 4.83·10⁻⁹ M^−2.1 L^2.7 times Reimers', as the envelope pulsates and dust
  drives it (the superwind). Both fade out from 8000 to 12 000 K; η = 0.3 and 0.1 in `config.json`, common choices of models
  (the η of Reimers is put at 0.1–0.5 from the giants of clusters)
- the mass goes from the envelope as a whole: every cell above the hydrogen-burning shell loses the same share of its mass and
  keeps its state, so the shell and the core below are untouched
- a convective envelope that reaches within a thousandth of the mass of the surface mixes the thin radiative skin above it, as
  the surface shows the composition of the envelope

***Numerics:*** what the flashes took:
- the mesh of the helium core stays as it is through a flash (while the center is degenerate and helium burns, while helium
  burns faster than the star shines, or its burning runs away or dies down): with steps of hours, the error of splitting a cell
  read as a burst of heat, and the steps failed one after the other. The envelope is still refined, as it shrinks from 190 to
  10 R☉ in a few thousand years
- L converges to 10⁻⁴ of itself: in steps of hours the heat of a shell, a difference of internal energies over dt, carries the
  last digits of the equation of state up to a millionth of L, which Newton could not get below
- the cores are measured in Msun rather than m/M, as the wind takes the mass away; the envelope changes by at most 5% a step;
  a step fails only below a millionth of a year

***How good:***
- the Sun, with its wind, reaches the tip of the red giant branch at 12.34 Gyr having lost 0.17 Msun: 2757 L☉, 188 R☉ =
  0.88 AU, 3050 K (Sackmann et al. 1993, η = 0.6: 2350 L☉, 166 R☉). Helium ignites 0.18 Msun from the center and its burning
  peaks at 4·10⁹ L☉ for some days; four weaker flashes follow, each nearer the center, 1.8 Myr in all, while L swings between
  35 and 150 L☉; detailed models give a peak of 10⁹–10¹⁰ L☉ and a handful of such flashes over some two million years
  (Bildsten et al. 2012). Then the red clump: 50 L☉, 11 R☉, 4600 K, for 140 Myr; red clump giants shine at about 50 L☉
- on the asymptotic giant branch the Sun goes through two thermal pulses before its tip at 12.50 Gyr: 3437 L☉, 198 R☉ =
  0.92 AU, 3140 K, 0.607 Msun on a core of 0.552 Msun, the white dwarf to be
- 1–1.5 Msun (X = 0.70, Z = 0.02) flash at cores of 0.465–0.470 Msun and 2630–2770 L☉, burn helium in the red clump at
  50–60 L☉ for 140 Myr, and go through 0–8 thermal pulses. 2 Msun ignites helium at the center of a core of 0.32 Msun, hardly
  degenerate, and burns it for 320 Myr at 40 L☉ (the secondary clump); 2.5 and 3 Msun for 200 and 100 Myr. They go through
  24–28 thermal pulses
- the masses left at the tip of the asymptotic giant branch, against the white dwarfs of open clusters (Cummings et al. 2018):

| M at the start, Msun | 1 | 1.2 | 1.5 | 2 | 2.5 | 3 |
|---|---|---|---|---|---|---|
| left at the tip, Msun | 0.555 | 0.571 | 0.587 | 0.602 | 0.644 | 0.699 |
| Cummings et al., Msun | 0.569 | 0.585 | 0.609 | 0.649 | 0.689 | 0.745 |

  2–7% below the clusters: the core would still grow a little while the superwind takes the rest of the envelope, and a weaker
  wind would let it grow more on the branch
- 10 and 15 Msun burn helium partly in blue loops (out to 9000 and 14 600 K), and end as red supergiants of 44 000 and
  112 000 L☉ once their centers reach 600 MK, where carbon would ignite: at 27.5 and 14.6 Myr, with helium cores of 3.0 and
  5.1 Msun, their winds having taken 0.17 and 0.10 Msun
- what fails: 4 and 5 Msun stop in a thermal pulse halfway through their envelopes (1.6 and 2.4 Msun of star left on cores of
  0.84 and 0.91 Msun, the clusters' white dwarfs being of 0.90 and 1.01 Msun); 7 Msun on its blue loop, in its envelope at
  6500 K; 0.9 Msun at the peak of its flash, in its envelope (at 17.9 Gyr, past the age of the Universe)

***What is missing:*** the last tenth of the envelope at the tip of the asymptotic giant branch: its base then runs on radiation
pressure (β ≈ 0.3) at the iron opacity bump, Newton's corrections of the density there hit their limit, and the steps fall to
days, while the superwind needs a thousand years. Static models get through it with other variables (ln P for ln ρ) or with
convection made more efficient there (MESA's MLT++). Then: the star crossing to the hot side as a planetary nebula nucleus, and
the white dwarf cooling. Also the third dredge-up, which brings carbon up from the pulses into the envelope (carbon stars) and
needs mixing beyond the edges of their convective zones, and the hot bottom burning of 4–7 Msun.

***`config.json`*** for stage 4:
- `wind.reimers`, `wind.blocker` — the efficiencies η of the winds (default: 0, no wind; 0.3 and 0.1 in `config.json`)
- `tracks.until`, `sun.until` — `agb`: to the tip of the asymptotic giant branch (`config.json`), or `helium`, `hydrogen` as
  before

***Outputs:*** the `history` adds the mass of the star `M` (Msun), the `envelope` above the hydrogen shell (Msun) and the
`wind` (Msun/yr); the phases are now main sequence, subgiant, red giant, helium flash (from ignition until the center
burns), helium burning, asymptotic giant. The report of tracks draws the Kippenhahn diagrams by the mass coordinate in Msun,
under the mass of the star, and the masses left at the tip of the asymptotic giant branch against the initial–final mass
relation of Cummings et al. (2018); that of the Sun its future by the time left and its track in the HR diagram.

The 13 tracks of `config.json` take 5 h on 6 threads, up to 9400 steps a star, most of them in the thermal pulses; the Sun 3 h.
Runs of this length want the machine to themselves: each thread holds some 200 MB.

## :telescope: Next

1. Beyond the tip of the asymptotic giant branch: the last of the envelope (other variables or MLT++), the planetary nebula
   nucleus, the white dwarf and its cooling, its core crystallizing.
2. Massive stars up to an iron core: first through the envelopes of red supergiants (above), then a network for carbon, neon,
   oxygen and silicon burning, the neutrinos of pairs and photons; the collapse itself as a separate project, in hydrodynamics.
3. The settling of helium and metals for the Sun, ³He out of equilibrium in its outer core.
4. Red dwarfs: molecular hydrogen in the equation of state, model atmospheres as the outer boundary.
