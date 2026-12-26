# Roadmap

## Open problems

Problem 0, how stars above ~1.5 Msun leave the tip of the AGB and cross to the hot side, is solved by a mesh that floats above
the burning shells, and problem 2, why 0.9 Msun failed at the peak of its helium flash, by the heat of a layer going into the
light with the delay of its fall. Problems 4, noise in the last digits taken for failure, and 5, the heat to second order in the
step, were solved on 2026-12-25 (all in [numerics.md](numerics.md)). The others keep their numbers.

### 0b. Keeping luminous envelopes from inflating (an option to try later)

The envelopes of luminous giants converge now as static models have them: inflated, near the Eddington limit, with a cliff at
their base. Whether real ones inflate so far is a question of physics that this model leaves out. Where the opacity peaks (the
iron bump, ~2·10⁵ K) radiation alone would exceed the local Eddington luminosity, and a static envelope can only answer by
inflating, with a density inversion. Candidates: turbulent pressure and enthalpy flux of vigorous convection there (beyond the
Eddington cap of stage 5, which acts only where ∇rad > ∇ad); porosity, which lowers the effective opacity of a clumpy,
super-Eddington layer (Shaviv 1998, Owocki et al. 2004); a reduced superadiabaticity in radiation-dominated layers, as MESA's
MLT++ has it in full; or, at the root, hydrodynamics, letting the layer expand into an outflow. Gräfener et al. (2012) discuss
such inflated envelopes in Wolf–Rayet stars. It would change the radii, and through them the winds, of the brightest giants.

### 1. Stars that hardly hold their envelopes

With the mesh floating and no digits nor heat lost ([numerics.md](numerics.md)) all of 0.9–5 Msun go through their thermal
pulses and the superwind and come to their white dwarfs. Three places where a static model has no answer are passed by rules,
and better ones would come from hydrodynamics or from the theory of winds:
- in the bright decades after a strong pulse a large giant may come to a state from which no other in balance leads on. It
  throws the envelope off within three falls (`loose` in `evolution.js`), once its steps fail again and again. With the
  superwind as it is 5 Msun did so with 1.6 Msun left, but by a fault of the mesh (problem 6). The real limit shows in the
  oscillations of the model (`oscillations.js`): the square of the frequency of the fundamental mode, σ², falls below zero, and
  no force brings the envelope back to where it was. So it went with 5 Msun one pulse later, with 1.0 Msun of envelope left,
  once the mesh was mended in a copy of the code, and with 2.5 Msun in the trial with a fifth of the superwind
  ([report.md](report.md)), with 0.7 left; that star then crept on in steps of a day. A rule by σ² would tell such envelopes
  from faults of the numerics, but its limit cannot be zero: in the trial 1.5, 2 and 3 Msun came through such decades with σ²
  down to −0.12, −0.17 and −0.11 GM/R³, and 3 Msun went on for four thousand years between two pulses at −0.06 to −0.10 without
  a failed step. Open: whether all of it goes, how fast, and whether stars that a static model takes through such decades lose
  theirs there as well. Cui et al. (2026) have 1.5 Msun pulsate ever harder with 0.25 Msun of envelope left
- the light of the hottest nuclei could hold up to 1.8 times the weight of their outer layers, and four times where the surface
  is of helium and carbon (2 and 2.5 Msun), and is let hold 95% of it. An atmosphere extended by the wind, as the outer
  boundary, is where to look
- a late helium flash may burn right under the hydrogen of a young white dwarf and send a hundred thousand L☉ through it. Until
  the flash is over that layer does not mix here (`flashBelow`), while a real one convects, loses its hydrogen to the flash and
  burns it: problem 3

Of the supergiants, 10 and 15 Msun reach carbon ignition, but heavier ones have not been tried: earlier 15 Msun failed on its
way across at 5400 K, where Newton cycled in the hydrogen ionization zone.

### 3. A late flash that takes in hydrogen

A zone whose base is hotter than 10⁸ K does not mix across the edge of the hydrogen-free core (see [numerics.md](numerics.md)),
so a very late thermal pulse of a white dwarf does not burn its hydrogen, as the born-again stars do (Sakurai's object, V605 Aql)
on their way to the hydrogen-deficient PG1159 and [WC] stars. To follow it: mixing at the convective speed of the mixing length
theory, as diffusion coupled with the burning within the step (or substeps of the burning), and the CNO cycle limited by the
β-decays of ¹⁴O and ¹⁵O above ~10⁸ K. The same would follow the proton ingestion at the helium flash of metal-poor stars.

### 6. The mesh and the solver at the foot of a deep dredge-up

Cells beside a step of composition are cut again and again, and what is left of them stops Newton once the envelope eats into
the core. This stopped 5 Msun with the superwind as it is and, with a fifth of it, 3 and 5 Msun. Another fault, of the solver,
stopped 5 Msun later, where layers at the foot of its envelope are on the brink of convection. A mending of both has been tried
on copies of the code, passes all the checks and takes the stars over those pulses; it is to be put in
([numerics.md](numerics.md)).

### 7. Which superwind

With η = 0.02 in Blöcker's formula instead of 0.1 stars of 2–3 Msun leave white dwarfs as heavy as those of clusters, carbon is
dredged up, hydrogen burns at the foot of the envelope of 5 Msun, and giants of known mass agree better ([report.md](report.md),
a trial with a fifth of the superwind). But at periods above 500 days that wind is 3–10 times weaker than measured, and no one η
fits them all. A law by the pulsation period, fitted to measured rates (Vescovi et al. 2026), would leave 0.617, 0.668 and 0.727
Msun from 2, 2.5 and 3 Msun, as estimated from the pulses of the trial with the period of small (linear) oscillations. But
giants pulsate at full amplitude, and then the period stops growing at 390–670 days for 1–3 Msun, however large the star gets
(Trabucchi et al. 2021). The authors of the law take that period, and their stars of 2–3 Msun lose the last 0.7–1.1 Msun in a
superwind. By our estimate the wind stays too weak for one: 2–3 Msun would go through two to three times the pulses of the trial
and leave 0.72–0.80 Msun, 0.06–0.09 more than the white dwarfs of clusters have. Why the two differ is to be found out before
such a law is taken.

## Smaller improvements

- The report of tracks is 17 MB: every model of 13 tracks in the HR diagram, and the Kippenhahn diagrams. Thinning the tracks by
  distance in the diagram, as `picture.js` does, would make it light.
- What the comparison with others leaves open ([limits.md](limits.md)) and a few runs could decide: how long a star needs from
  the tip of the AGB to 7080 K without its wind; what share of white dwarfs go through a late helium flash when the wind changes
  by a few percent (a dozen runs).
- The pulsation period of the model itself (`oscillations.js`) for the end of the superwind, instead of a formula that is
  1.2–2.1 times too short where radiation holds up the envelope, and more after the strongest pulses.
- The heat of the changed composition in ε_grav (up to 0.2% of the light on the AGB).
- The third dredge-up (carbon brought up by the pulses) comes with a weaker superwind, but not deep enough for carbon stars:
  that needs mixing beyond the edges of the convective zones (exponential overshooting) and opacities for C/O > 1 at low T.
- The Sun: helium and metal settling (the base of the convective zone 0.731 against 0.713), ³He out of equilibrium in the outer
  core.
- The p + p rate, 3% below that of Solar fusion III in the center of the Sun (within 1% of Solar fusion II); the rates of ³He
  and ⁷Be, still by Caughlan & Fowler (1988).
- Red dwarfs: molecular hydrogen in the equation of state, model atmospheres as the outer boundary, opacities beyond log R = 1.
- Speed: a step takes some 0.5 s, and twice that with all the cores busy: two solves of 3–7 Newton iterations of 13 calls of the
  equations each, 20 on the floating mesh. Derivatives of the opacity, the burning and the convection by formulas would spare
  all but one of them; spread over threads, they would speed up a star that runs alone.

## The next stages

1. **White dwarfs done more carefully**: the crystallization of the core (the latent heat, ~0.77 kT an ion, and the separation
   of carbon and oxygen as it freezes, which delay the cooling at 10⁻³–10⁻⁴ L☉; the solid one-component plasma, e.g. Potekhin &
   Chabrier 2000), conductive opacities from tables (Cassisi et al. 2007), model atmospheres of cool white dwarfs (the grey
   atmosphere and the tables end at ~6000 K; H₂ absorbs by collisions below), and gravitational settling, which leaves a pure
   hydrogen or helium surface. Checks against published cooling sequences (Renedo et al. 2010, Fontaine et al. 2001, Bédard et
   al. 2020).
2. **Massive stars to an iron core**: problem 1 first; then a nuclear network (carbon, neon, oxygen and silicon burning, an
   α-chain with photodisintegration), the neutrinos of pairs, photons and bremsstrahlung, winds of hot stars (Vink et al. 2001)
   and of red supergiants (de Jager et al. 1988). The collapse itself is hydrodynamics: a separate project. With carbon burning
   alone 7 Msun would go on as a super-AGB star: it ignites off the center, and its thin flame has to be followed
   inward (Doherty et al. 2017).
3. **Birth**: the cloud's collapse is hydrodynamics (a separate project, e.g. SPH), but the protostar's contraction to the main
   sequence fits this code: start from a large, cool, fully convective star and follow the Hayashi and Henyey tracks to the
   zero-age main sequence, with deuterium and lithium burning — the "up to ignition" part of the original goal.
