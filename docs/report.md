# Work report

**Status, 2026-12-26.** Stages 0–5 are done; since then the model was held against other codes and errors in its physics were
mended, every star of 0.9–5 Msun was brought to its white dwarf, and all tracks were run again with the reaction rates and the
wind of the red giants as measured now. A trial with a fifth of the superwind followed, which is not in the settings (After
stage 5, below). A star is followed from its zero-age main sequence through the main sequence, the red giant branch, the helium
flash and its subflashes, core helium burning and the AGB with its thermal pulses and winds; past the tip of that branch it
crosses to the hot side as the nucleus of a planetary nebula, may go through a very late thermal pulse and a born-again loop,
and cools as a white dwarf to 10⁻³ L☉. Massive stars stop where carbon would ignite. See [roadmap.md](roadmap.md) for what is
open.

The goal: a star in equilibrium, then its life — the birth from a gas cloud up to ignition, the red giant phase, the envelope
ejected and the white dwarf left, the collapse of a massive core. The method is quasi-static 1D stellar evolution (after Henyey,
as in MESA), since a star restores its hydrostatic balance in about half an hour (the Sun) but changes on thermal (~30 Myr) and
nuclear (~10 Gyr) time scales. What needs hydrodynamics (the collapse, the cloud) is left to separate models.

## Stages at a glance

| Stage | When | What it added | Headline result |
|---|---|---|---|
| 0 | 2026-12-18 | Lane–Emden integrator, Henyey Newton solver | polytropes to 10⁻¹³ (exact) and 10⁻⁹ (tabulated); Henyey converges as N^−1.9 |
| 1 | 2026-12-18 | static zero-age main sequence; OPAL + Ferguson opacities, Saha EOS, MLT | 2–30 Msun within +3…+6% in L of Tout et al. (1996) |
| 2 | 2026-12-18 | main-sequence evolution, tracks, isochrones, Kippenhahn diagrams, the calibrated Sun | Sun at 4.57 Gyr: Tc 15.4 MK, ρc 149, Xc 0.37 |
| 3 | 2026-12-18/19 | degenerate electrons, conduction, neutrinos, helium burning, pp branches, overshooting; red giants to the flash | flash at cores of 0.471–0.473 Msun, off-center |
| 4 | 2026-12-19 | the flash followed, helium burning, AGB with thermal pulses, winds | masses left 2–8% below the white dwarfs of clusters |
| 5 | 2026-12-19/20 | past the AGB tip: the planetary nebula nucleus, a late thermal pulse, the cooling white dwarf | the Sun's white dwarf cools to 10⁻² and 10⁻³ L☉ in 181 and 929 Myr (Renedo et al.: 170 and 800) |
| after 5 | 2026-12-20/25 | the winds past the AGB, a mesh that floats, checks and speed; then held against nine other codes: the CNO cycle, the photosphere and the opacity between the tables mended, the exchange energy of the electrons put in; then heat that a layer owes, winds, overshooting and ¹²C(α,γ)¹⁶O as measured now | the star of the nine codes is one of them, where it was 120–180 K too hot; all of 0.9–5 Msun become white dwarfs |

## Stage 0: the solvers

- `src/polytrope.js`: Lane–Emden by RK4. Against the exact solutions n = 0, 1, 5 the errors are ~10⁻¹³; against the tabulated
  n = 1.5 and 3, ~10⁻⁹.
- `src/solver.js`: Newton–Raphson over a block-tridiagonal Jacobian from finite differences in three colors. `npm run polytropes`
  solves the polytropes n = 1 and 1.5 from a uniform sphere: ρc converges as N^−1.9, to 10⁻⁵ at 800 cells, R as N^−1.9 (n = 1) and
  N^−1.6 (n = 1.5), to 3·10⁻⁵.

## Stage 1: stars in equilibrium

Built first with formulas (ideal gas, Kramers opacities, adiabatic convection), then the microphysics was replaced:

- opacities: the OPAL GN93hz tables (Iglesias & Rogers 1996) above log T = 4.1 and Ferguson et al. (2005) below 3.9, blended
  between; both as distributed with MESA (`kap_input_data`), the tables used kept in `data/opacity` (3.2 MB)
- equation of state: Saha ionization of H and He, pressure ionization by occupation probabilities (Hummer & Mihalas 1988;
  plain Saha left 21% of the hydrogen neutral at the center of the Sun), the Coulomb correction, radiation
- convection by the mixing length theory, α = 2 (1.66 since 2026-12-24)

Against Tout et al. (1996), with the microphysics as it is now (stage 3 added degenerate electrons and the pp branches; on
2026-12-24 the CNO cycle, the photosphere and the opacity between the tables were mended and the exchange energy of the
electrons put in, see After stage 5: held against nine other codes, below):

| Masses | L | R | Notes |
|---|---|---|---|
| 2–30 Msun | +3…+6% | −11…−2% | smaller by the new rate of ¹⁴N(p,γ): with the old one −7…+0.4%. Convective cores of 20% of the mass at 3 Msun, 32% at 10, 55% at 30; thin convective layers of H and He ionization and, from 8 Msun up, of the iron bump |
| 0.6–1.6 Msun | +5…+9% | −1…+2% | Sun: L 0.74 (Tout 0.70; Geneva 0.71, Padova 0.74), R 0.90, Teff 5630 K, Tc 13.5 MK, envelope from 0.73 R; convective core from 1.11 Msun |
| 0.3–0.5 Msun | 0.3–0.8 of Tout's | +9…+20% | red dwarf envelopes are denser than the opacity tables (log R up to 2.8 against 1); need H₂ and model atmospheres |

With formulas only, the Sun had L = 0.42 and R = 1.10; with the stage-1 tables but pp I only and classical electrons, L = 0.79.

## Stage 2: the main sequence and the Sun

A step burns hydrogen at the start-of-step rates (integrated exactly, ε_pp ∝ X², ε_CNO ∝ X), mixes convective zones, and solves
the structure with ε_grav. `npm run tracks` gave tracks, isochrones and Kippenhahn diagrams; `npm run sun` finds Y₀ and α by
Newton's method on three stars at a time so that 1 Msun has L☉ and R☉ at 4.57 Gyr (Z/X = 0.0245).

Main-sequence lifetimes against the fits of Hurley et al. (2000):

| | 0.6–1.5 Msun | 2–15 Msun | 20–30 Msun |
|---|---|---|---|
| stage 2 (no overshoot, pp I) | 0.74–0.80 | 0.83–0.91 | 0.95–0.98 |
| 2026-12-24 (overshoot 0.2 H_P at every mass, pp branches, the slower ¹⁴N(p,γ)) | 0.84–0.88 below 1.1 Msun; 0.95–0.97 at 1.2–1.5 | 0.95–1.00 | not run |
| now (overshoot from nothing at 1.2 Msun to 0.2 H_P at 2) | 0.84–0.88 below 1.1 Msun; 0.78 at 1.2, 0.83 at 1.5 | 0.95–1.00 | not run |

Below 1.1 Msun the difference is one of definition: Hurley et al. end the main sequence of such stars at 0.95 of the time to the
base of the giant branch, this model where the center runs out of hydrogen. At 1.2 and 1.5 Msun it is one of overshooting, which
their stars all have by the same amount ([limits.md](limits.md)).

The Sun, as calibrated now (stage-2 values in brackets):

| at 4.57 Gyr | model | the Sun |
|---|---|---|
| Y₀, α | 0.265, 1.66 (0.254, 2.03) | Y₀ ≈ 0.27 (standard solar models) |
| base of the convective zone | 0.731 R☉ (0.723) | 0.713 ± 0.001 (helioseismology; 0.72–0.73 without settling) |
| surface helium | 0.265 | 0.2485 ± 0.0035 (no settling here) |
| center T, ρ, X | 15.4 MK, 149 g/cm³, 0.37 (15.4, 148, 0.39) | ≈ 15.7 MK, 150, 0.34 |
| L at the ZAMS / today | 0.73 | ≈ 0.70 |
| main sequence | 9.65 Gyr (9.4) | ≈ 10 Gyr |

## Stage 3: red giants and the helium flash

Physics added: relativistic Fermi–Dirac electrons (a table, `data/electrons.bin`), the Coulomb energy of Chabrier & Potekhin
(1998), electron conduction (Yakovlev & Urpin 1980), plasma neutrinos (Itoh et al. 1996), the triple alpha and ¹²C(α,γ)¹⁶O with
screening, H/He/C/O by cell, the pp chain by its branches with ³He in equilibrium, overshooting of convective cores (0.2 H_P,
chosen against Hurley's lifetimes; by the mass of the star since 2026-12-25). Numerics: the first-law ε_grav, Heun's method for
the burning, a local mesh (split/merge), a step limited by the width of the burning shell, Newton started from the last step
extrapolated. Details and the problems behind each in [numerics.md](numerics.md).

Convergence on the red giant branch (1 Msun, continued from 300 L☉; Mc the helium core, Tmax the hottest point):

| run | steps to 900 L☉ | Mc at 900 L☉ | Tc | Tmax |
|---|---|---|---|---|
| reference: mesh refitted every 10 steps, core steps 10⁻⁴ Msun | 726 | 0.3761 | 53.82 MK | 58.31 MK |
| the defaults (local mesh, a quarter of the shell a step) | 709 | 0.3760 | 53.68 | 58.23 |
| half the steps (`shellStep` 0.5) | 358 | 0.3751 | 53.54 | 57.42 |
| 400 cells | — | stalled: the shell stopped growing, the run failed | | |

Results without winds in the runs of that stage (X = 0.70, Z = 0.02; those of today are in the [readme](../readme.md)):

- 0.9–1.5 Msun flash at cores of 0.466–0.471 Msun, at 2630–2800 L☉, R 150–190 R☉, Teff 3100–3350 K. Helium ignites 0.19 Msun
  out from the center at 98 MK while neutrinos keep the center at 77 MK, ρc = 9×10⁵ g/cm³, η = 20. Detailed models: ~0.47 Msun
- the Sun (calibrated) flashes at 12.33 Gyr with a core of 0.474 Msun: 2795 L☉, 179 R☉ = 0.83 AU, 3141 K
- 2 Msun ignites helium at the center of a barely degenerate core (η = 4) of 0.32 Msun at 106 L☉
- 2.5–7 Msun burn helium for 14–29% of their main-sequence time and leave C/O cores of 0.18–0.73 Msun, 15–27% carbon
- the pp chain in the Sun today: 13% of the chains through ⁷Be, 0.015% through ⁸B (standard solar models: 15%, 0.02%)
- 10 and 15 Msun stopped on their way to red supergiants (Teff 5400–6500 K); see [numerics.md](numerics.md)

## Stage 4: after the helium flash

Added: the flash followed with steps down to hours, the subflashes, core helium burning, the AGB and its thermal pulses; winds
(Reimers η = 0.3 past the main sequence, 0.1 since 2026-12-25; Blöcker η = 0.1 on the AGB with a degenerate core), taken off the
envelope as a whole; tracks end at the tip of the AGB (envelope down to a tenth of the core) or, for massive stars, at 600 MK in
the center (at the hottest point since 2026-12-25).

The Sun (with its wind) in the run of that stage:

| | age | L | R | Teff | mass | core |
|---|---|---|---|---|---|---|
| end of the main sequence | 9.29 Gyr | 1.57 L☉ | 1.26 R☉ | 5765 K | 1 | 0.014 |
| tip of the red giant branch | 12.34 Gyr | 2757 | 188 = 0.88 AU | 3047 | 0.829 | 0.474 |
| red clump (mid helium burning) | 12.39 Gyr | 48.7 | 10.9 | 4614 | 0.824 | 0.493 |
| tip of the AGB | 12.50 Gyr | 3437 | 198 = 0.92 AU | 3143 | 0.607 | 0.552 |

- the flash ignites 0.18 Msun from the center, peaks at L_He = 4·10⁹ L☉; four weaker flashes follow, each nearer the center,
  1.84 Myr in all, L swinging between 35 and 150 L☉ (detailed models: 10⁹–10¹⁰ L☉, a handful of subflashes over ~2 Myr,
  Bildsten et al. 2012). Sackmann et al. (1993), with η = 0.6, put the red giant tip at 2350 L☉ and 166 R☉
- the red clump lasts 140 Myr at ~50 L☉; two thermal pulses (L_He 2.6·10⁴ and 5.9·10⁴ L☉) precede the tip

The tracks (X = 0.70, Z = 0.02):

| M, Msun | end | at | mass left at the AGB tip | Cummings et al. 2018 | notes |
|---|---|---|---|---|---|
| 0.8 | age limit | 20 Gyr | | | still on the main sequence |
| 0.9 | Newton failed | 17.9 Gyr | | 0.561 | at the peak of the flash, in the envelope |
| 1 | AGB tip | 12.3 Gyr | 0.555 | 0.569 | red clump 140 Myr |
| 1.2 | AGB tip | 6.75 Gyr | 0.571 | 0.585 | 4 pulses |
| 1.5 | AGB tip | 3.23 Gyr | 0.587 | 0.609 | 8 pulses |
| 2 | AGB tip | 1.62 Gyr | 0.602 | 0.649 | center ignition at a 0.32 Msun core; 320 Myr of helium burning at 40 L☉ |
| 2.5 | AGB tip | 881 Myr | 0.644 | 0.689 | 24 pulses |
| 3 | AGB tip | 513 Myr | 0.699 | 0.745 | 28 pulses |
| 4 | Newton failed | 226 Myr | (core 0.84) | 0.899 | in a thermal pulse, 0.7 Msun of envelope left |
| 5 | Newton failed | 125 Myr | (core 0.91) | 1.006 | in a thermal pulse, 1.5 Msun of envelope left |
| 7 | Newton failed | 51.5 Myr | | 1.220 | on a blue loop in helium burning, at 6500 K |
| 10 | carbon | 27.5 Myr | | | red supergiant, 44 000 L☉, helium core 3.0 Msun |
| 15 | carbon | 14.6 Myr | | | red supergiant, 112 000 L☉, helium core 5.1 Msun |

The masses left are 2–7% below the white dwarfs of open clusters: the core would still grow a little while the superwind takes
the last of the envelope, and a weaker AGB wind would let it grow more.

## Stage 5: the white dwarf

Added: the mesh up to 4 times `cells` and ln κ among its criteria (which got the tip of the AGB through), the Eddington cap on
the convective gradient (which got the thin envelope across ~6000 K), a split cell interpolated by local masses (no NaN at the
surface of a white dwarf), a floor on the steps the surface may force past the AGB (the ringing of a thin envelope), hot
convective zones held off the hydrogen (a very late thermal pulse), the surface skin mixed only when lighter than its zone, and
restarts every 200 steps. Tracks end as white dwarfs of 10⁻³ L☉ (`until: 'dwarf'`). Details in [numerics.md](numerics.md).

The first runs of the stage. The Sun (with its wind): times after it leaves the AGB, then cooling ages from its hottest point
after the loop:

| | when | L, L☉ | R | Teff, K | mass, Msun | surface X |
|---|---|---|---|---|---|---|
| leaves the AGB (envelope 1% of the core) | 12.498 Gyr | 4060 | 155 R☉ | 3702 | 0.558 | 0.696 |
| nucleus of a planetary nebula, hottest | 15.9 kyr after | 1410 | 11.1 R⊕ | 110 755 | 0.553 | 0.696 |
| very late thermal pulse, L_He = 8·10⁵ L☉ | 15.9 kyr after | 742 | | 95 300 | | |
| born again: the coolest of the loop | 16.3 kyr after | 4840 | 65.8 R☉ | 5936 | 0.553 | 0.517 |
| hottest again: the white dwarf begins | 61.9 kyr after | 529 | 6.5 R⊕ | 113 393 | 0.553 | 0.517 |
| 1 L☉ | 3.11 Myr of cooling | 1 | 1.85 R⊕ | 44 265 | | |
| 0.1 L☉ | 15.1 Myr | 0.1 | 1.64 R⊕ | 26 446 | | |
| 10⁻² L☉ (Renedo et al. 2010: 170 Myr) | 164 Myr | 0.01 | 1.52 R⊕ | 15 434 | | |
| 10⁻³ L☉ (Renedo et al. 2010: 800 Myr) | 830 Myr | 0.001 | 1.46 R⊕ | 8864 | | |
| the end, at 14.131 Gyr | 1.63 Gyr | 3.5·10⁻⁴ | 1.44 R⊕ | 6854 | 0.553 | 0.517 |

- the crossing: 1.26 kyr from an envelope of 1% of the star to 7080 K, 14.7 kyr from there to the hottest point (Miller
  Bertolami 2016, Z = 0.02: 9.14 and 24.9 kyr for a white dwarf of 0.528 Msun, 4.09 and 5.97 kyr for 0.5615 Msun)
- neutrinos carry away up to 1.6 times the light of the young white dwarf (at ~1 L☉, 43 000 K); at 10⁻²–10⁻³ L☉ hydrogen still
  burns at the base of the envelope for 14–16% of L; the center cools from 99 MK at 100 L☉ to 7.7 MK at 10⁻³ L☉
- in these runs a star counted as a white dwarf where its burning fell below a tenth of L, which its residual burning exceeds
  from 0.02 L☉ (18 500 K) on, so the Sun ran on to 3.5·10⁻⁴ L☉ before it stopped. The rule is now log g > 6.5 with burning below
  half of L (`phaseOf`)

The tracks (X = 0.70, Z = 0.02; Cummings et al. 2018 and Miller Bertolami 2016 as in the sources below; times of the crossing
from an envelope of 1% of the star to 7080 K, and from there to the hottest point before a late flash):

| M, Msun | end | at | left, Msun | Cummings | Miller Bertolami | to 7080 K | MB16 | to the hottest | MB16 | late flash | to 10⁻² / 10⁻³ L☉ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.8 | age limit | 20 Gyr | | | | | | | | | |
| 0.9 | Newton failed | 17.9 Gyr | (core 0.471) | 0.561 | | | | | | | at the peak of its helium flash |
| 1 | white dwarf | 14.6 Gyr | 0.558 | 0.569 | 0.528 | 1.8 kyr | 9.1 kyr | 5.6 kyr | 24.9 kyr | at 64 000 K, loop to 4600 K | 169 / 857 Myr |
| 1.2 | white dwarf | 7.54 Gyr | 0.572 | 0.585 | 0.562 (1.25) | 0.6 kyr | 4.1 kyr | 4.6 kyr | 6.0 kyr | at 92 000 K, loop to 5200 K | 152 / 788 Myr |
| 1.5 | step limit, at the AGB tip | 3.23 Gyr | (core 0.588) | 0.609 | 0.576 | | 3.4 kyr | | 4.5 kyr | | |
| 2 | step limit, at the AGB tip | 1.62 Gyr | (core 0.602) | 0.649 | 0.580 | | 2.3 kyr | | 2.0 kyr | | |
| 2.5 | step limit, at the AGB tip | 874 Myr | (core 0.643) | 0.689 | | | | | | | continued: off the branch, stalls at 4600 K |
| 3 | Newton failed | 517 Myr | (core 0.70, 0.66 envelope) | 0.745 | 0.657 | | | | | | |
| 4 | Newton failed | 226 Myr | (core 0.84, 0.41 envelope) | 0.899 | 0.833 | | | | | | |
| 5 | Newton failed | 126 Myr | (core 0.92, 1.51 envelope) | 1.006 | | | | | | | |
| 7 | Newton failed | 56.6 Myr | (core 1.18, 0.65 envelope) | 1.220 | | | | | | | after the second dredge-up |
| 10 | carbon | 27.5 Myr | (helium core 3.07) | | | | | | | | |
| 15 | carbon | 14.6 Myr | (helium core 5.19) | | | | | | | | |

- the second dredge-up: the hydrogen-free core of 4, 5, 7 Msun shrinks from 0.89, 1.18, 1.87 to 0.83, 0.91, 1.18 Msun on the
  early AGB, the surface X from 0.675 to 0.66, 0.63, 0.59
- every white dwarf of this stage (the Sun, 1 and 1.2 Msun) goes through a late helium flash and a born-again loop; a fifth to a
  quarter of real post-AGB stars become poor in hydrogen that way (Blöcker 2001)
- 1.5, 2 and 2.5 Msun ran out of their 20 000 steps leaving the tip of the AGB, where Newton fails at the base of the envelope
  every few steps and the steps stay at days; continued from its restart, 2.5 Msun left the branch and stalled at 4600 K, the
  base of its envelope at β = 0.07–0.10 (see [numerics.md](numerics.md) and problem 0 of [roadmap.md](roadmap.md))
- main-sequence lifetimes as in stage 3 (0.82–0.85 of Hurley's below 1.1 Msun, 1.00–1.06 at 1.2–15 Msun)

### After stage 5: the winds past the AGB, continuation, and a rerun

Added: the superwind fades by the pulsation period (Blöcker's 100 → 50 days in the fundamental mode, the period after Ostlie &
Cox 1986, in the logarithm of the rate down to Reimers'), and a nucleus hotter than 8000–12 000 K blows a radiation-driven
wind (Miller Bertolami 2016, eq. 6), where the first runs had their cool winds fade out by Teff alone; from the tip of the AGB
on, a step that fails is reached by continuation in dt, unless the surface L or R jumps by more than a factor of 1.65 (see
[numerics.md](numerics.md)). ln P as an unknown (`unknown: 'auto'`), `surfaceFloor` and `maxIterations` are options, as before
by default. Every track (with `maxSteps` 30 000) and the Sun were run again.

The Sun:

| | when | L, L☉ | R | Teff, K | mass, Msun | surface X |
|---|---|---|---|---|---|---|
| leaves the AGB (envelope 1% of the core) | 12.498 Gyr | 4910 | 175 R☉ | 3653 | 0.558 | 0.696 |
| helium flash, L_He = 1.6·10⁴ L☉ | 630 yr after | 3320 | 109 R☉ | 4205 | 0.555 | 0.696 |
| hottest before the loop | 902 yr after | 2170 | 18.9 R☉ | 9070 | 0.554 | 0.696 |
| a giant again: the coolest of the loop | 1.21 kyr after | 3310 | 108 R☉ | 4219 | 0.554 | 0.696 |
| nucleus of a planetary nebula, hottest: the white dwarf begins | 70.7 kyr after | 719 | 7.5 R⊕ | 113 783 | 0.553 | 0.696 |
| 1 L☉ | 3.17 Myr of cooling | 1 | 1.89 R⊕ | 43 767 | | |
| 0.1 L☉ | 16.0 Myr | 0.1 | 1.66 R⊕ | 26 245 | | |
| 10⁻² L☉ (Renedo et al. 2010: 170 Myr) | 172 Myr | 0.01 | 1.54 R⊕ | 15 333 | | |
| 10⁻³ L☉ (Renedo et al. 2010: 800 Myr): the end, at 13.371 Gyr | 874 Myr | 0.001 | 1.48 R⊕ | 8818 | 0.553 | 0.696 |

The tracks (columns as above):

| M, Msun | end | at | left, Msun | Cummings | Miller Bertolami | to 7080 K | MB16 | to the hottest | MB16 | late flash | to 10⁻² / 10⁻³ L☉ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.8 | age limit | 20 Gyr | | | | | | | | | |
| 0.9 | Newton failed | 17.9 Gyr | (core 0.471) | 0.561 | | | | | | | at the peak of its helium flash |
| 1 | white dwarf | 13.1 Gyr | 0.558 | 0.569 | 0.528 | 1.9 kyr | 9.1 kyr | 13.3 kyr | 24.9 kyr | at 97 700 K, loop to 4950 K | 169 / 855 Myr |
| 1.2 | white dwarf | 7.53 Gyr | 0.572 | 0.585 | 0.562 (1.25) | 0.5 kyr | 4.1 kyr | 4.7 kyr | 6.0 kyr | at 96 400 K, loop to 4950 K | 150 / 774 Myr |
| 1.5 | stopped, at 4100 K | 3.23 Gyr | (core 0.588) | 0.609 | 0.576 | | 3.4 kyr | | 4.5 kyr | | 140 yr after the AGB, steps of 0.07 yr |
| 2 | stopped, at 6400 K | 1.62 Gyr | (core 0.602) | 0.649 | 0.580 | | 2.3 kyr | | 2.0 kyr | | 184 yr after the AGB, steps of 10⁻⁴ yr |
| 2.5 | step limit, at 6700 K | 874 Myr | (core 0.643) | 0.689 | | | | | | | 165 yr after the AGB, steps of 7·10⁻⁴ yr |
| 3 | Newton failed | 517 Myr | (core 0.70, 0.70 envelope) | 0.745 | 0.657 | | | | | | |
| 4 | Newton failed | 226 Myr | (core 0.84, 0.44 envelope) | 0.899 | 0.833 | | | | | | |
| 5 | Newton failed | 126 Myr | (core 0.92, 1.54 envelope) | 1.006 | | | | | | | |
| 7 | Newton failed | 56.6 Myr | (core 1.18, 0.44 envelope) | 1.220 | | | | | | | after the second dredge-up |
| 10 | carbon | 27.5 Myr | (helium core 3.07) | | | | | | | | |
| 15 | carbon | 14.6 Myr | (helium core 5.19) | | | | | | | | |

- the masses left are as in the first runs: the new winds act past the tip, where little mass is left to lose
- the crossing of 1 and 1.2 Msun is 5–8 times quicker than Miller Bertolami's to 7080 K, and 1.3–1.9 times quicker from there
  to the hottest point (the first runs: 5.6 and 4.6 kyr, cut short by a flash at 64 000 K in 1 Msun)
- the late flashes moved: the Sun's comes as it leaves the branch, 630 years after, at 4200 K, and its loop takes it from
  9070 K back to 4200 K (the first run: a very late flash at 95 000 K, its surface X down to 0.52 by the loop); 1 and 1.2 Msun
  flash at the hot end of the crossing (first runs: 64 000 and 92 000 K). When a star flashes again depends on the phase of
  its pulse cycle at which it leaves the branch, which the winds set
- the Sun and 1 Msun keep their surface X (0.70, 0.68) and hydrogen layers of 6–11·10⁻⁵ Msun, which burn for 18–28% of their
  light at 10⁻²–10⁻³ L☉; 1.2 Msun comes out of its loop with X = 0.50 and 10⁻⁵ Msun, burning for 1%. The cooling to 10⁻³ L☉
  follows suit: 874, 855 and 774 Myr (Renedo et al.: 800). Neutrinos carry up to 1.6–1.9 times the light at ~0.8 L☉
- 1.5, 2 and 2.5 Msun leave the tip after 13 700, 13 950 and 9980 steps, by continuation, and within 120–180 years reach 4100,
  6400 and 6700 K, where they crawl: 1.5 Msun for 1100 steps, 2 Msun 13 000 steps over the last 9 years, 2.5 Msun 20 000
  steps. Continuation reached 2532 and 6599 of the steps of 1.5 and 2 Msun, beside 2245 and 1568 failed steps. 2 and 2.5 Msun
  hold 2.4 and 1.6·10⁻⁵ Msun of envelope at 82 R☉ and 10 700–12 100 L☉: an inflated envelope at the Eddington limit
  (problem 0b of [roadmap.md](roadmap.md))
- the run was stopped after 42 h on 6 threads of a laptop busy with other work, 1.5 and 2 Msun still crawling; the other eleven
  tracks had ended within 33 h

### After stage 5: speed, checks, and a closer look at the mismatches

No new physics, but the means to go further:

- a step takes a quarter of the time it did, by the equation of state alone ([numerics.md](numerics.md)): the life of 1 Msun to its
  white dwarf takes 52 minutes instead of 4.6 hours on a thread, and a thread holds about 100 MB instead of 200–260
- `npm run checks`: the solvers, the microphysics, static stars, the energy of an evolution, the files of a run, the Sun, and the
  hard moments of a life of 1 Msun, each from a state saved shortly before it
- every star writes its history and its state as it goes, so that a run can be looked at, stopped and carried on, digit for digit;
  runs are compared by `npm run compare`
- the energy adds up: over the main sequence of 1 Msun the energy of the star changes by what it burns less what it shines to 10⁻⁶
  of its light, on the red giant branch to 4·10⁻⁵; the energy that the change of composition itself takes, up to 0.2% of the
  light, is still left out
- the radial oscillations of the model Sun (`oscillations.js`) agree with those observed (Broomhall et al. 2009) within 0.4% from
  970 to 3440 µHz, a test of the whole run of the sound speed that the calibration knows nothing of
- the lifetimes below 1.1 Msun, 0.82–0.85 of those of Hurley et al. (2000), differ by definition; to the base of the giant branch
  the two agree within 2–3%. This and the other disagreements are explained, or left open with a test that could decide them, in
  [limits.md](limits.md)
- the energy balance also found an error past the AGB: shells squeezed a hundredfold within a step gave off **heat out of
  nothing**, up to 61% of the light of the stalled 2–2.5 Msun, and raised L by a quarter to a third in the reference tracks of 1
  and 1.2 Msun as they left the branch ([numerics.md](numerics.md)). It is corrected; the numbers above are of runs made before,
  those of the rerun are in the next section. 1 Msun run again at once (halving instead of continuation where that is quicker,
  which avoids most of the error) left the same white dwarf of 0.558 Msun and cooled as before, to 10⁻² and 10⁻³ L☉ in 166 and 856
  Myr, but took 5.2 kyr to 7080 K instead of 1.9, and had its late helium flash at 70 000 K instead of 92 000

### After stage 5: a mesh that floats, and stars followed to their end

Stars above 1.2 Msun had stopped where they lose their envelopes: between the burning shells and the swollen envelope ρ falls by
orders of magnitude over a millionth of the mass, and Newton's iterations failed on the mass shells that had to fall down that
cliff. From the start of the asymptotic giant branch the mesh now floats above the shells, its cells holding shares of the fall of
ln P instead of their matter ([numerics.md](numerics.md) tells what it took). Continuation in dt, its race with halving and ln P
as an unknown are gone. The phases before the branch are computed as before, to the last digit. Everything past it was run again.

The Sun:

| | when | L, L☉ | R | Teff, K | mass, Msun | surface X |
|---|---|---|---|---|---|---|
| leaves the AGB (envelope 1% of the star) | 12.498 Gyr | 4070 | 155 R☉ | 3700 | 0.559 | 0.696 |
| 7080 K | 3.13 kyr after | | | 7080 | | |
| nucleus of a planetary nebula, hottest: the white dwarf begins | 18.3 kyr after | 1170 | 8.2 R⊕ | 123 556 | 0.554 | 0.696 |
| 1 L☉ | 3.21 Myr of cooling | 1 | 1.88 R⊕ | 43 801 | | |
| 0.1 L☉ | 16.1 Myr | 0.1 | 1.66 R⊕ | 26 333 | | |
| 10⁻² L☉ (Renedo et al. 2010: 170 Myr) | 171 Myr | 0.01 | 1.54 R⊕ | 15 311 | | |
| 10⁻³ L☉ (Renedo et al. 2010: 800 Myr): the end, at 13.364 Gyr | 866 Myr | 0.001 | 1.47 R⊕ | 8807 | 0.554 | 0.696 |

The tracks (MB16: the models of Miller Bertolami for 1, 1.25, 1.5, 2, 3 and 4 Msun):

| M, Msun | end | at | left, Msun | Cummings | MB16 | to 7080 K | MB16 | to the hottest | MB16 | hottest, K | late flash | to 10⁻² / 10⁻³ L☉ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.8 | age limit | 20 Gyr | | | | | | | | | | |
| 0.9 | Newton failed | 17.9 Gyr | (core 0.471) | 0.561 | | | | | | | | at the peak of its helium flash |
| 1 | white dwarf | 13.1 Gyr | 0.558 | 0.569 | 0.528 | 3.7 kyr | 9.1 kyr | 17.0 kyr | 24.9 kyr | 121 100 | none | 165 / 847 Myr |
| 1.2 | white dwarf | 7.55 Gyr | 0.572 | 0.585 | 0.562 | 1.7 kyr | 4.1 kyr | 2.6 kyr | 6.0 kyr | 77 700 | at 70 700 K, loop to 4760 K, then 120 600 K | 156 / 794 Myr |
| 1.5 | white dwarf | 4.04 Gyr | 0.588 | 0.609 | 0.576 | 0.73 kyr | 3.4 kyr | 4.5 kyr | 4.5 kyr | 152 400 | at 89 100 K and 118 L☉, loop to 5460 K, then 157 000 K | 144 / 811 Myr |
| 2 | white dwarf | 2.45 Gyr | 0.603 | 0.649 | 0.580 | 0.41 kyr | 2.3 kyr | 2.7 kyr | 2.0 kyr | 170 500 | none | 162 / 832 Myr |
| 2.5 | white dwarf | 1.72 Gyr | 0.643 | 0.689 | | 0.17 kyr | | 1.1 kyr | | 202 200 | none | 165 / 837 Myr |
| 3 | white dwarf | 1.40 Gyr | 0.698 | 0.745 | 0.657 | 83 yr | 1.2 kyr | 0.49 kyr | 0.38 kyr | 235 400 | none | 174 / 892 Myr |
| 4 | Newton failed | 226 Myr | 0.841 | 0.899 | 0.833 | 25 yr | 0.59 kyr | 74 yr | 50 yr | 137 900, the end | | |
| 5 | Newton failed | 125 Myr | 0.924 | 1.006 | | 13 yr | | 26 yr | | 151 400, the end | | |
| 7 | time limit | 56.6 Myr | (core 1.178) | 1.220 | | | | | | | | 0.14 Msun of envelope left |
| 10 | carbon | 27.6 Myr | (helium core 3.07) | | | | | | | | | |
| 15 | carbon | 14.6 Myr | (helium core 5.15) | | | | | | | | | |

- the masses left are those of the runs before, now with 2–3 Msun followed to the end; 2–8% below the clusters, 2–6% above Miller
  Bertolami's
- from 7080 K to the hottest point 1.5, 2 and 3 Msun take 1.0, 1.35 and 1.3 times as long as his models, on white dwarfs 2–6%
  heavier. From an envelope of 1% to 7080 K 1–3 Msun are two to fifteen times quicker, 4 Msun 24 times: the superwind still blows
  then
- the late flash of 1.5 Msun comes on the white dwarf track (L_He = 1.9·10⁶ L☉); its surface goes from X = 0.69 to 0.10, and what
  hydrogen is left burns for 0.3% of its light at 10⁻³ L☉. 1.2 Msun keeps X = 0.66 and 9%, 1 Msun 0.68 and 21%, the Sun 0.70 and
  25%, 2, 2.5 and 3 Msun, which had no flash, 12, 7 and 3%
- the Sun and 1 Msun, which had late flashes in every run before, have none here. When a star flashes once more hangs on the phase
  of its pulses as it leaves the branch, and the first pulses still hang on the lengths of the steps ([numerics.md](numerics.md),
  The first thermal pulses)
- 4 and 5 Msun go through all of their 8 and 14 thermal pulses (every 6 and 3 kyr, up to 1.2 and 0.9·10⁶ L☉ from helium), lose the
  last of the envelope with the gas pressure at its base down to 0.4–0.5% of the whole, and end as they get hot: at 138 000 and
  151 000 K the photosphere comes into the iron opacity bump, and at 15 000–18 000 L☉ radiation alone holds more than the weight
  of the layers there
- 7 Msun loses its envelope on the early AGB: after the second dredge-up its core is 1.178 Msun, the hydrogen shell comes back to
  life, L reaches 55 000 L☉ and the superwind takes 5 Msun within 13 000 years, before a thermal pulse. At 0.14 Msun of envelope a
  step was down to a day and one in eight failed, for a reason of digits, not of physics ([numerics.md](numerics.md)); the run was
  ended there
- 1–3 Msun took 40–59 minutes each, on a thread; the runs before had left 1.5–2.5 Msun unfinished after 33–42 hours

### After stage 5: held against nine other codes, and run again

2026-12-24. Gathering works to check the model against ([references.md](references.md)) brought four errors to light, and mending
them a fifth. The calibration on the Sun had hidden the first four. How each was found: [numerics.md](numerics.md).

- **The CNO cycle** took all of the carbon, nitrogen and oxygen from the start, at a rate of ¹⁴N(p,γ)¹⁵O twice what is measured
  now. It runs on the carbon and nitrogen now, at the rate of Solar fusion III, and the oxygen joins by ¹⁶O(p,γ)¹⁷F. In the Sun
  it makes 0.5% of the light, not 2.5%
- **The photosphere** took its own κ for that of the whole atmosphere above it, and its pressure came out 1.6 times too low in
  the Sun. The atmosphere is integrated now
- **κ between the tables** in Z was interpolated by its logarithm, 2.7% too low at the base of the solar convective zone. κ
  itself is, now
- **The exchange energy of the electrons** was missing from the equation of state. Those of like spin keep apart, which takes
  0.3% off the pressure in the center of the Sun. It is in now, for any degeneracy and for fast electrons too, within 0.1% of
  its integral over all pairs of them; and the pressure agrees with that of OPAL to 0.1%
- **The surface of a giant** in balance at all times runs away within hours when the steps are that short, as at the peak of a
  helium flash. 0.9 Msun had always failed there; with the photosphere mended, so did the Sun and 1.2 Msun. From then on a layer
  gave off its heat no faster than in the time it would take to fall (and since the next day it still owes the rest)

A star of 1 Msun with the physics that nine codes were given (Silva Aguirre et al. 2020) had been 120–180 K too hot as a giant
of 7 R☉. Now it is one of them, the coolest and faintest, at 4685 K and 21.2 L☉.

The Sun, calibrated anew, before and since:

| | before | since | Bahcall et al. (2001), without settling |
|---|---|---|---|
| Y₀, α | 0.2657, 1.93 | 0.2652, 1.66 | 0.2656, – |
| the center: T, ρ, X | 15.47 MK, 149.2, 0.352 | 15.41 MK, 148.9, 0.368 | 15.45 MK, 148.6, 0.365 |
| base of the convective zone | 0.734 R☉ | 0.731 R☉ | 0.726 R☉ |
| light of the CNO cycle | 2.5% | 0.5% | |
| main sequence | 9.31 Gyr | 9.65 Gyr | |

Its life, in the run of that day:

| | when | L, L☉ | R | Teff, K | mass, Msun | surface X |
|---|---|---|---|---|---|---|
| end of the main sequence | 9.65 Gyr | 1.70 | 1.30 R☉ | 5790 | 1 | 0.717 |
| tip of the red giant branch | 12.414 Gyr | 2639 | 217 R☉ = 1.01 AU | 2806 | 0.817 | 0.695 |
| red clump (mid helium burning) | 12.485 Gyr | 43.1 | 10.5 R☉ | 4570 | 0.811 | 0.695 |
| at its largest, after the last of its three thermal pulses | 12.576 Gyr | 4017 | 291 R☉ = 1.35 AU | 2696 | 0.659 | 0.695 |
| leaves the AGB (envelope 1% of the star) | 12.577 Gyr | 3605 | 146 R☉ | 3704 | 0.548 | 0.695 |
| 7080 K | 4.6 kyr after | | | 7080 | | |
| nucleus of a planetary nebula | 22.7 kyr after | 1108 | 9.6 R⊕ | 112 324 | 0.544 | 0.695 |
| the last helium flash, 8·10⁵ L☉ in helium | 22.9 kyr after | 386 | | 89 078 | | |
| a giant again | 23.5 kyr after | 5477 | 83 R☉ | 5439 | 0.544 | 0.419 |
| the hottest: the white dwarf begins | 74.4 kyr after | 944 | 6.8 R⊕ | 128 660 | 0.544 | 0.419 |
| 1 L☉ | 3.10 Myr of cooling | 1 | 1.83 R⊕ | 44 396 | | |
| 0.1 L☉ | 15.1 Myr | 0.1 | 1.63 R⊕ | 26 465 | | |
| 10⁻² L☉ (Renedo et al. 2010: 170 Myr) | 163 Myr | 0.01 | 1.52 R⊕ | 15 422 | | |
| 10⁻³ L☉ (Renedo et al. 2010: 800 Myr): the end, at 13.401 Gyr | 825 Myr | 0.001 | 1.46 R⊕ | 8838 | 0.544 | 0.419 |

The tracks of that day (MB16: the models of Miller Bertolami for 1, 1.25, 1.5, 2, 3 and 4 Msun; a late flash by where helium
outshines the star):

| M, Msun | end | at | left, Msun | Cummings | MB16 | to 7080 K | MB16 | to the hottest | MB16 | hottest, K | late flash | to 10⁻² / 10⁻³ L☉ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.8 | age limit | 20 Gyr | | | | | | | | | | |
| 0.9 | white dwarf | 18.7 Gyr | 0.534 | 0.561 | | 9.5 kyr | | 33 kyr | | 105 400 | at 101 000 K, back to 9600 K, then 118 300 K | 160 / 810 Myr |
| 1 | white dwarf | 12.9 Gyr | 0.544 | 0.569 | 0.528 | 3.9 kyr | 9.1 kyr | 7.6 kyr | 24.9 kyr | 72 700 | at 63 000 K, loop to 4500 K, then 109 800 K | 150 / 759 Myr |
| 1.2 | white dwarf | 7.43 Gyr | 0.562 | 0.585 | 0.562 | 2.2 kyr | 4.1 kyr | 11.0 kyr | 6.0 kyr | 132 600 | none | 175 / 893 Myr |
| 1.5 | white dwarf | 3.95 Gyr | 0.578 | 0.609 | 0.576 | 1.1 kyr | 3.4 kyr | 5.9 kyr | 4.5 kyr | 149 000 | none | 170 / 869 Myr |
| 2 | Newton failed | 1.59 Gyr | (core 0.594, envelope 0.45) | 0.649 | 0.580 | | 2.3 kyr | | 2.0 kyr | | | |
| 2.5 | white dwarf | 1.71 Gyr | 0.634 | 0.689 | | 0.26 kyr | | 7.3 kyr | | 198 700 | none | 156 / 865 Myr |
| 3 | white dwarf | 1.37 Gyr | 0.690 | 0.745 | 0.657 | 0.13 kyr | 1.2 kyr | 0.60 kyr | 0.38 kyr | 232 500 | none | 174 / 879 Myr |
| 4 | Newton failed | 215 Myr | 0.840 | 0.899 | 0.833 | 33 yr | 0.59 kyr | 0.10 kyr | 50 yr | 140 900, the end | none | |
| 5 | Newton failed | 120 Myr | (core 0.931, envelope 0.06) | 1.006 | | | | | | | | |
| 7 | time limit | 53.8 Myr | (core 1.193, envelope 0.52) | 1.220 | | | | | | | | |
| 10 | carbon | 26.4 Myr | (helium core 3.05) | | | | | | | | | |
| 15 | carbon | 14.2 Myr | (helium core 4.71) | | | | | | | | | |

- giants are larger and cooler: 1 Msun is 2770 K and 222 R☉ at the tip of the giant branch, before 3050 K and 188 R☉. So the
  winds take more: 0.18 instead of 0.16 Msun from 1 Msun up to its flash, and the white dwarfs of 1–3 Msun come out 0.008–0.014
  Msun lighter, 4–8% below the clusters
- the exchange energy alone, against a run of that morning without it, takes 0.0012 Msun off the cores of 0.9–1.5 Msun at the
  tip of the giant branch and adds 0.003–0.004 to log L, as in Serenelli et al. (2017); at the start it makes 0.6 Msun 2.5%
  brighter, 1 Msun 1.4% and 1.5 Msun 0.8%, and shortens the main sequence of 0.9–1.5 Msun by 1.7–0.5%
- 0.9 Msun goes through its helium flash for the first time, to a white dwarf of 0.534 Msun
- where the envelopes of 2–5 Msun come to lose their balance hangs on when their pulses fall (the heat that the steps lost there
  had its part in it, as was found the next day). In this run 2 Msun has a strong
  one on its last 0.45 Msun: at 9200 L☉ and 560 R☉ the square of the frequency of its fundamental mode, σ², falls through zero,
  at 620 R☉ it is −0.13 GM/R³, and Newton fails, with other steps as well. 5 Msun has one on its last 0.22 Msun and at 0.06
  jumps between 510 and 700 R☉ within weeks. 2.5, 3 and 4 Msun, which stopped there in the run of the morning, get through: 2.5
  Msun over a pulse on its last 0.22 Msun, 4 Msun between two of them, with σ² down to −0.05 on the way
- 4 Msun stops at 140 900 K, 135 years after it left the branch, where its photosphere comes into the iron opacity bump, as 5
  Msun did before
- what hydrogen a white dwarf has left sets how long it cools. Over the 16 white dwarfs of 0.534–0.603 Msun of this run and the
  two before, the time to 10⁻³ L☉ is 761 Myr and 7.1 Myr more for every percent of the light that hydrogen gives between 0.1 and
  10⁻³ L☉, with a scatter of 21 Myr; Renedo et al. (2010), where it gives next to nothing, have 800. So most of what ours took
  longer than theirs is this burning, on layers of 3–14·10⁻⁵ Msun
- the last flash of the Sun and of 0.9 Msun mixes their surfaces down to X = 0.4. In 0.9 Msun cooler convective zones split off
  the top of that of the flash and handed hydrogen down to 37 MK, where Newton failed; they are held back now as well
  ([numerics.md](numerics.md))

### After stage 5: heat that is owed, rates and winds as measured now, and every star to its end

2026-12-25. What the runs of 2026-12-24 had left open: two or three of 2–5 Msun stopped as giants, others each time, 4 and 5
Msun as hot nuclei, and 7 Msun never came to an end; and three things were taken from old works that newer ones had measured.
How the errors were traced: [numerics.md](numerics.md); what the newer works measured: [references.md](references.md) and
[limits.md](limits.md).

- **Heat got lost in short steps.** A layer gave off its heat no faster than in the time of its fall, and what a shorter step left
  over was forgotten: 1.4% of the light of 5 Msun in its last decades, enough for its envelope to jump. Now a layer owes it and
  pays later. 2 Msun went through the pulse that had stopped it from the same state
- **The heat to second order** in the step from the end of the burning of helium on: the next thermal pulse comes 2% off in time,
  not 5%, and the steps between the pulses are half as long
- **The mesh of the giants** floats on into the helium that a strong pulse lifts onto the cliff under the envelope, and what flows
  into the envelope is mixed within the step
- **An envelope that no static model follows** is thrown off, within three falls of the star, from the last calm state before
- **The hottest nuclei**, whose light could hold up more than their outer layers weigh, let it hold 95% of the weight at the most
- **Carbon ignites off the center** in 7 Msun, in its second dredge-up. That was missed, as only the center was looked at
- **Two errors in the mixing**, found as the code was read once more. Where the overshooting of a core that burns helium met
  another convective zone, the cell between them was mixed with both, and helium came out of nothing; without it 2, 2.5 and 3
  Msun burn helium 0.7% and 1.6% longer and 1.7% shorter. And a late helium flash mixed the whole hydrogen layer of a star with
  the helium under it, which is where the surfaces of X = 0.4 above came from; now 0.9 and 1 Msun keep X = 0.68 through it
- **A flash right under the hydrogen** of a young white dwarf leaves that layer unmixed until it is over. Mixed at once, step by
  step, it had left Newton without a solution, as in 2 Msun
- **¹²C(α,γ)¹⁶O** goes by the fit of deBoer et al. (2017) to all its measurements, 1.2–1.3 times slower at the temperatures of
  helium burning than before. The centers of 1–5 Msun keep 16–32% of carbon, not 7–25%
- **The wind on the giant branch** is a third of what it was (Reimers, η = 0.1), as the oscillations of giants with the metals
  of the Sun tell (Li 2025)
- **Convective cores** that burn hydrogen mix on by nothing up to 1.2 Msun, 0.2 H_P from 2 Msun on and in proportion between, as
  eclipsing binaries tell (Claret & Torres 2016, 2019)

The life of the Sun:

| | when | L, L☉ | R | Teff, K | mass, Msun | surface X |
|---|---|---|---|---|---|---|
| end of the main sequence | 9.65 Gyr | 1.70 | 1.30 R☉ | 5790 | 1 | 0.717 |
| tip of the red giant branch | 12.413 Gyr | 2668 | 207 R☉ = 0.96 AU | 2885 | 0.944 | 0.695 |
| red clump (mid helium burning) | 12.481 Gyr | 47.1 | 11.1 R☉ | 4542 | 0.943 | 0.695 |
| at its largest, after the last of its five thermal pulses | 12.570 Gyr | 5819 | 386 R☉ = 1.80 AU | 2564 | 0.702 | 0.695 |
| leaves the AGB (envelope 1% of the star) | 12.570 Gyr | 4056 | 156 R☉ | 3687 | 0.559 | 0.695 |
| 7080 K | 4.6 kyr after | | | 7080 | | |
| the hottest: nucleus of a planetary nebula | 20.0 kyr after | 1186 | 7.8 R⊕ | 126 456 | 0.555 | 0.695 |
| 1 L☉ | 3.04 Myr of cooling | 1 | 1.87 R⊕ | 43 998 | | |
| 0.1 L☉ | 15.9 Myr | 0.1 | 1.65 R⊕ | 26 367 | | |
| 10⁻² L☉ (Renedo et al. 2010: 170 Myr) | 181 Myr | 0.01 | 1.53 R⊕ | 15 401 | | |
| 10⁻³ L☉ (Renedo et al. 2010: 800 Myr): the end, at 13.500 Gyr | 929 Myr | 0.001 | 1.47 R⊕ | 8819 | 0.555 | 0.695 |

The tracks (a late flash by the peak of its helium burning):

| M, Msun | end | at | left, Msun | Cummings | MB16 | to 7080 K | MB16 | to the hottest | MB16 | hottest, K | late flash | to 10⁻² / 10⁻³ L☉ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.8 | age limit | 20 Gyr | | | | | | | | | | |
| 0.9 | white dwarf | 18.8 Gyr | 0.549 | 0.561 | | (0.4 kyr) | | 57 kyr | | 114 800 | as a giant of 3760 K, to 16 100 K and back to 167 R☉ | 182 / 924 Myr |
| 1 | white dwarf | 13.1 Gyr | 0.558 | 0.569 | 0.528 | 9.9 kyr | 9.1 kyr | 22.9 kyr | 24.9 kyr | 118 300 | at 81 000 K, back to 5300 K, then 108 600 K | 179 / 909 Myr |
| 1.2 | white dwarf | 7.12 Gyr | 0.570 | 0.585 | 0.562 | 4.6 kyr | 4.1 kyr | 13.5 kyr | 6.0 kyr | 133 500 | none | 172 / 886 Myr |
| 1.5 | white dwarf | 3.87 Gyr | 0.585 | 0.609 | 0.576 | 2.1 kyr | 3.4 kyr | 7.5 kyr | 4.5 kyr | 146 600 | none | 170 / 869 Myr |
| 2 | white dwarf, to 0.002 L☉ | 2.06 Gyr | 0.598 | 0.649 | 0.580 | 0.77 kyr | 2.3 kyr | 2.8 kyr | 2.0 kyr | 171 200 | at 68 000 K, back to 5600 K, then 176 000 K | 144 Myr / |
| 2.5 | white dwarf, to 0.002 L☉ | 1.33 Gyr | 0.635 | 0.689 | | 0.36 kyr | | 5.2 kyr | | 202 000 | as a giant of 3950 K, one for 340 years more | 151 Myr / |
| 3 | white dwarf | 1.38 Gyr | 0.694 | 0.745 | 0.657 | 0.20 kyr | 1.2 kyr | 0.72 kyr | 0.38 kyr | 227 700 | none | 175 / 896 Myr |
| 4 | white dwarf | 1.24 Gyr | 0.838 | 0.899 | 0.833 | 46 yr | 0.59 kyr | 0.17 kyr | 50 yr | 303 100 | none | 205 / 1029 Myr |
| 5 | white dwarf, 1.76 Msun thrown off | 1.26 Gyr | 0.925 | 1.006 | | | | 59 yr | | 365 700 | none | 229 / 1141 Myr |
| 7 | carbon | 53.7 Myr | (helium core 1.30, C and O 1.09) | 1.220 | | | | | | | | |
| 10 | carbon | 26.4 Myr | (helium core 3.05) | | | | | | | | | |
| 15 | carbon | 14.3 Myr | (helium core 4.71) | | | | | | | | | |

- with the weaker wind 1 Msun loses 0.055 Msun on the giant branch, not 0.18, and comes heavier to the asymptotic one. The Sun goes
  through five pulses there, not three, and grows to 1.80 AU, beyond the orbit that the Earth will have by then (1.42 AU); before
  it stopped short of it, at 1.35 AU. The white dwarfs of the Sun and of 0.9–1.5 Msun come out 0.007–0.015 Msun heavier, 2–4%
  below the clusters
- 2–5 Msun leave 7–8% less than the clusters have, as before: with the superwind as it is, a weaker wind on the giant branch,
  which they hardly climb, changes nothing for them
- 1–1.5 Msun now take 0.6–1.1 of the time of the models of Miller Bertolami from an envelope of 1% to 7080 K, not a third to a
  half. 2, 3 and 4 Msun still take a third, a sixth and a thirteenth of it, as the superwind goes on at full strength until the
  pulsation quickens
- 5 Msun is the one star that has to throw its envelope off. In the bright decades after its thirteenth pulse, at 900 R☉ and 32
  500 L☉ with 1.64 Msun of envelope, its steps were down to hours and failed again and again. From the quiet before that pulse
  1.76 Msun go in 3.2 years. It was taken for an envelope that no static model follows; as was found since, the mesh was at
  fault, and the real limit comes a pulse later, with 1.0 Msun left ([numerics.md](numerics.md))
- 4 Msun goes to its end by its wind alone
- what hydrogen a white dwarf has left sets how long it cools. Over the 21 white dwarfs of 0.534–0.603 Msun of these runs and of
  the three sets before, the time to 10⁻³ L☉ is 761 Myr and 7.3 Myr more for every percent of the light that hydrogen gives
  between 0.1 and 10⁻³ L☉, with a scatter of 19 Myr
- four of the ten that cross to the hot side have a last helium flash after they left the branch, and two of these come out of
  it without the hydrogen of their surfaces. 2 Msun had it as a young white dwarf, 2.5 Msun 35 years after it had left. As
  giants of 100 R☉ and 5600 K their convective envelopes reach down into the helium and carbon under them, and X falls from 0.68
  and 0.67 to 0.011 and 0.005: stars like those of type PG 1159. Cooler than 12 000 K their atmospheres, of 70% helium and
  25–27% carbon, are far beyond the opacity tables (log R = 2.4–2.9, the tables end at 1), and there both tracks end, at 0.002
  L☉
- 1.2 and 1.5 Msun live shorter with less overshooting or none, 4.36 and 2.27 Gyr on the main sequence, not 5.33 and 2.65

### After stage 5: a trial with a fifth of the superwind

2026-12-25/26. With the superwind of Blöcker (1995) at η = 0.1, 2–5 Msun leave white dwarfs 7–8% lighter than those of clusters.
What giants tell, not white dwarfs, speaks for less. With η = 1, as published, the formula ends the branch of two clusters in
the Magellanic Clouds far below their brightest giants (Kamath et al. 2010); reckoned by their recipe, these ask for some
0.01–0.02 if nothing is dredged up, and for less if something is. The numbers of bright giants in the Small Cloud ask for
0.02–0.03 if their dredge-up is shallow and for 0.06–0.07 if it is very deep (Pastorelli et al. 2019), the light of the carbon
stars of the Galaxy for 0.05–0.08 at 2–3 Msun (Huscher et al. 2025). So 1–5 Msun were run once more, from states before the
superwind sets in, with η = 0.02, as Ventura et al. (2018) have it for stars rich in oxygen. The rest was as before but for the
mesh, which was mended on the way in a copy of the code (below). The settings of the repository keep η = 0.1. What to expect had
been estimated before the run: the trends of the pulses with η = 0.1 were carried on to heavier cores, under the weaker wind.

| M, Msun | left with η = 0.1 | expected with 0.02 | left with 0.02 | clusters (Cummings et al. 2018) | within 40 pc (Cunningham et al. 2024) | strong pulses, 0.1 → 0.02 | brightest between pulses, L☉ |
|---|---|---|---|---|---|---|---|
| 1 | 0.558 | – | 0.574 | 0.569 | 0.553 | 2 → 8 | 4000 → 5500 |
| 1.5 | 0.585 | 0.604 | 0.616 | 0.609 | 0.598 | 8 → 13 | 6100 → 7900 |
| 2 | 0.598 | 0.633 | 0.639 | 0.649 | 0.642 | 20 → 29 | 7400 → 10 000 |
| 2.5 | 0.635 | 0.681 | 0.684 | 0.689 | 0.687 | 18 → 30 | 9400 → 12 700 |
| 3 | 0.694 | 0.743 | 0.745 | 0.745 | 0.741 | 14 → 29 | 12 400 → 15 900 |
| 4 | 0.838 | 0.864 | 0.863 | 0.899 | 0.832 | 8 → 28 | 19 200 → 23 300 |
| 5 | 0.925 | 0.955 | 0.950 | 1.006 | 0.906 | 13 → 46 | 25 300 → 31 400 |

Strong pulses are those in which the helium shell gives more than 2·10⁴ L☉, up to where a star throws its envelope off, if it
does.

- **Stars of 2–3 Msun leave white dwarfs as heavy as those observed**, within 2% of both sets, where with η = 0.1 they were 6–8%
  too light. Those of 1 and 1.5 Msun are 1% above the clusters, where they were 2–4% below, and 3–4% above the stars within 40
  pc. 4 and 5 Msun gain 0.025 Msun, less than the observers differ there (0.83–0.94 and 0.91–1.02, from the stars within 40 pc
  to the clusters of Miller et al. 2025). The estimate was right to 0.006 Msun but for 1.5 Msun, whose core grew by 0.012 Msun
  more
- **It is no proof of η = 0.02.** A deeper third dredge-up would make the white dwarfs lighter: against none at all, one that
  takes back up to half of what the core grows by costs 0.01 Msun at 2 Msun and 0.03–0.04 at 2.5–3, and one as deep as that of
  Karakas et al. (2002) 0.05–0.07 at 2.5–3 (read off fig. 3 of Kalirai et al. 2014). Ours, which sets in late, has paid a part
  of that. The line of Cummings et al. rests on no white dwarf between 1.9 and 2.7 Msun. And star counts speak against so weak a
  wind at 3 Msun: in clusters of M31 of 0.3–0.6 Gyr, whose giants are of about that mass, models with η = 0.03 have at least
  twice the giants seen, unless the ages of these clusters are off (Girardi et al. 2020)
- **Giants of known mass agree better.** For 17 giants of open clusters both the mass and the light are known (Marigo et al.
  2022, table 5, without two doubtful members). Take the time that a star of the same mass spends on the pulsing branch, and the
  share of it in which the star is fainter than the giant. For giants met at random this share is spread evenly from 0 to 1,
  with a mean of 0.5. With η = 0.1 the mean is 0.74, 3.5 standard deviations too high, and for seven of them the share is above
  0.9: the stars of the model end too faint. With 0.02 the mean is 0.62, 1.7 deviations too high, and two are above 0.9. That is
  with the parallaxes as measured. With either of the two corrections of their zero point that the paper gives beside it the
  giants are fainter, and η = 0.1 is off by only 1.7 or 2.3 deviations, 0.02 by no more than 0.5. So the test leans to the weak
  wind and does not decide
- **The branch lasts longer**: 0.62, 0.96, 2.5, 1.6, 0.78, 0.19 and 0.19 Myr from the first strong pulse on at 1, 1.5, 2, 2.5,
  3, 4 and 5 Msun; with η = 0.1 it was 0.19, 0.55, 1.9, 1.1, 0.43, 0.05 and 0.07. Models that match the numbers of giants in the
  Large Magellanic Cloud have 1.2, 2.1, 1.6, 0.75, 0.22 and 0.15 Myr from 1.5 Msun on when made for the metals of our stars,
  where their authors expect to revise them (read off fig. 18 of Pastorelli et al. 2020)
- **The measured winds fit neither η.** By the radio lines of carbon monoxide (CO) in their winds, giants that pulsate in
  300–400 days lose 2·10⁻⁷ Msun a year, in 500–600 days 4·10⁻⁶ and in 700–800 days 2·10⁻⁵ (McDonald et al. 2018). At these
  periods the stars of 2–3 Msun of the model lose 2–4·10⁻⁷, 0.8–1.5·10⁻⁶ and 2–3·10⁻⁶ with η = 0.02, and 1–2·10⁻⁶, 3–6·10⁻⁶ and
  0.7–1.3·10⁻⁵ with 0.1. So the weak wind is right at 300–400 days, two to four times too weak at 500–600 and some ten times at
  700–800; the strong one is four to eight times too strong at 300–400 days, about right at 500–700 and two to three times too
  weak at 700–800
- **Carbon comes up** (the third dredge-up). From about the twentieth strong pulse on, the fifteenth at 4 Msun and the thirtieth
  at 5, the envelope eats into the core after each pulse. It takes back a growing share of what the core has grown by since the
  last one: up to 34% at 2 Msun, 38% at 2.5, 50% at 3, 63% at 4 and 75% at 5. With η = 0.1 it never got beyond 18%, as the
  envelope was gone before. Karakas et al. (2002) found the same at 2 Msun, which dredges up 46% without a wind and nothing with
  one; from 3 Msun on their wind made no difference. It is not enough for carbon stars, which have more atoms of carbon than of
  oxygen at their surface: 2 Msun ends with some 0.8 of carbon to one of oxygen, if its first dredge-up has turned a third of
  the old carbon into nitrogen, which the model does not follow
- **Hydrogen burns at the foot of the envelope of 5 Msun** (hot bottom burning), at 55–67 MK between the pulses while the
  envelope shrinks from 3.7 to 3.0 Msun, and makes up to 0.7% of the light of the star. With η = 0.1 the foot got to 18 MK
- **The wind alone does not end the branch.** The pulses grow stronger with the core. In the bright decades after one of them
  2.5 Msun had 0.73 Msun of envelope left, and that lost its stability: σ², the square of the frequency of its fundamental mode,
  fell to −0.2 GM/R³, and the star crept on in steps of a day. The rule of the code did not act, as it counts failed steps and
  there were few. So the star was taken back by hand to the calm before that pulse and made to throw its envelope off, 0.74
  Msun. 1.5, 2 and 3 Msun came through such decades with 0.33, 0.61 and 0.98 Msun left and σ² down to −0.12, −0.17 and −0.11; 2
  and 3 Msun got stuck at the next pulse and threw their last 0.09 and 0.47 Msun off by the rule
- **Two faults of the numerics showed**, as the heavier stars go through two to four times the pulses then and dredge up far
  more ([numerics.md](numerics.md)). 3 and 5 Msun got stuck by a fault of the mesh, with 1.6 and 2.7 Msun of envelope left. With
  it mended in a copy of the code 3 Msun went on and lost its envelope. 4 and 5 Msun got stuck later, with 1.9 and 2.2 Msun
  left, 5 Msun by a fault of the solver, and threw these off. With both faults mended they go over those pulses as well, 5 Msun
  until 1.8 Msun are left on a core of 0.951 Msun, where σ² is down to 0.06 GM/R³, close to a real limit. So the masses that 4
  and 5 Msun leave are the least that they would

## The reports

Each run writes a self-contained `report.html` (SVG charts with hover, light and dark, tables) into its folder under `runs/`,
which is not in the repository; [running.md](running.md) tells how long each run takes and how to draw a report again.

| Report | Draws |
|---|---|
| zero-age main sequence (`npm run zams`) | HR diagram and mass–luminosity against Tout et al.; convective zones by mass; profiles and gradients of 0.3, 1, 3, 10, 30 Msun; the table |
| tracks (`npm run tracks`) | tracks in the HR diagram with the end of the main sequence and the end of each track; isochrones; lifetimes against Hurley et al.; Kippenhahn diagrams by mass in Msun under the mass of the star, until a star leaves the AGB; masses left against Cummings et al. and Miller Bertolami; the crossing against Miller Bertolami; white dwarfs cooling against Renedo et al.; the table |
| the Sun (`npm run sun`) | today against helioseismology and standard solar models; L, R, Teff on the main sequence; hydrogen profiles; the future by the time left with milestones, the track in the HR diagram, a table of milestones; the white dwarf: the crossing, the late flash, the cooling against Renedo et al.; the structure today; the calibration |

## Sources used for checks

- Tout, Pols, Eggleton & Han 1996 (ZAMS fits); Pols et al. 1998; Hurley, Pols & Tout 2000 (main-sequence lifetimes)
- Bahcall et al. 2005 and helioseismology (the Sun today); Sackmann, Boothroyd & Kraemer 1993, "Our Sun. III"
- Bildsten, Paxton, Moore & Macias 2012 (the helium flash in MESA); Cummings et al. 2018 (initial–final mass relation, MIST
  ages: Mf = 0.080 Mi + 0.489 below 2.85 Msun, 0.187 Mi + 0.184 to 3.60, 0.107 Mi + 0.471 to 7.20)
- Miller Bertolami 2016, A&A 588, A25 (post-AGB models, tables 2 and 3: final masses and crossing times; at Z = 0.02 from
  1 Msun a white dwarf of 0.528 Msun, 9.14 kyr from an envelope of 1% of the star to log Teff = 3.85 and 24.9 kyr from there to
  the hottest point; 1.25 Msun: 0.5615, 4.09 and 5.97 kyr; 1.5: 0.576, 3.39, 4.49; 2: 0.580, 2.27, 1.99; 3: 0.657, 1.21, 0.38;
  4: 0.833, 0.59, 0.05)
- Renedo et al. 2010, ApJ 717, 183 (white dwarf cooling, table 2, Z = 0.01, 0.525–0.609 Msun, from the hottest point: log L = −2
  at 0.17 Gyr, −3 at 0.80 Gyr, −4 at ~4.1 Gyr)
- Silva Aguirre et al. 2020 (1 Msun by nine codes: tables C.1 and C.2); Bahcall, Pinsonneault & Basu 2001 (the Sun without
  settling); Rees & Izzard 2024 (what stops the largest giants)
- Physics: Acharya et al. 2025 and Adelberger et al. 2011 (the CNO cycle); Iglesias & Rogers 1996; Ferguson et al. 2005; Hummer
  & Mihalas 1988; Chabrier & Potekhin 1998; Yakovlev & Urpin 1980; Itoh et al. 1996; Caughlan & Fowler 1988 (³He and ⁷Be);
  deBoer et al. 2017 (¹²C(α,γ)¹⁶O); Li 2025 (the wind of giants); Claret & Torres 2016, 2019 (overshooting); Kippenhahn, Weigert
  & Weiss 2012; Reimers 1975; Blöcker 1995; Paxton et al. 2013 (MLT++)
