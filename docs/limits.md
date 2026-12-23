# Limits

Every limit of the model that we know of, with four answers to each: how much it keeps the model from being realistic, how hard it
would be to lift, what lifting it would do to the cost of a run, and whether it can wait — and if it can, what to keep doing now so
that it still can be lifted later. After them, where the model and the observations or other models disagree, and why. Kept up to
date at the end of every stage; the readme's paragraphs on what is missing are the short form of this page.

Realism and effort are rated low, medium or high; the effort counts days of work, tests included. Status: *open*, *in work*, *done*
(with the stage), *by design* (a choice of the model, lifted by a later stage or by another model), *accepted* (out of reach or not
worth it).

## Stage 1: the gas and the static star

| Limit | Realism | Effort | Cost of a run | Can wait? | Status |
|---|---|---|---|---|---|
| The pressure and the energy of the gas do not come from one free energy: the occupation probabilities and the Coulomb energy act on them but not on the balance of ionization. The Maxwell relation is off by 2·10⁻⁵ of u in the median, by 2% in the ionization zones of dense envelopes | low: it falsifies the heat of shells passing through those zones; the energy of a step still adds up to 10⁻⁶ of the light on the main sequence and 3·10⁻⁴ on the AGB | medium-high: a free energy minimized for the ionization, or published tables | tables would be faster | yes: the equation of state is pluggable, all it gives is P, u and three derivatives | open |
| Carbon, oxygen and metals counted fully ionized | low in stars, where hydrogen gives the electrons as long as anything is neutral; medium for cool envelopes without hydrogen | medium | a longer ionization balance, +10% | yes | open |
| No molecules, and envelopes denser than the opacity tables (log R up to 2.8 against 1) | high below 0.5 Msun: L is 0.3–0.9 of Tout et al.; none above 0.6 | medium-high: H₂ in the ionization balance, opacities to higher densities, model atmospheres | none | yes, until red dwarfs are wanted | open |
| The photosphere of a grey atmosphere (Eddington) | low for the Sun, whose calibrated mixing length absorbs it; medium for red dwarfs and white dwarfs cooler than ~6000 K | medium: another T(τ), or tables of model atmospheres | none | yes: `physics.photosphere` is all there is to change | open |
| Burning by formulas: ³He at its equilibrium, the CNO cycle as one rate on 0.7 of the metals | low: the outer core of the Sun; C, N and O at the surface after a dredge-up are not followed; above 10⁸ K the cycle should be held by its β-decays | medium: a network of 8–10 species | +20–50% a step | yes; needed before carbon burning | open |

## Stage 2: the main sequence and the Sun

| Limit | Realism | Effort | Cost of a run | Can wait? | Status |
|---|---|---|---|---|---|
| Helium and metals do not settle | medium for the Sun: the base of its convective zone 0.734 R☉ against 0.713, helium at the surface 0.266 against 0.2485, the center 15.5 MK against 15.7, radial oscillations up to 0.4% off | medium: diffusion (Thoul, Bahcall & Loeb 1994) as an implicit step over the composition | +10% | yes; the same diffusion makes the pure surfaces of white dwarfs | open |
| Convective cores overshoot by 0.2 H_P at every mass, a value first taken for the lifetimes of Hurley et al. (2000) | medium at 1.2–2 Msun: eclipsing binaries want no overshooting at 1.2 Msun, rising to about 0.2 H_P at 2 Msun and no further up to 4.4 (Claret & Torres 2016); above 2 Msun they support the value used | low: a ramp with the mass | none | yes, but every track of 1.2–2 Msun changes | open |
| No rotation and no magnetic field | low for slow rotators; medium-high for massive stars, which it mixes | high | ×2 or more | yes | by design |
| Convection by Schwarzschild's criterion, no semiconvection | low-medium: the loops of helium burning, the layers over the cores of massive stars | medium | none | yes | open |

## Stage 3: red giants

| Limit | Realism | Effort | Cost of a run | Can wait? | Status |
|---|---|---|---|---|---|
| The energy that the changed composition itself takes or gives (fewer particles, as four protons make one nucleus) is left out of ε_grav | low: 3·10⁻⁴ of the light on the main sequence, 2·10⁻³ on the AGB | low: one more term in the first law | none | yes | open |
| Electron conduction by a formula (Yakovlev & Urpin 1980) | low-medium: the temperature of degenerate cores, so the core mass at the helium flash, and the cooling of white dwarfs | low: the tables of Cassisi et al. (2007) | none | until white dwarfs are done more carefully | open |
| Neutrinos of the plasma only | none up to helium burning; high later, when pairs, photons and bremsstrahlung take over | low: more fits of Itoh et al. (1996) | none | until carbon burning | open |

## Stage 4: after the helium flash

| Limit | Realism | Effort | Cost of a run | Can wait? | Status |
|---|---|---|---|---|---|
| Winds by recipes (Reimers η = 0.3, Blöcker η = 0.1) | medium: they decide the masses left and the last pulses; no theory of these winds does better yet | — | none | yes | accepted |
| No third dredge-up: nothing mixes beyond the edges of the convective zones of the pulses | medium: no carbon stars, and cores that grow too smoothly on the AGB | medium: overshooting that falls off exponentially, opacities for more carbon than oxygen | more cells in the pulses | yes | open |
| 3–7 Msun stop on the AGB with 0.4–1.5 Msun of envelope left (problem 1 of [roadmap.md](roadmap.md)) | high: no white dwarfs from above 2.5 Msun, only the cores they would come from | high, the cause known only in part | | yes | open |
| 0.9 Msun fails at the peak of its flash (problem 2 there) | low: it comes at 17.9 Gyr | unknown | | yes | open |

## Stage 5: past the AGB

| Limit | Realism | Effort | Cost of a run | Can wait? | Status |
|---|---|---|---|---|---|
| 1.5–2.5 Msun stall as they cross (problem 0 of [roadmap.md](roadmap.md)). Up to 61% of their light was an error of the model, heat out of nothing in shells squeezed within a step, which swelled their envelopes; it is corrected. What is left: Newton fails at the cliff at the base of the envelope, and the changes of the mesh there are part of it | high: no planetary nebulae and no white dwarfs from this range | medium: the mesh at the cliff; high if it takes the physics that keeps real envelopes from inflating (problem 0b) | once through, those tracks would end in hours | no, if the masses between 1.5 and 2.5 Msun matter | in work |
| A star in hydrostatic balance at all times | high while it pulsates, loses its envelope or stands at the Eddington limit; none elsewhere | high: hydrodynamics, another model | | yes | by design |
| The superwind fades by a formula for the pulsation period made for stars held up by gas pressure (Ostlie & Cox 1986) | low-medium: it sets when the superwind ends | low: the period of the model itself, an eigenvalue problem of a few milliseconds a step (`oscillations.js`) | +5% on the AGB | yes: Blöcker's limits of 100 and 50 days belong to that formula and would need thought | open |
| A late flash takes in no hydrogen (problem 3) | medium: born-again stars stay rich in hydrogen here, while the real ones lose it | medium-high: mixing at a finite speed, coupled with the burning | shorter steps in the flash | yes | open |
| White dwarfs do not crystallize, and carbon and oxygen do not separate | low down to 10⁻³ L☉, high below: it delays the cooling by up to billions of years | medium | none | until white dwarfs are followed further | open |

## The code

| Limit | Realism | Effort | Cost of a run | Can wait? | Status |
|---|---|---|---|---|---|
| A star is one thread, a step after a step | none | medium: the 12 calls of a Jacobian spread over threads, ×2–3 for a star that runs alone | none in all when there are more stars than cores | yes | open |
| The Jacobian by finite differences: 12 more calls of the equations an iteration, two thirds of a step | none | medium-high: derivatives of the opacity, the burning and the convection by formulas (the equation of state has them) | half | yes | open |
| No GPU: WebGPU computes in single precision, 5·10⁸ times coarser than the double precision whose last digits already make the heat of a step of hours uncertain by a millionth of the light; and a star has a thousand cells, one step after another | none | — | — | — | accepted; a GPU would fit a box of an envelope in 2D or 3D, another model |

## Where the model and others disagree

A mismatch is explained first and never tuned away: the other side may be the one in error. *Explained* means that a test or a
published statement supports the reason given.

| What | Here | Elsewhere | Why | Status |
|---|---|---|---|---|
| Main-sequence lifetimes below 1.1 Msun | 0.82–0.85 of theirs | Hurley et al. (2000) | One of definition: for stars without a hook they end the main sequence at 0.95 of the time to the base of the giant branch, long after the center has run out of hydrogen, where it ends here. To the base of the giant branch (their definition: 2/5 of the envelope convective) the times are 0.97, 0.98, 1.01, 1.03, 1.06, 1.05, 1.03, 1.01 of theirs at 0.9, 1, 1.2, 1.5, 2, 3, 4, 5 Msun | explained |
| The zero-age Sun 5% brighter | 0.730 L☉ | 0.698 (Tout et al. 1996); 0.71–0.74 (the Geneva and Padova tracks) | Models differ as much among themselves | accepted |
| The convective zone of the Sun shallower, its center cooler | 0.734 R☉, 15.5 MK | 0.713 R☉ (helioseismology), 15.7 MK (standard solar models) | No settling of helium, which deepens the zone by 0.01–0.02 R☉ in published models; the rest not traced | partly explained |
| Radial oscillations of the Sun | 0.2–0.4% low at n = 6–15, up to 0.3% high by n = 25 | Broomhall et al. (2009, BiSON) | Low where the missing settling lowers the speed of sound inside; high at high n like any model whose thin top layers stand still and convect by the mixing length | partly explained |
| Masses left by 1–3 Msun | 2–7% lower | the white dwarfs of clusters (Cummings et al. 2018) | The winds on the AGB; the models of Miller Bertolami (2016) lie 1–6% lower still | open: runs with weaker winds would tell how much they decide |
| A star that has left the AGB reaches 7080 K sooner | 1.9 and 0.5 kyr (1 and 1.2 Msun) in the reference runs, 5.2 kyr for 1 Msun in a run since | 9.1 and 4.1 kyr from 1 and 1.25 Msun (Miller Bertolami 2016) | In part an error of the reference runs: heat out of nothing in long steps raised L by a quarter to a third there, and the wind with it ([numerics.md](numerics.md)). The rest probably the superwind, still blowing at full strength at an envelope of 1%, where the period is some 220 days | open: a rerun after the correction, and a run without wind from there on, for the time the burning alone needs |
| Every white dwarf goes through a late helium flash | the Sun, 1 and 1.2 Msun | about a fifth of the stars past the AGB (Blöcker 2001) | Three stars are few, and where in its cycle of pulses a star leaves the AGB hangs on the wind; when the flash comes hangs on less than that: 1 Msun had it at 64 000, 92 000 and 70 000 K in three runs, the last two with the same physics and only the steps taken otherwise | open: a dozen runs with the wind changed by a few percent give the share |
| Hydrogen still makes 18–28% of the light of a cool white dwarf | 10⁻²–10⁻³ L☉, layers of 6–11·10⁻⁵ Msun | not compared yet | It may be why the cooling to 10⁻³ L☉ takes 7–9% longer than in Renedo et al. (2010); 1.2 Msun, whose layer is ten times thinner, cools 3% faster than theirs | open |
| The pulsation period of giants | adiabatic fundamental mode of the model: 1.06 of the formula for a red giant, 1.2–1.4 at the tip of the AGB, 1.5–1.6 past it | the formula of Ostlie & Cox (1986) | Radiation pressure: the ratio grows as the gas pressure falls from 0.74 to 0.01 of the total at the thinnest, and with it Γ₁ toward 4/3, where a star hardly springs back. Adiabatic motion is itself a rough guess in such envelopes | explained |
