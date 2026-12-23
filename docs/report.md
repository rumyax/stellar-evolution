# Work report

**Status, 2026-12-23.** Stages 0–5 are done; after stage 5 the winds past the asymptotic giant branch (AGB) were renewed and every
track run again (below). A star is followed from its zero-age main sequence through the main sequence, the red giant branch, the
helium flash and its subflashes, core helium burning and the AGB with its thermal pulses and winds; past the tip of that branch
it crosses to the hot side as the nucleus of a planetary nebula, may go through a very late thermal pulse and a born-again loop,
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
| 1 | 2026-12-18 | static zero-age main sequence; OPAL + Ferguson opacities, Saha EOS, MLT | 2–30 Msun within −3…+2% in L of Tout et al. (1996) |
| 2 | 2026-12-18 | main-sequence evolution, tracks, isochrones, Kippenhahn diagrams, the calibrated Sun | Sun at 4.57 Gyr: Tc 15.5 MK, ρc 149, Xc 0.35 |
| 3 | 2026-12-18/19 | degenerate electrons, conduction, neutrinos, helium burning, pp branches, overshooting; red giants to the flash | flash at cores of 0.466–0.471 Msun, off-center |
| 4 | 2026-12-19 | the flash followed, helium burning, AGB with thermal pulses, winds | masses left 2–7% below the white dwarfs of clusters |
| 5 | 2026-12-19/20 | past the AGB tip: the planetary nebula nucleus, a late thermal pulse, the cooling white dwarf | the Sun's white dwarf cools to 10⁻² and 10⁻³ L☉ within 4% of Renedo et al. |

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
- convection by the mixing length theory, α = 2

Against Tout et al. (1996), with the microphysics as it is now (stage 3 added degenerate electrons and the pp branches):

| Masses | L | R | Notes |
|---|---|---|---|
| 2–30 Msun | −3…+2% | −1…+7% | convective cores of 20% of the mass at 3 Msun, 32% at 10, 55% at 30; thin convective layers of H and He ionization and of the iron bump (8–21 Msun) |
| 0.6–1.6 Msun | −1…+7% | −1…+3% | Sun: L 0.73 (Tout 0.70; Geneva 0.71, Padova 0.74), R 0.89, Teff 5650 K, Tc 13.5 MK, envelope from 0.73 R; convective core from 1.06 Msun |
| 0.3–0.5 Msun | 0.3–0.9 of Tout's | +5…+20% | red dwarf envelopes are denser than the opacity tables (log R up to 2.8 against 1); need H₂ and model atmospheres |

With formulas only, the Sun had L = 0.42 and R = 1.10; with the stage-1 tables but pp I only and classical electrons, L = 0.79.

## Stage 2: the main sequence and the Sun

A step burns hydrogen at the start-of-step rates (integrated exactly, ε_pp ∝ X², ε_CNO ∝ X), mixes convective zones, and solves
the structure with ε_grav. `npm run tracks` gave tracks, isochrones and Kippenhahn diagrams; `npm run sun` finds Y₀ and α by
Newton's method on three stars at a time so that 1 Msun has L☉ and R☉ at 4.57 Gyr (Z/X = 0.0245).

Main-sequence lifetimes against the fits of Hurley et al. (2000):

| | 0.6–1.5 Msun | 2–15 Msun | 20–30 Msun |
|---|---|---|---|
| stage 2 (no overshoot, pp I) | 0.74–0.80 | 0.83–0.91 | 0.95–0.98 |
| now (overshoot 0.2 H_P, pp branches) | 0.82–0.85 below 1.1 Msun; 1.01–1.04 at 1.2–1.5 | 1.00–1.06 | not run |

Below 1.1 Msun the difference is one of definition: Hurley et al. end the main sequence of such stars at 0.95 of the time to the
base of the giant branch, this model where the center runs out of hydrogen ([limits.md](limits.md)).

The Sun, as calibrated now (stage-2 values in brackets):

| at 4.57 Gyr | model | the Sun |
|---|---|---|
| Y₀, α | 0.266, 1.94 (0.254, 2.03) | Y₀ ≈ 0.27 (standard solar models) |
| base of the convective zone | 0.734 R☉ (0.723) | 0.713 ± 0.001 (helioseismology; 0.72–0.73 without settling) |
| surface helium | 0.266 | 0.2485 ± 0.0035 (no settling here) |
| center T, ρ, X | 15.5 MK, 149 g/cm³, 0.35 (15.4, 148, 0.39) | ≈ 15.7 MK, 150, 0.34 |
| L at the ZAMS / today | 0.73 | ≈ 0.70 |
| main sequence | 9.3 Gyr (9.4) | ≈ 10 Gyr |

## Stage 3: red giants and the helium flash

Physics added: relativistic Fermi–Dirac electrons (a table, `data/electrons.bin`), the Coulomb energy of Chabrier & Potekhin
(1998), electron conduction (Yakovlev & Urpin 1980), plasma neutrinos (Itoh et al. 1996), the triple alpha and ¹²C(α,γ)¹⁶O
with screening, H/He/C/O by cell, the pp chain by its branches with ³He in equilibrium, overshooting of convective cores
(0.2 H_P, chosen against Hurley's lifetimes). Numerics: the first-law ε_grav, Heun's method for the burning, a local mesh
(split/merge), a step limited by the width of the burning shell, Newton started from the last step extrapolated. Details and
the problems behind each in [numerics.md](numerics.md).

Convergence on the red giant branch (1 Msun, continued from 300 L☉; Mc the helium core, Tmax the hottest point):

| run | steps to 900 L☉ | Mc at 900 L☉ | Tc | Tmax |
|---|---|---|---|---|
| reference: mesh refitted every 10 steps, core steps 10⁻⁴ Msun | 726 | 0.3761 | 53.82 MK | 58.31 MK |
| the defaults (local mesh, a quarter of the shell a step) | 709 | 0.3760 | 53.68 | 58.23 |
| half the steps (`shellStep` 0.5) | 358 | 0.3751 | 53.54 | 57.42 |
| 400 cells | — | stalled: the shell stopped growing, the run failed | | |

Results without winds (X = 0.70, Z = 0.02):

- 0.9–1.5 Msun flash at cores of 0.466–0.471 Msun, at 2630–2800 L☉, R 150–190 R☉, Teff 3100–3350 K. Helium ignites 0.19 Msun
  out from the center at 98 MK while neutrinos keep the center at 77 MK, ρc = 9×10⁵ g/cm³, η = 20. Detailed models: ~0.47 Msun
- the Sun (calibrated) flashes at 12.33 Gyr with a core of 0.474 Msun: 2795 L☉, 179 R☉ = 0.83 AU, 3141 K
- 2 Msun ignites helium at the center of a barely degenerate core (η = 4) of 0.32 Msun at 106 L☉
- 2.5–7 Msun burn helium for 14–29% of their main-sequence time and leave C/O cores of 0.18–0.73 Msun, 15–27% carbon
- the pp chain in the Sun today: 13% of the chains through ⁷Be, 0.015% through ⁸B (standard solar models: 15%, 0.02%)
- 10 and 15 Msun stopped on their way to red supergiants (Teff 5400–6500 K); see [numerics.md](numerics.md)

## Stage 4: after the helium flash

Added: the flash followed with steps down to hours, the subflashes, core helium burning, the AGB and its thermal pulses; winds
(Reimers η = 0.3 past the main sequence, Blöcker η = 0.1 on the AGB with a degenerate core), taken off the envelope as a whole;
tracks end at the tip of the AGB (envelope down to a tenth of the core) or, for massive stars, at 600 MK in the center.

The Sun (with its wind):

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
- every white dwarf of this stage (the Sun, 1 and 1.2 Msun) goes through a late helium flash and a born-again loop; about a fifth
  of real post-AGB stars do (Blöcker 2001)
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
  and 1.2 Msun as they left the branch ([numerics.md](numerics.md)). It is corrected; the numbers above and in the readme are of
  runs made before. Those that will change: the times to 7080 K, and how far 1.5–2.5 Msun get. 1 Msun run again (halving instead
  of continuation where that is quicker, which avoids most of the error) leaves the same white dwarf of 0.558 Msun and cools as
  before, to 10⁻² and 10⁻³ L☉ in 166 and 856 Myr, but takes 5.2 kyr to 7080 K instead of 1.9, and has its late helium flash at 70
  000 K instead of 92 000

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
- Physics: Iglesias & Rogers 1996; Ferguson et al. 2005; Hummer & Mihalas 1988; Chabrier & Potekhin 1998; Yakovlev & Urpin 1980;
  Itoh et al. 1996; Caughlan & Fowler 1988; Kippenhahn, Weigert & Weiss 2012; Reimers 1975; Blöcker 1995; Paxton et al. 2013
  (MLT++)
