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
| The pressure and the energy of the gas do not come from one free energy: the occupation probabilities, the Coulomb and the exchange energy act on them but not on the balance of ionization. The Maxwell relation is off by 2·10⁻⁵ of u in the median, by 2% in the ionization zones of dense envelopes | low: it falsifies the heat of shells passing through those zones; the energy of a step still adds up to 10⁻⁶ of the light on the main sequence and 3·10⁻⁴ on the AGB | medium-high: a free energy minimized for the ionization, or published tables | tables would be faster | yes: the equation of state is pluggable, all it gives is P, u and three derivatives | open |
| Carbon, oxygen and metals counted fully ionized | low in stars, where hydrogen gives the electrons as long as anything is neutral; medium for cool envelopes without hydrogen | medium | a longer ionization balance, +10% | yes | open |
| No molecules, and envelopes denser than the opacity tables (log R up to 2.8 against 1) | high below 0.5 Msun: L is 0.3–0.8 of Tout et al.; none above 0.6 | medium-high: H₂ in the ionization balance, opacities to higher densities, model atmospheres | none | yes, until red dwarfs are wanted | open |
| No exchange energy of the electrons: the pressure in the center of the Sun came out 0.20–0.29% above that of OPAL | was low-medium: low-mass stars 2–3% too faint, cool giants some 30 K too cool against nine other codes | | +10% a step | | done on 2026-12-24 ([numerics.md](numerics.md), What other codes found wrong here) |
| The photosphere of a grey atmosphere (Eddington) | low for the Sun, whose calibrated mixing length absorbs it; medium for red dwarfs and white dwarfs cooler than ~6000 K | medium: another T(τ), or tables of model atmospheres | none | yes: `physics.photosphere` is all there is to change | open |
| Burning by formulas: ³He at its equilibrium, the CNO cycle at the pace of its nitrogen, its carbon and nitrogen counted as one | low: the outer core of the Sun; C, N and O at the surface after a dredge-up are not followed; above 10⁸ K the cycle should be held by its β-decays | medium: a network of 8–10 species | +20–50% a step | yes; needed before carbon burning | open |

## Stage 2: the main sequence and the Sun

| Limit | Realism | Effort | Cost of a run | Can wait? | Status |
|---|---|---|---|---|---|
| Helium and metals do not settle | medium for the Sun: the base of its convective zone 0.731 R☉ against 0.713, helium at the surface 0.265 against 0.2485, the center 15.4 MK against 15.7, radial oscillations up to 0.5% off | medium: diffusion (Thoul, Bahcall & Loeb 1994) as an implicit step over the composition | +10% | yes; the same diffusion makes the pure surfaces of white dwarfs | open |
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
| The thermal pulses hang on the lengths of the steps, as the heat of the shells is first order in them and a step between pulses is up to a tenth of their period: they come 5–6% too soon, and the first six or so of a star are weaker, stronger or one or two fewer than with shorter steps (table in [numerics.md](numerics.md), The first thermal pulses) | low from 2 Msun on, where many pulses follow; medium for 1–1.5 Msun, which have only a few: whether and when they have a last flash, and up to 0.003 Msun of the white dwarf | low-medium: the heat to second order, tried and ready to go in (problem 5 of [roadmap.md](roadmap.md)) | ×1.2–2 on the AGB, for shorter steps between the pulses | no: the next to do | open |
| No third dredge-up: nothing mixes beyond the edges of the convective zones of the pulses | medium: no carbon stars, and cores that grow too smoothly on the AGB | medium: overshooting that falls off exponentially, opacities for more carbon than oxygen | more cells in the pulses | yes | open |
| 3–7 Msun stopped on the AGB with 0.4–1.5 Msun of envelope left: Newton failed at the same cliff that held 1.5–2.5 Msun further on, for want of a mesh and then of digits | was high: no white dwarfs from above 2.5 Msun | | | | done after stage 5: the mesh floats ([numerics.md](numerics.md)); what holds 3 and 4 Msun now is the next row |
| Of 2–5 Msun, two or three stop on the branch with 0.06–0.64 Msun of envelope left, in the bright decades after a thermal pulse, at 560–750 R☉: 2 and 5 Msun in the last run, 2.5, 3 and 4 Msun in the one before. The square of the frequency of the fundamental mode falls through zero, and an envelope in balance is no longer stable, or it jumps between two states within weeks. By the energy that recombining hydrogen gives off, other codes stop there as well (Rees & Izzard 2024) | medium: their cores are settled; how such envelopes end, thrown off at once or in the wind, is open, and with it the white dwarfs of those stars | high: hydrodynamics; low: to strip the envelope there and go on with the nucleus | none | yes | open; which stars it catches hangs on when their pulses fall |
| 0.9 Msun failed at the peak of its helium flash, and with the photosphere mended so did 1.2 Msun and the Sun: the surface of a giant in balance at all times runs away in steps of hours | was high: no white dwarf of the Sun | | | | done on 2026-12-24: a layer gives off its heat no faster than in its free-fall time ([numerics.md](numerics.md), The helium flash) |

## Stage 5: past the AGB

| Limit | Realism | Effort | Cost of a run | Can wait? | Status |
|---|---|---|---|---|---|
| 1.5–2.5 Msun stalled as they crossed to the hot side: Newton failed at the cliff between the burning shells and the envelope, down which the mass shells had to fall one after the other | was high: no planetary nebulae and no white dwarfs from this range | | they take less than an hour | | done after stage 5: the mesh floats above the shells ([numerics.md](numerics.md)) |
| 4 and 5 Msun end as they get hot, at 136 000–141 000 K (problem 1 of [roadmap.md](roadmap.md)): the photosphere comes into the opacity bump of iron, where at 15 000–18 000 L☉ radiation pushes harder than gravity pulls, and a static atmosphere has no answer | low for the mass it leaves, which is known by then; high for the hottest decades of such nuclei and for white dwarfs above 0.7 Msun | medium: an atmosphere extended by a wind as the outer boundary, or stepping over those decades | none | yes, until heavy white dwarfs are wanted | open |
| 7 Msun crawls from 0.8 Msun of envelope on, at steps of days, and the run is ended at 0.5: with so little gas pressure Newton's corrections hardly fall below the noise of the last digits, which counts as failure (problem 4 of [roadmap.md](roadmap.md)) | low: the core, 1.193 Msun, is settled by then | low: accept corrections that no longer fall | less: 18 times faster there | no: with the second-order heat | open |
| Near the end of the branch 3–7 Msun hold their envelopes up almost by radiation alone: the gas pressure falls to 0.5% of the whole at 4 Msun and 0.2% at 5 | medium: whether real envelopes swell so far, or leave in one go, a static model cannot tell | high: turbulent pressure, porosity or hydrodynamics (problem 0b of [roadmap.md](roadmap.md)) | | yes | open |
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
| Main-sequence lifetimes below 1.1 Msun | 0.84–0.88 of theirs | Hurley et al. (2000) | One of definition: for stars without a hook they end the main sequence at 0.95 of the time to the base of the giant branch, long after the center has run out of hydrogen, where it ends here. To the base of the giant branch (their definition: 2/5 of the envelope convective) the times are 0.96, 0.97, 0.98, 0.97, 0.99, 0.99, 0.98, 0.96 of theirs at 0.9, 1, 1.2, 1.5, 2, 3, 4, 5 Msun | explained |
| The zero-age Sun 6% brighter | 0.739 L☉ | 0.698 (Tout et al. 1996); 0.71–0.74 (the Geneva and Padova tracks) | Models differ as much among themselves | accepted |
| Zero-age stars of 2–30 Msun smaller, the more so the heavier | 3% at 2 Msun, 4% at 5, 7% at 15, 11% at 30; L 3–5% higher | Tout et al. (1996), fits to the models of Pols et al. (1998) | Their CNO cycle has the rate of ¹⁴N(p,γ) of before 2004, twice as fast. With it (`nitrogen: 3.2`) the radii are 0.2% above theirs at 5 Msun, 3% below at 15 and 7% at 30: that rest not traced | explained up to 10 Msun |
| 1 Msun with the physics of nine other codes at the faint and cool edge of their spread | the main sequence ends at 1.650 L☉, 9.13 Gyr; 4685 K and 21.2 L☉ at 7 R☉ | 1.645–1.738 L☉, 8.89–9.24 Gyr; 4685–4742 K, 21.2–22.2 L☉ (Silva Aguirre et al. 2020) | The codes differ by as much among themselves; ours by the pressure perhaps, 0.02–0.10% below that of OPAL in the center of the Sun | accepted |
| The convective zone of the Sun shallower, its center cooler | 0.731 R☉, 15.4 MK | 0.713 R☉ (helioseismology), 15.7 MK (standard solar models) | No settling of helium and metals: without it the model of Bahcall et al. (2001) has the same center, 15.45 MK, and a zone from 0.726 R☉; the other 0.005 not traced | partly explained |
| Radial oscillations of the Sun | 0.2–0.3% low at n = 6–15, up to 0.5% high by n = 25 | Broomhall et al. (2009, BiSON) | Low where the missing settling lowers the speed of sound inside; high at high n like any model whose thin top layers stand still and convect by the mixing length | partly explained |
| Masses left by 1–5 Msun | 4–8% lower | the white dwarfs of clusters (Cummings et al. 2018) | The winds on the AGB; the models of Miller Bertolami (2016) lie 0–5% lower still | open: runs with weaker winds would tell how much they decide |
| A star that has left the AGB reaches 7080 K sooner | 3.9, 2.2, 1.1 and 0.13 kyr from 1, 1.2, 1.5 and 3 Msun | 9.1, 4.1, 3.4 and 1.2 kyr (Miller Bertolami 2016) | Probably the superwind, still blowing at full strength at an envelope of 1%, where the period is some 200 days. From 7080 K to the hottest point, where it has died, 1.2, 1.5 and 3 Msun take longer, 11.0, 5.9 and 0.60 kyr against 6.0, 4.5 and 0.38: where in its cycle of pulses the star leaves decides much of that | open: a run without wind from an envelope of 1% on, for the time the burning alone needs |
| How many white dwarfs go through a late helium flash | 3 of 8 (the Sun, 0.9 and 1 Msun) | about a fifth of the stars past the AGB (Blöcker 2001) | Where in its cycle of pulses a star leaves the AGB decides it, and that hangs on the wind and, from run to run, on the steps: before it was 0.9, 1 and 1.2 Msun, and on 2026-12-23 1.2 and 1.5 | explained as far as eight stars can tell; a dozen runs with the wind changed by a few percent would give the share |
| Hydrogen still makes 7–26% of the light of a cool white dwarf (the Sun and 0.9–1.5 Msun; 5% from 3 Msun, none from 2.5; up to 35% in the run before) | at 10⁻³ L☉, on layers of 2–8·10⁻⁵ Msun | all but nothing from progenitors of Z = 0.01, on 8·10⁻⁵ Msun (Renedo et al. 2010) | Not known; no hydrogen settles or diffuses here. It is why ours cool longer: over 16 white dwarfs of 0.534–0.603 Msun the time to 10⁻³ L☉ is 761 Myr and 7.1 Myr more for each percent of the light from hydrogen between 0.1 and 10⁻³ L☉, 759–893 Myr in the last run against 800 of theirs | open: why it burns; that it sets the time of cooling is explained |
| The pulsation period of giants | adiabatic fundamental mode of the model: 1.07 of the formula for a red giant, 1.3–1.5 at the tip of the AGB; twice and more in the bright decades after a pulse, without bound where the envelope loses its balance (above) | the formula of Ostlie & Cox (1986) | Radiation pressure and recombining hydrogen: the ratio grows as Γ₁ goes toward 4/3, where a star hardly springs back. Adiabatic motion is itself a rough guess in such envelopes | explained |
