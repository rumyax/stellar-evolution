# Roadmap

## Open problems

Problem 0, how stars above ~1.5 Msun leave the tip of the AGB and cross to the hot side, is solved by a mesh that floats above the
burning shells (see [numerics.md](numerics.md)). The others keep their numbers.

### 0b. Keeping luminous envelopes from inflating (an option to try later)

The envelopes of luminous giants converge now as static models have them: inflated, near the Eddington limit, with a cliff at
their base. Whether real ones inflate so far is a question of physics that this model leaves out. Where the opacity peaks (the
iron bump, ~2·10⁵ K) radiation alone would exceed the local Eddington luminosity, and a static envelope can only answer by
inflating, with a density inversion. Candidates: turbulent pressure and enthalpy flux of vigorous convection there (beyond the
Eddington cap of stage 5, which acts only where ∇rad > ∇ad); porosity, which lowers the effective opacity of a clumpy,
super-Eddington layer (Shaviv 1998, Owocki et al. 2004); a reduced superadiabaticity in radiation-dominated layers, as MESA's
MLT++ has it in full; or, at the root, hydrodynamics, letting the layer expand into an outflow. Gräfener et al. (2012) discuss
such inflated envelopes in Wolf–Rayet stars. It would change the radii, and through them the winds, of the brightest giants.

### 1. Stars held up by radiation

With the mesh floating and no digits lost ([numerics.md](numerics.md)), 3–5 Msun go through all their thermal pulses and the
superwind. What is left are places where radiation all but carries the star and a static model has no answer. 4 and 5 Msun end as
hot nuclei of 138 000 and 151 000 K, where the photosphere comes into the opacity bump of iron; an atmosphere extended by the
wind, as the outer boundary, is where to look. After its last pulse 5 Msun swings with 0.03 Msun of envelope left, which the model
steps over. 7 Msun crawls at 0.14 Msun of envelope for want of digits (problem 4); in a trial that got past this it flares at 0.10
Msun, L doubling within days, faster than the star could fall. Of the supergiants, 10 and 15 Msun reach carbon ignition, but
heavier ones have not been tried: earlier 15 Msun failed on its way across at 5400 K, where Newton cycled in the hydrogen
ionization zone.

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

### 4. Noise taken for failure

Where radiation holds up nearly all of an envelope, Newton's iterations converge as they should, in 3–4 rounds, and then the
corrections of the places of the floating faces jitter at 10⁻⁸–2·10⁻⁷, above the tolerance of 10⁻⁸, until one falls below it by
chance or the step fails at the 30th round. Most steps of 7 Msun near its end were of this kind, one in eight failed, and it
crawled. To mend it: accept a correction below 3·10⁻⁷ that no longer falls. Tried on 7 Msun at 0.14 Msun of envelope, this gave
4.3 years of the star a minute instead of 0.24. 1.2–5 Msun have a few such steps as well, so their runs would change in the last
digits, and the reference runs have to be made again with it.

### 5. The heat to second order in the step

The heat of the shells is first order in the step, and the first thermal pulses of a star hang on it ([numerics.md](numerics.md),
The first thermal pulses): with steps half as long 1.2 Msun has six pulses that grow nearly step by step, not three of which only
the second is strong. A second-order rate of the heat, told from the mean rates of this step and the last one, was tried in the
cells that keep their matter, and the time of the next pulse converges with it as it should, the error falling fourfold as the
steps are halved. To do: put it into the code where the mesh floats, with steps between the pulses half as long; run the stars
again from the start of the asymptotic giant branch, together with problem 4 (some two hours on eight threads); then see what
share of the light stars has a last flash.

## Smaller improvements

- The report of tracks is 10–17 MB: every model of 13 tracks in the HR diagram, and the Kippenhahn diagrams. Thinning the
  tracks by distance in the diagram, as `picture.js` does, would make it light.
- What the comparison with others leaves open ([limits.md](limits.md)) and a run or two could decide: how long a star needs from
  the tip of the AGB to 7080 K without its wind; what share of white dwarfs go through a late helium flash when the wind changes
  by a few percent (a star takes less than an hour now, and from the start of the branch 20–40 minutes); how much weaker winds add
  to the masses left; overshooting that rises from nothing at 1.2 Msun to 0.2 H_P at 2.
- The pulsation period of the model itself (`oscillations.js`) for the end of the superwind, instead of a formula that is 1.2–1.6
  times too short where radiation holds up the envelope.
- The heat of the changed composition in ε_grav (up to 0.2% of the light on the AGB).
- The third dredge-up (carbon brought up by the pulses: carbon stars) needs mixing beyond the edges of the convective zones of
  the pulses (exponential overshooting) and opacities for C/O > 1 at low T.
- Hot bottom burning of 4–7 Msun on the AGB: the burning is local and convective mixing instantaneous, so it may already be there
  now that those envelopes converge (the base of the convective envelope of 5 Msun is at 35 MK with 2 Msun of it left); worth
  looking into.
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
