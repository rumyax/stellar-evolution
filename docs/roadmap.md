# Roadmap

## Open problems

The tip of the AGB, problem 1 of stage 4, was solved in stage 5 by the mesh and the Eddington cap (see
[numerics.md](numerics.md)) for the Sun and 1–1.2 Msun.

### 0. Leaving the tip of the AGB above ~1.5 Msun

1.5, 2 and 2.5 Msun reach the tip of the AGB but leave it at steps of days, then (2.5 Msun, at 4600 K) of hours. Tried, see
[numerics.md](numerics.md): ln P as the unknown of the radiation-dominated cells (`star.solve`, `unknown: 'auto'`) sped the
stalled model up 23-fold for two years of the star, then it stalled again; the cause is a cliff between the shells and the
inflated envelope, T falling tenfold and ρ by five orders of magnitude across a few cells, and splitting it, linearly in
mass or along its hydrostatic structure, makes the very next step fail: once resolved, the cliff wants the whole envelope
above it to move. Continuation in dt (`evolve({ continuation: true, maxIterations: 30, surfaceFloor: 30 })`) got the stalled
2.5 Msun off the branch without a failure, through the yellow region to ~12 000 K, where it crawls again at the cliff.
What held it at ~12 000 K was a shell starved by the superwind, which the first stage-5 prescription kept up to 8000 K (see
[numerics.md](numerics.md)). Done since: the superwind dies as the star leaves the branch, by its pulsation period (Blöcker's
100 → 50 days), the nucleus blows its own wind (Miller Bertolami 2016), and continuation in dt is on from the tip of the AGB,
with a full rerun ([report.md](report.md)). In it 1.5, 2 and 2.5 Msun leave the tip, but stall within two centuries: 1.5 Msun at
4100 K (steps of 0.07 yr, envelope 2.6·10⁻³ Msun), 2 and 2.5 Msun at 6400–6700 K (steps of 10⁻⁴–10⁻³ yr, envelopes of
2·10⁻⁵ Msun inflated to 82 R☉).

Found since: up to 61% of the light of those stalled stars was **heat out of nothing**, an error of the work of shells squeezed a
hundredfold within a step ([numerics.md](numerics.md)); it swelled the envelopes and starved the shells. It is corrected, and
halving a failing step now races with continuation, but 1.5–2.5 Msun have not been run through since. In trials of a few minutes
1.5 and 2.5 Msun still crawl, and go 5–6 times as fast on a mesh held as it is. So
next: the mesh at the cliff (hold it while the shells settle across it, or refine it by what is conserved), then a full rerun,
which also has to replace the crossing times of 1 and 1.2 Msun. Only what is left then would need the physics of problem 0b.

### 0b. Keeping luminous envelopes from inflating (an option to try later)

The other way around problem 0 and, perhaps, problem 1: not solving the inflated envelopes better, but treating the physics
that keeps real envelopes near the Eddington limit from inflating so far. Where the opacity peaks (the iron bump, ~2·10⁵ K)
radiation alone would exceed the local Eddington luminosity (Γ = κL / 4πcGm up to 1.5 in the stalled 2.5 Msun), and a static
envelope can only answer by inflating, with a density inversion and a thin cliff at its base. Candidates: turbulent pressure
and enthalpy flux of vigorous convection there (beyond the Eddington cap of stage 5, which acts only where ∇rad > ∇ad);
porosity, which lowers the effective opacity of a clumpy, super-Eddington layer (Shaviv 1998, Owocki et al. 2004); a reduced
superadiabaticity in radiation-dominated layers as MESA's MLT++ does in full; or, at the root, hydrodynamics, letting the
layer expand into an outflow. More physics with more freedom in it than problem 0's numerics, so worth trying once those are
settled; Gräfener et al. (2012) discuss such inflated envelopes in Wolf–Rayet stars.

### 1. Envelopes of massive stars

7 Msun on its blue loop (6500 K), 4 and 5 Msun in thermal pulses with 0.7–1.5 Msun of envelope, and earlier 15 Msun on its
way to a red supergiant: Newton cycles in the hydrogen ionization zone, super-Eddington locally (λ up to 4), with a density
inversion. The Eddington cap of stage 5 did not cure them all (see [report.md](report.md) for where the tracks stop now); ln P
as the unknown of the cells, or a deeper outer boundary, remain to try.

### 2. The flash of 0.9 Msun

Fails at the peak of the flash, in the outermost blocks: the surface L jumps by 15% within a step of hours, which is not
physical. Holding the whole mesh while L_He > L does not help (stage 5, see [numerics.md](numerics.md)). The hydrostatic
envelope answers the expanding core at once, while a real envelope of 200 R☉ takes about a year to; that, or the outer
boundary, is where to look. It flashes at 17.9 Gyr, past the age of the Universe.

### 3. A late flash that takes in hydrogen

A zone whose base is hotter than 10⁸ K does not mix across the edge of the hydrogen-free core (see [numerics.md](numerics.md)),
so a very late thermal pulse of a white dwarf does not burn its hydrogen, as the born-again stars do (Sakurai's object, V605 Aql)
on their way to the hydrogen-deficient PG1159 and [WC] stars. To follow it: mixing at the convective speed of the mixing length
theory, as diffusion coupled with the burning within the step (or substeps of the burning), and the CNO cycle limited by the
β-decays of ¹⁴O and ¹⁵O above ~10⁸ K. The same would follow the proton ingestion at the helium flash of metal-poor stars.

## Smaller improvements

- The report of tracks is 10–17 MB: every model of 13 tracks in the HR diagram, and the Kippenhahn diagrams. Thinning the
  tracks by distance in the diagram, as `picture.js` does, would make it light.
- What the comparison with others leaves open ([limits.md](limits.md)) and a run or two could decide: how long a star needs from
  the tip of the AGB to 7080 K without its wind; what share of white dwarfs go through a late helium flash when the wind changes
  by a few percent; how much weaker winds add to the masses left; overshooting that rises from nothing at 1.2 Msun to 0.2 H_P at
  2.
- The pulsation period of the model itself (`oscillations.js`) for the end of the superwind, instead of a formula that is 1.2–1.6
  times too short where radiation holds up the envelope.
- The heat of the changed composition in ε_grav (up to 0.2% of the light on the AGB).
- The third dredge-up (carbon brought up by the pulses: carbon stars) needs mixing beyond the edges of the convective zones of
  the pulses (exponential overshooting) and opacities for C/O > 1 at low T.
- Hot bottom burning of 4–7 Msun on the AGB: the burning is local and convective mixing instantaneous, so it may already appear
  once those envelopes converge; worth checking.
- The Sun: helium and metal settling (the base of the convective zone 0.734 against 0.713), ³He out of equilibrium in the outer
  core.
- Red dwarfs: molecular hydrogen in the equation of state, model atmospheres as the outer boundary, opacities beyond log R = 1.
- Speed: a step takes 0.2–0.5 s, two solves of 3–6 Newton iterations of 13 calls of the equations each. Derivatives of the
  opacity, the burning and the convection by formulas would spare 12 of the 13; the 12 spread over threads would speed up a star
  that runs alone.

## The next stages

1. **White dwarfs done more carefully**: the crystallization of the core (the latent heat, ~0.77 kT an ion, and the separation
   of carbon and oxygen as it freezes, which delay the cooling at 10⁻³–10⁻⁴ L☉; the solid one-component plasma, e.g. Potekhin &
   Chabrier 2000), conductive opacities from tables (Cassisi et al. 2007), model atmospheres of cool white dwarfs (the grey
   atmosphere and the tables end at ~6000 K; H₂ absorbs by collisions below), and gravitational settling, which leaves a pure
   hydrogen or helium surface. Checks against published cooling sequences (Renedo et al. 2010, Fontaine et al. 2001, Bédard et
   al. 2020).
2. **Massive stars to an iron core**: problem 1 first; then a nuclear network (carbon, neon, oxygen and silicon burning, an
   α-chain with photodisintegration), the neutrinos of pairs, photons and bremsstrahlung, winds of hot stars (Vink et al. 2001)
   and of red supergiants (de Jager et al. 1988). The collapse itself is hydrodynamics: a separate project.
3. **Birth**: the cloud's collapse is hydrodynamics (a separate project, e.g. SPH), but the protostar's contraction to the main
   sequence fits this code: start from a large, cool, fully convective star and follow the Hayashi and Henyey tracks to the
   zero-age main sequence, with deuterium and lithium burning — the "up to ignition" part of the original goal.
