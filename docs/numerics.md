# Numerics: problems, fixes, and what did not work

Each entry: what was seen, why, what fixed it. Entries marked *open* are not solved; *tried, reverted* lists attempts that made
no difference or made things worse, kept here so they are not tried again blindly.

## The solver and the Jacobian

- **Singular Jacobian at 800 cells.** The hydrostatic residual P(k) − P(k+1) − ... underflowed in finite differences near the
  surface, where P is ~10⁻¹² of the central. Fix: the residual in logs, ln P(k) − ln(P(k+1) + ...).
- **Slow Newton, 10–16 iterations a step.** Three causes: L corrections were measured against L itself, which is ~0 in a
  degenerate core; L was damped like the logs, so a burning shell passing through a cell took many iterations; each step started
  from the last model. Fixes: L measured against at least a tenth of the surface L; L not damped (it enters the equations
  linearly); the start extrapolated from the change over the last step (as MESA does). Now 3–7 iterations.
- **Noise-limited convergence in short steps** (stage 4). With dt of hours, ε_grav = −(Δu + P̄Δ(1/ρ))/dt turns the last digits
  of the equation of state (~10⁻¹² of u) into ~10⁻³ L☉ per cell, and Newton stalled with corrections of ~10⁻⁵ of L. Fix: L
  converges to 10⁻⁴ of itself (scale ×10⁴); the logs still to 10⁻⁸.
- **Newton cycles between a few points** in the hydrogen ionization zone of supergiant envelopes (corrections 0.15, 0.07, 0.08,
  repeating, undamped). *Open*; see the envelopes below.
- **Newton cycles between two points** (2026-12-24), as in the last helium flash of 2.5 Msun: the corrections of ln T came back
  to one cell every other round, 4.1·10⁻³ and 3.7·10⁻³, for good. There ∇rad meets ∇ad, ∇ has a bend, and from either side of it
  the root of that side lies on the other. Fix: after eight rounds a correction that comes back to the unknown it was at two
  rounds before, as large as then, is halved. The same unknown it must be: where an ionization front moves out by two or three
  cells a round, the corrections are alike as well, and halving them would only hold it back. For such fronts Newton has 60
  rounds now instead of 30.
- **Noise taken for failure** (2026-12-25). Where light holds up nearly all of an envelope, Newton converged as it should, in
  4–5 rounds, and then the corrections of the places of the floating faces jittered at 10⁻⁷–3·10⁻⁶, above the tolerance of 10⁻⁸,
  until one fell below it by chance or the step failed: 7 Msun, near its end, took up to 60 rounds a step for that, and crawled.
  Fix: a correction below 10⁻⁵ that no longer falls by half from round to round is what rounding leaves, and will do (on a
  floating mesh only, where 10⁻⁵ is a thousandth of the mass of a cell; of L no more than a thousandth will do). 7 Msun got
  through 5.3 years of its life a minute instead of 0.6. Most stars never need it.
- **Hopeless rounds** (2026-12-25). A step that fails took all its 60 rounds, six seconds of computing. Now five corrections
  above 1 in a row after the twentieth round end it. In trials with 2, 5 and 7 Msun at their worst that gave up all the steps that
  failed in the end, none that converged, and spared a third to a half of all rounds.

## Equation of state and tables

- **Fermi–Dirac jump at η = 10**, where the quadrature switched between two partitions that overlapped. Fix: one partition up to
  η = 30 (in √x, split at the Fermi edge), doubling spans beyond.
- **Saha NaN above ~1000 g/cm³**: the occupation probabilities underflowed (∞/∞). Fix: the Saha balance in logs with logistic
  shares and log-sum-exp.
- **NaN from X² underflow** (X ~ 10⁻¹⁸⁴ in a burnt core) and slightly negative O. Fix: X below 10⁻³⁰ is 0, O ≥ 0.
- **The Coulomb correction of Debye–Hückel used full ionization**, wrong at the photosphere. Fix: actual charges; later the
  Chabrier–Potekhin fit, which reduces to Debye–Hückel at weak coupling.
- Opacity tables: bicubic (Catmull–Rom) on nodes, with OPAL and Ferguson blended on the nodes between log T 3.9 and 4.1, so
  κ(T) is C¹ across the blend; extrapolating beyond the table edges (log R > 1) made red dwarfs worse and is not done.

## What other codes found wrong here

Nine codes made stars of X = 0.70 and Z = 0.02 with one set of physics, that of this model (Silva Aguirre et al. 2020, in
[references.md](references.md)). Held against them on 2026-12-24, its star of 1 Msun, with α from the radius of the Sun as they
do it, burnt too much hydrogen in its center and as a giant of 7 R☉ was 120–180 K too hot. What was behind it:

- **Oxygen in the CNO cycle from the start.** The formula of the textbooks counts carbon, nitrogen and oxygen alike, 0.7 of the
  metals. But the cycle takes oxygen in only by ¹⁶O(p,γ)¹⁷F, for which an oxygen nucleus in the center of the Sun waits 22
  billion years, at 20 MK a hundred million. In low-mass stars the cycle went 2.7 times too fast on the main sequence. Fix: the
  nuclei in the cycle are a species of their own, CN, which begins with the carbon and nitrogen and which the oxygen joins at
  its rate. In the center of the Sun they are 9% more by now; 1.5 Msun has half of its oxygen in after 1.2 Gyr, 5 Msun after 13
  Myr, the shell of a giant at once.
- **An old rate of ¹⁴N(p,γ)¹⁵O.** The same formula has it with S(0) = 3.15 keV b, after NACRE (1999); measured since, it is
  1.68. `nitrogen` in the settings takes the old one, for comparisons.
- **The photosphere by its own κ.** P = ⅔ g/κ with the κ at τ = ⅔ stood for the weight of the whole atmosphere. Higher up there
  is less H⁻ and κ is far lower, so more gas lies above: 1.6 times the pressure in the Sun, up to 5 times in stars that leave
  the giants at 6000–8000 K. At a given α a star like the Sun came out 4.5% too large. The calibration made up for it on the Sun
  with a larger α (1.93; 1.64 without it), which made the giants too hot. Fix: dP/dτ = g/κ integrated from τ = 10⁻³. The
  trapezoidal rule with 24 steps in ln τ, implicit, is good to 0.3% over most of 500 stars of 0.3–30 Msun at all ages, to 0.5%
  at 2800–3200 K and to 1.2% on giants below 2800 K. Explicit steps will not do: at the Eddington limit, where the gas holds
  next to nothing, they run away. There even this one was off, by half at what then was the end of 5 Msun, where no static
  atmosphere holds; since the light is let hold 95% of the weight at the most (Light that outweighs the star, below) it is good
  to 0.5% at 164 000 K.
- **κ interpolated in Z by its logarithm.** The metals add to κ in proportion, so between two tables κ itself is linear in Z and
  its logarithm is not: told from Z = 0.01 and 0.03, κ at 0.02 came out 10% too low at 2 MK, against 1%. At the Z of the Sun
  that took 2.7% off κ at the base of its convective zone. Fix: the mean of κ, in `opacity.js` and in `physics.js`. It is better
  at every temperature and Z of the tables, from grains to the core.
- **No exchange energy of the electrons.** With these three mended the star was still 2–3% fainter than the mean of the nine,
  and as a giant 30 K cooler than the coolest. The pressure at the centers of the solar models of Bahcall et al. (2001), whose
  gas is that of OPAL, came out 0.20–0.29% too high here, and L goes as a high power of it. Electrons of like spin keep apart,
  which lowers their energy and pressure a little, and the equation of state had left that out. Fix: `exchange` in
  `electrons.js`, by the fit of Perrot & Dharma-wardana (1984) for any degeneracy, times the factor of MacDonald & Vosko (1979)
  for fast electrons. The fit alone is for slow ones: in the core of a white dwarf, where the electrons at the Fermi surface
  move at 0.7 of the speed of light, it would take 0.4% off their pressure, while the exchange there takes nothing. The product
  was held against the integral over all pairs of electrons, relativistic and at any degeneracy: above 10⁶ K it is within 0.1%
  of the pressure of the electrons, above 10⁷ K within 0.03% (`npm run checks -- eos`). At the tip of the giant branch it makes
  the cores of 0.9–1.5 Msun 0.0011–0.0012 Msun lighter and log L 0.003–0.004 higher; Serenelli et al. (2017) found 0.0009 and
  0.003 with another code.
- **What is left.** The pressure at those centers is 0.02–0.10% below that of OPAL now. The star stands within the nine, at
  their faint edge: 1.650 L☉ at the end of the main sequence (1.645–1.738), 4685 K and 21.2 L☉ at 7 R☉, as the coolest of them;
  at 12 R☉ it is 7 K cooler and 0.6% fainter than that one, and 1.5 Msun at 7 R☉ 6 K and 0.5%.

Tout et al. (1996) had told as much: the radii of 2–15 Msun on the zero-age main sequence came out up to 7% too large. With the
old rate, which their stars had, and the oxygen left out, 1.5 and 5 Msun agree with theirs within 0.4%.

## Speed

What made a step four times faster without changing its results (they agree to 8–10 digits), by the time of a step of 1 Msun as a
white dwarf and of 4 Msun on the AGB:

| Change | white dwarf | AGB |
|---|---|---|
| the electron density: Newton's step accepted once it is within the rounding of ln ne | ×1.7 | ×1.5 |
| no closures and arrays made at every call of the equation of state and the electron table | ×2.3 | ×1.9 |
| the opacity tables in flat arrays; the state of a cell an object of 13 fields made at once | ×3.0 | ×2.5 |
| the derivatives of P and u by formulas instead of four more calls of the equation of state | ×4.2 | ×3.9 |

- **Fifty bisections where the gas is fully ionized.** The balance of ionization is solved for ln ne within a bracket whose upper
  end is full ionization. Deep inside a star the root lies at that end to the last digit, so Newton's step always left the
  bracket, and bisection crept toward it instead, some fifty times a call: 40% of the time of a run. A profile (`node --cpu-prof`)
  showed it.
- **Objects built field by field.** With `Object.assign` adding some twenty fields to the state of a cell, V8 kept it as a
  dictionary, and averaging two cells onto a face took 14% of a step. Made by one literal it takes 1%.
- **Opacity tables read six times**, once for every Z of the grid, 2.5 s for each thread; read once, 0.3 s.
- The memory of a thread is mostly garbage of the states of cells, which V8 lets grow: a young generation of 16 MB
  (`resourceLimits` in `pool.js`) saves 80 MB of 180 a thread, for 4% of the time (in the longer runs of today a thread comes to
  some 200 MB).

## The mesh

- **Cells of zero mass at the edge of a convective core** (the C+O jump): each global remesh drew more cells into the jump.
  Fix: the weight of an old cell capped at 4 new cells, faces closer than Δs = 10⁻⁵ dropped, the cell count allowed to vary.
- **Spurious heating of the core by refitting the mesh** (stage 3). Every global remesh interpolates T a little; read by ε_grav
  as heat, it warmed the core of a red giant: at L ≈ 2200 L☉ the center came out at 48 or 64 MK depending on dt and on how often
  the mesh was refitted. Fix: `mesh.refine`, local splits and merges that leave every other cell untouched.
- **Noise on the red giant branch from a cap on mesh changes** (stage 4, *tried, reverted*): allowing only 2% of the cells to
  change a step, to soften the mesh catching up after a flash, starved the burning shell: `refine` goes from the center out, so
  the cap was spent on the core and the shell went unresolved; L jumped by percents. Removed; the hold below does the job.
- **Refining during a flash** (stage 4): with steps of hours, the error of interpolating a split cell in the burning zone (ε ∝
  T⁴⁰) read as a burst of heat, and a step failed every few steps (with the mesh frozen, 2 failures in 80 steps). Fix: the mesh
  of the helium core is held while the phase is 'helium flash', while L_He > L, or while L_He (above 1% of L) changes by more
  than 2% a step. Holding the whole star instead failed after the flash: the envelope shrinks from 200 to 30 R☉ in five thousand
  years, and to 10 in 40 000–50 000, and its cells must follow.
- **The 0.9 Msun flash** failed at its peak in the envelope (block ~768, ln ρ), which is still refined then. The mesh had no
  part in it: solved on 2026-12-24 by the delay of the heat (The helium flash, below). Tried before in stage 5 from a snapshot:
  the stage-5 code (ln κ in the mesh, local interpolation) and, on top, holding the whole mesh while L_He > L both fail the same
  way: at L_He ≈ 2·10⁹ L☉ the surface L jumps by 15% within a step of hours, which no flash can do to the surface of a red giant
  in that time, then Newton fails in the outermost blocks (and an opacity lookup meets NaN).
- **The mesh full on the AGB** (stage 5): `refine` kept the mesh under twice `cells`; the thermal pulses leave steps of
  composition below the hydrogen shell that each hold cells, the cap was reached, and the base of the envelope got none. Now 4
  times `cells` (the Sun's post-AGB models held ~1500 cells then, on the floating mesh 800–950).
- **The opacity peaks had no cells** (stage 5): the iron bump at the base of a thin envelope (~1.5·10⁵ K) and hydrogen
  ionization (~10⁴ K) are steep in κ but not in P, T, ρ, so the mesh left them to one or two cells. ln κ is now a criterion.
- **NaN at the surface of a white dwarf** (stage 5): a split cell was interpolated by the mass from the center, which near the
  surface (cells of 10⁻¹² of the mass) has no digits left to tell the cells apart; the weights came out 0/0. Now by the masses
  of the cells around, and a refined mesh with any value not finite is dropped.

## Time steps and burning

- **dt-dependent core temperature on the red giant branch** (stage 3). Two causes: operator splitting (burning at start-of-step
  rates) and, mainly, steps so long that the burning shell jumped over its own width. Fixes: Heun's method (burn again at the
  mean rates of both ends, solve again); the helium core may grow by at most a quarter of the shell's width (where 5–95% of the
  hydrogen burns) a step. Tests from a red giant at 300 L☉ (see [report.md](report.md)): the defaults agree with a run of
  global remeshing and core steps of 10⁻⁴ Msun within 0.03% in the core mass and 0.3% in Tc at 900 L☉.
- **The shell width** was first measured on total L; on the AGB the helium shell would join it. Now on hydrogen burning alone.
- **Core masses with winds**: in m/M they change as the star loses mass, which would limit the steps for nothing. The criteria
  measure Δ(core in Msun) / M.
- **The 2 Msun ZAMS** did not converge on 600 cells from the 1.68 Msun model (convective zones come and go there). Fix: a step
  in mass that fails is halved.
- **Helium out of nothing** (2026-12-25). Where the overshooting of a core that burns helium ended inside another convective
  zone, the cell there belonged to both. Each zone was averaged by itself and written down in turn, the common cell twice, so
  matter was not kept. It happened to 2, 2.5 and 3 Msun, in some twenty steps each, and gave them by an estimate up to 1–4% more
  helium than they had. Now the next zone begins above the last cell mixed, and they burn helium in their centers for 0.7% and
  1.6% longer and 1.7% shorter. `npm run checks -- mixing` holds what 2000 random stars are made of to the last digits.
- ε_grav in the energy form and in the entropy form (−cP T (d ln T − ∇ad d ln P)/dt) gave the same red giant cores; the energy
  form is kept, as it holds however far a shell moves in a step.
- **A dead shell that held the step** (2026-12-25). The core may grow by a quarter of the width of the burning shell a step,
  between thermal pulses by an eighth. Toward the end of its second dredge-up the hydrogen shell of 7 Msun is out, 10⁻¹⁵ of the
  light, and its envelope eats into the core by a cell a step, however short the step. With a quarter of the width of what was
  left of the shell the steps went on; with an eighth they fell from 240 years to minutes within thirty steps, in a star that
  hardly changed. Now, past the burning of helium in the center, the shell counts only as long as it makes a hundredth of the
  light and the core grows.

## The helium flash (stage 4)

What makes it go through: the core-mesh hold, L to 10⁻⁴, the step floor at 10⁻⁶ yr (steps reach ~10⁻⁴ yr at the peak), and the
dt criterion on ln(L_He + 10⁻³ L) (10% a step). The flash and subflashes of the Sun take some 2000 steps.

**A surface that ran away in short steps** (2026-12-24). With the photosphere mended, the Sun at the tip of the giant branch was
larger and cooler, 218 R☉ and 2800 K (207 R☉ and 2880 K with the weaker wind of the next day). As its flash neared the peak and
the steps went down to hours, the light of its surface ran from 2607 to 4260 L☉ within a day, and Newton failed; so did 1.2
Msun, as 0.9 Msun always had. The flash has no hand in it. In the same giant, 180 000 years before, with steps held at 2.5·10⁻⁴,
5·10⁻⁴ and 10⁻³ yr, a disturbance of the surface grows 1.29, 1.84 and 11 times a step; at 2·10⁻³ yr it swings up and down and
still grows, at 3·10⁻³ it dies out. That is what an implicit step makes, 1/(1 − γ dt), of one and the same mode that grows by a
factor of e in 1/γ = 9.6 hours. It lives at 4000–9000 K, 3–7·10⁻³ Msun under the surface, where hydrogen recombines and κ goes
as T¹¹–T¹³: the layer that makes Mira stars pulsate. A real envelope of that size takes two months to fall and can only pulsate;
a star in balance at all times follows at once. Long steps damp the mode, short ones let it loose.

Fix: the heat of a layer goes into the light with a delay of the time it would take to fall, √(r³/Gm): what it gives off joins
what it owes, and it pays that off at the rate owed / fall (`solve` in `star.js`). With such a delay τ the mode that grew as e^γt
goes as γ / (1 − γτ), and dies out within a fall where γτ is as large as here, some 100. Slow changes do not notice. For a day the
rule was simpler, no layer gives off its heat faster than within a fall, and in a shorter step the rest of the heat was gone (Heat
that went nowhere, below). With either the peak comes out at 5.196·10⁹ L☉; so it did with 0.015, 0.03, 0.1 and 0.3 of the fall,
and the three hundred years after it the same to the fourth digit, while 0.01 of it failed, as it should: 2/γ is 0.013 of the fall.
*Tried, not kept*: inertia in the equation of balance, r̈ = (r − r₀)/dt² for a layer that starts from rest. The radius stands
still then, but the layer flares up where it is, by a factor of e in four hours, and the steps fail.

## Winds and envelopes

- **The envelope base was found wrong**: the outermost cells, above the convective envelope, never mixed and kept X = 0.70 while
  the envelope had 0.68 after the first dredge-up, so "X ≥ 0.99 Xs" stopped at the surface. Fixes: a convective zone within 10⁻³
  of the mass of the surface mixes the skin above it; the base is where X falls below 0.9 Xs.
- **The skin rule on a white dwarf** (stage 5): its whole hydrogen layer is ~3·10⁻⁴ of the mass, so a thin convective zone at 70
  000 K just under it (q = 0.99971) counted as reaching the surface and mixed the layer with the helium below, again and again:
  the surface fell from X = 0.52 to 0.43. Now the skin is mixed only if it holds less mass than the zone.
- **The skin rule in a late helium flash** (2026-12-25). The zone of such a flash outweighs the hydrogen layer forty times, and
  once its top came within 10⁻³ of the surface, that rule mixed the whole layer with the tail of hydrogen under it, though all
  but 3·10⁻⁵ of the hydrogen still lay above the zone. The surface of 1 Msun fell from X = 0.68 to 0.40 in one step and its
  light more than doubled; so it had been with the Sun and 0.9 Msun in the run of 2026-12-24, and with 1.5 Msun the day before.
  Now the zone has to be cold at its top, below 10⁶ K, and to have the hydrogen of the surface there already, as a convective
  envelope has.
- **Blöcker's wind on red supergiants** (10, 15 Msun): it grows as L^3.7 and blew 9 Msun off 15 Msun in 13 000 years. It is
  meant for AGB stars: now only with a degenerate center (η > 3). On 1–3 Msun this changes nothing: wherever Blöcker exceeds
  Reimers there, from 1100–2800 L☉ on, η_c ≥ 12.

## Envelopes that do not converge

**The cliff at the base of a giant's envelope** (open since stage 4, solved after stage 5 by a mesh that floats). Between the
burning shells of a luminous giant and its swollen envelope, T falls from 5·10⁶ to 3·10⁵ K and ρ by up to five orders of magnitude
over a millionth of the mass of the star; above it the envelope runs on radiation pressure (β 0.07–0.35 at the iron opacity bump,
κ ≈ 2). There 1.5–2.5 Msun took ten thousand steps of days to leave the tip of the AGB, only to stall at 4100–6700 K by steps of
hours, and Newton failed every third step, in ln ρ, at the cliff.

The cliff hardly moves through the star, but the matter goes through it. The mass between the shell and T = 3·10⁵ K changes by
some 6·10⁻⁷ Msun a year as the wind thins the envelope and the star contracts, seven times what the shell burns, and the cells
there held 3·10⁻⁸ Msun each: one after the other they had to fall down the cliff, a hundredfold in ρ within a step. `refine` made
it worse. It split the cells that came near, interpolating them in mass across a tenfold change of ρ, up to 36% off the density of
their volume, and near the Eddington limit, where ρ answers T by 1/β, each split was a blow. How far 1.5 Msun got at 4080 K by a
minute of computing:

| The mesh | years a minute |
|---|---|
| refined at every step, as it was | 2.8 |
| the same, the wind taken off above the cliff only | 2.4 |
| cells merged, never split | 36 |
| frozen | 15 |
| frozen, the wind taken off above the cliff only | 45 |
| frozen, no wind | 260 |
| floating | 900–1060 |

**The floating mesh.** From the start of the AGB on (no hydrogen nor helium in a degenerate center) the cells above the burning
shells hold not a fixed mass but a fixed share of the fall of ln P, in which the cliff is no steeper than the rest (`mesh.regrid`,
`star.solve`). The places of their faces in the mass are unknowns of the Newton iterations, their equation: ln P falls across a
cell by its share times a stretch, which is common to all and an unknown too. The cliff may go through the mass as far as it likes
and stays in its cells. The matter flows through them, so each piece of it gives off its heat from the state of the old cell it
was in. The idea is Eggleton's (1971), whose mesh floats through the whole star; here it floats as far down as the matter is that
of the envelope, to 10⁻³ in X, C and O, or to 0.05 where it is colder than 10⁷ K, so that the flow blurs nothing that burns
(farther since 2026-12-25: Steps of composition in the cliff, and Helium on the cliff, below). Cells
are still split and merged, but along ln P and only in the first guess of a step: the heat is told from the model before on its
own mesh, so a split costs nothing.

Newton converges quadratically there, in 4–7 iterations. The energy of the star added up within 4·10⁻⁴ of its light, through a
late helium flash too (0.2–0.6% in the worst states: 5 Msun losing its last envelope, a loop of 1.5 Msun with an uneven one;
since the heat is owed and of second order it is within 10⁻⁴ for 1 Msun leaving the branch), where the old mesh left 0.2–9% past
the tip. The number of cells hardly matters: on 600 and on 1200, 2 Msun took 0.76 kyr in that trial from an envelope of 1% to
7080 K, and 4.80 kyr more to its hottest point. And where the old mesh worked, the two agree: the next thermal pulse of 1 Msun
comes 0.3–0.5% sooner on the floating one, as strong and on the same core, and its late flash 71.8 kyr after that state, as
against 71.7 kyr when the mesh floats from the tip only.

What it took to get there:
- **An equation blind to a mode.** Written on the differences between the centers of neighboring cells, the equation of the mesh
  does not see cells that are wide and narrow by turns: nothing holds that mode, and the solution crept along it for ever, by
  4·10⁻⁷ an iteration. The fall across each cell, from its own weight, has no such mode. With the stretch kept from the last
  iteration, not solved for, the convergence was only linear.
- **ln T in the shares.** They counted it at first, so that the cells would follow the ionization zones as well. With the slope of
  ln T against ln P between the neighbors it blew up when their pressures met during the iterations (the second dredge-up of 5
  Msun); with half the fall of ln T between them, a narrow cell between two wide ones could be asked for a negative mass; with the
  gradient of the transport equation it worked and gained nothing. ln P alone will do, as the shares are taken anew from the star
  at every step.
- **Too late a start.** Turned on at the tip of the branch only, where the old mesh had drawn the cliff of 3 Msun with five cells,
  it drew it with sixty, and the star flared from 9700 to 14 700 L☉ until it was what it should have been. So the mesh floats from
  the start of the branch, when there is no cliff yet.
- **Where it may float.** Through matter alike to 10⁻³ only, it left out the envelopes that late helium flashes leave uneven: 1.2
  and 1.5 Msun came back from them as giants with X = 0.66–0.68 and 0.11–0.13 across the cliff, on Lagrangian cells again, and
  crawled (1.2 Msun: 1700 steps for 200 years, and 400 that failed). Through everything thin and cold it took in the layers that
  the convective core of 5 Msun had left behind, X from 0 to 0.67, and L jumped by up to 5% from step to step.
- **Lost digits.** As 3–5 Msun lost the last of their envelopes, the iterations wandered at the cliff, though the star itself
  changed smoothly, and halving the steps to days did not help. The corrections of the masses of neighboring cells came out as
  −18, +22, +27 and −71 times those masses, while everything else in them was smooth. The faces were counted by the mass above
  them, 10⁻² Msun over cells of 10⁻¹⁰, so a finite difference kept two digits or none; when the faces of the cliff moved together,
  by thousands of cells at once, what rounding had left of that was taken for changes of the cells. Now a face is counted from the
  nearer end of the envelope, and the derivatives are taken by the masses of the cells and made into those by the faces with the
  chain rule, so that what moves together cancels to the last digit. The steps grew tenfold there, and 7 Msun got through the
  return of its hydrogen shell, where it had failed on either mesh.
- **The wind and the start of a step.** Taken off all floating cells in proportion, the wind moved the faces of the cliff by
  hundreds of its tiny cells a step, for the extrapolated start to make up; it is taken off the outer half of the envelope now.
  And a failed step used to drop the trend, so that the next try, at half the step, began fifty times farther from its solution
  than the one that had failed; now the first try after a failure keeps it.
- **A star that swings faster than it can fall.** With 0.03 Msun of envelope left after a pulse, 5 Msun swung between 10 000 and
  29 000 L☉ every 9 days, the steps following it at minutes, while such a star takes 120 days to fall. A star in balance at all
  times cannot tell what happens faster than that, so its surface no longer holds the step below 0.03 of √(R³/GM). (Before, past
  the AGB, there was a floor by the thermal time of the envelope. It did not act here and does nothing elsewhere on the floating
  mesh.) 2.5 Msun had a thermal pulse right after it left the branch and burnt helium then, its hydrogen shell out. At 5900–6500
  K, with 7·10⁻⁵ Msun of envelope left, its light swung by a tenth to a fifth and its radius between 70 and 98 R☉ within weeks,
  while its fall takes three of them, and it made a year of its way in a hundred steps, with two centuries to go. For such a
  star the floor is one fall since 2026-12-25: the swings stay, a year takes ten steps, and none fails. 2 Msun swung the same
  way as a giant after its late flash.
- *Tried, not kept*: shortening each correction until the next one comes out smaller (the natural monotonicity test of Deuflhard).
  It helped where the digits were lost, and failed at the edges of the convective zones of the thermal pulses, where a whole
  correction jumps over the bend in ∇ and a shortened one stays before it. Masses changed by factors instead of sums, and 900 or
  1200 cells: no gain.

**The largest giants.** With the photosphere mended (2026-12-24), 3–5 Msun swell to 620–900 R☉ at 2450–2600 K in the bright
decades after a thermal pulse, with 0.9–1.3 Msun of envelope left, and there they stopped. Such envelopes hardly hold: the
square of the frequency of the fundamental mode, σ², was 1.6 GM/R³ for the Sun at the tip of the giant branch, and down to
0.03–0.09 of it there. Other codes stop at the same place, over the energy that recombining hydrogen gives off (Rees & Izzard
2024, who damp it in MESA) or at the opacity peak of iron (Lau et al. 2012). In balance at all times 4 Msun swung between 8000
and 30 000 L☉, up and down within two years. What got the stars through:
- the heat of a layer taken over no less than the time of its fall, the rule of 2026-12-24. With 0.03 of a fall the swings grew
  until Newton failed, with a tenth of it they went on, with all of it there are none
- a mesh that rests. Some steps failed whatever their length: the splitting and merging of cells at the opacity peak of iron,
  done at the start of a step, was more than Newton could make up, and half the step met with the same cells. So a failed step
  is tried once more as it was, with the cells left alone, and they stay so for ten steps

**Heat that went nowhere** (2026-12-25). In the runs with these two or three of 2–5 Msun still stopped on the branch, others
each time: in the first 3 Msun with 0.64 Msun of envelope left, 4 with 0.41 and 2.5 on its last 0.05; in the next these got
through, but 5 Msun stopped on its last 0.06, and 2 Msun failed on a strong pulse with 0.45 Msun left, as it swelled past 640
R☉, and three more tries with other steps failed at the same place. σ² had fallen below zero there, and it seemed to be physics:
an envelope that no balance can hold. But the radii gave it away. That of 5 Msun fell from 805 to 641 R☉ within 15 hours, a
hundred times the speed of escape, and just before it had jumped, from 519 R☉, σ² had been +0.30 GM/R³, that of a stable star. A
count of the heat, step by step, showed the rest. The rule of the day before took the heat of a layer over no less than its
fall, so in a step of a hundredth of that it counted a hundredth of the heat and forgot the rest: in the steps of those jumps up
to 55 times the light of the star. Over the last 39 years of that star it came to 1.4% of its light, too little to touch the
cores, but the envelopes could move at no cost, and did.

Now a layer owes what it has not passed on, and pays it off later (`owed`). 2 Msun then went through the pulse that had stopped it,
from the same state and with three sequences of steps, up to 647 R☉ and back, lost its envelope on the next one and became a
white dwarf of 0.597 Msun. For the first 300 years, up to where the old run began to jump, the two agree to 0.2% in L and R; a red
giant and a cooling white dwarf are the same to 10⁻¹², the peak of the helium flash to 2·10⁻⁴. The energy of the star and what
its layers owe add up in steps far shorter than the fall as in long ones: over ten steps of days, as 2 Msun brightens after a
pulse, to 0.3% of the light, and to 11% if what is owed is forgotten (`npm run checks -- evolution`). That is told on a mesh that
stands: in such steps cells split and merged show as well, as the energy of a star counted by cells hangs on the cells, by up to
16% of the light where the mesh was just being made anew.
*Gone with it*: the time of the heat cut by half with every failed step, which had got some stars through. With the heat kept as
well, 2 Msun failed with it, after a jump from 630 to 470 R☉.

**An envelope that no static model follows** (2026-12-25). 5 Msun, coming out of its last pulse with 0.21 Msun of envelope,
still stuck at 578 R☉, its steps down to minutes. Newton asked for a change of ρ by e²⁰ in one cell of the cliff, at first sight
of the new step, whatever its length, with or without the delay of the heat, with the cells split or left alone. At 2–6·10⁵ K,
at the opacity peak of iron, ρ falls there from 9·10⁻⁶ to 2.5·10⁻⁹ g/cm³ between 0.19 and 1.4 R☉, the gas holds 2–4% of the
pressure, and ρ hangs on the small difference between the light and what the gas can bear of it: the matrix is all but singular,
which is how a sequence of static models ends. Lau et al. (2012) found it in a star of 8.5 Msun, and that it may throw the
envelope off. So:
- a giant that has failed more than ten times in steps below a thousandth of its fall, or more than 150 times since it was calm
  last, goes back to the last calm state it kept, one between thermal pulses with no step failed in the 200 before, and throws
  its envelope off from there: evenly within three falls, the last tenth at a rate that falls with what is left, and that rate
  dies with the superwind, between pulsation periods of 100 and 50 days. In the last run 5 Msun stuck sooner, after its
  thirteenth pulse, at 900 R☉ with 1.64 Msun of envelope, by a fault of the mesh as was found since (below, Cells cut again and
  again at a step of composition). It got rid of 1.76 Msun that way, in 3.2 years and 200 steps, while 14 more failed, left the
  branch burning hydrogen and became a white dwarf. 4 Msun could do the same with 1.03 Msun in 200 steps, but with the helium on
  the cliff mended (below) it no longer has to
- it may do so if the envelope can leave by its own energy: heat, light and what the ions give as they recombine, against
  gravity. Without its hot bottom, above 10⁶ K, that sum is −4·10⁴⁶ erg for 1 Msun at 300 L☉ on the giant branch and −3 to
  −25·10⁴⁶ for 3–7 Msun early on the asymptotic one, but above zero through the thermal pulses: up to +0.1·10⁴⁶ for 1–1.2 Msun,
  +0.4 for 1.5, +1.4 for 4 and +1.9 for 5 Msun. So it has to be, and tells nothing by itself: most stars with such envelopes go
  on and lose them by their winds
- *Tried*: from the state in which it was stuck the star did not come free at any rate; begun amid the bright decades, up to 200
  steps before, it stuck again, 5 Msun with 0.12, 0.09, 0.05 or 0.03 of its 0.21 Msun left and 4 Msun with 0.73 of 1.02; at an even
  rate down to the end the steps fell to seconds; and from a state in which a pulse was just beginning, 5 Msun left the branch
  burning helium, at 25 000 L☉ and with 10⁻⁵ Msun of envelope, and crawled at 7400 K

**Steps of composition in the cliff** (2026-12-25). In the last 10⁻⁴ Msun of an envelope the cliff may lie where X still
changes, from 0.55 to 0.61 or from 0.32 to 0.62 in cells of 10⁻¹⁰ Msun. The mesh, which floats through matter alike to 0.05 in X
below 10⁷ K, then ended above the cliff, and the cells below had to fall down it one by one again: 5 Msun stuck at 120 R☉ and
6200 K, and at 6700 K once more, where a step of three hours did not converge in 100 rounds. Below 3·10⁶ K it floats through
steps of up to 0.3 now, and in the last 10⁻³ Msun through any: the same step then took seven rounds.

**Cells cut again and again at a step of composition** (2026-12-26). In a trial with a fifth of the superwind
([report.md](report.md)) 3 and 5 Msun got stuck in the bright decades after a pulse with 1.6 and 2.7 Msun of envelope left, far
from any limit: their envelopes were stable (σ² of the fundamental mode 0.3–0.6 GM/R³), and the gas held a fifth of the pressure
and more. The mesh was at fault. It cuts a cell that weighs more than two shares: the weight tells how much the star changes
across the cell, and a share is the weight of the whole star over the number of cells asked for
([architecture.md](architecture.md)). Where the envelope eats into the core its hydrogen lies on matter without any, and this
jump of X makes the cells beside it weigh thirty shares. `regrid` cut them in four at every time step, down to 10⁻⁹ of the mass
between them and the nearer end of the floating mesh. That made the jump no less steep, as the parts of a cell have its
composition. Once convection had moved the jump away, a dozen cells of 10⁻¹²–10⁻⁸ Msun were left in matter all alike, among
others of 10⁻⁷–10⁻⁵ Msun. When the mesh moves by a thousandth of a common cell, so small a cell holds other matter altogether,
and Newton did not converge on them, however short the time step. After a failure the cells stay as they are for ten steps, and
as steps failed more often than that, they stayed for good. A mending, tried on copies of the code and not in it yet:
- a cell is split only for what a split evens out. Its composition does not count, and a jump of ρ or κ on one of its faces
  counts for no more than twice the difference on the other
- cells that weigh less than half a share together merge in whole runs, not only in pairs. A cell of less than a fiftieth of a
  share joins its neighbor if the two stay under two shares, and so does one of less than 3% of the mass of its neighbor,
  whatever jump of composition lies beside it. Both do so also while the other cells are left as they are
- a cell whose matter mixing has changed takes the density that its new matter has at the pressure and temperature of the cell.
  With the old density its pressure would be wrong, and the mesh is drawn by the pressure

From a state three steps before 5 Msun got stuck, the code as it is fails with every step from 0.04 down to 10⁻⁶ years. Mended,
it goes on. 3 Msun gets over the pulse that had stopped it, and 12 steps fail there instead of 57. All the checks pass. 5 Msun
with η = 0.1, too, goes over the pulse that had stopped it with 1.64 Msun of envelope. It comes to a real limit at the next one,
with 1.0 Msun left: there σ² falls through zero, the gas holds about 1% of the pressure at 3·10⁵ K, and steps fail again and
again. *Tried*: to have a light cell join a run by the mass of the whole run. Once a run was heavy, everything above it was
light, and in a test 1.2 Msun of the envelope of 5 Msun went into one cell within two steps. The star jumped from 740 to 580 R☉,
and all the checks passed. So the mending comes with a check for either fault.

**On the brink of convection** (2026-12-26). With the mesh mended 5 Msun of that trial went over the pulse that had stopped it
and four more, and got stuck with 2.2 Msun of envelope left, on another fault. After a pulse its envelope eats back three
quarters of what the core had grown by, and at its foot, at 2–30 MK, some ten cells of half-mixed hydrogen are left whose
radiative gradient is within a few percent of the adiabatic one. Newton goes round in circles there, however short the step: the
gradient of the gas bends sharply where a layer begins to convect, and from either side of the bend the correction leads to the
other. The guard against such cycles halves a correction that comes back to where it was two rounds before, but takes the next
one whole, and so made a circle of seven rounds out of one of two. If all the corrections that follow are halved as well, from
the twentieth round on, the star goes over that pulse. This, too, has been tried on copies of the code only. With an early form
of it 5 Msun went over the next pulse as well and stuck after a third, with 1.8 Msun of envelope and σ² down to 0.06 GM/R³. What
would help for good is a gradient that bends less sharply, or convection that spreads at a finite speed.

**A layer lost in the rounding** (2026-12-26). The mass of an envelope was taken as M less the mass up to its base. For a layer
of 10⁻¹³ Msun on a white dwarf that is lost in the rounding and may come out below zero, and the next step, set by how fast the
envelope goes, was not a number then: the star tried the same step again without end. Met only as a state of an older run was
carried on. The mending above sums the mass from the surface and ends a star whose step is not a number.

**Helium on the cliff** (2026-12-25). A strong thermal pulse lifts the layers under the envelope as well. The hydrogen shell
goes out, the edge of the helium cools below 10⁷ K, and for some decades it lies on the cliff itself. The mesh floated above
that edge only, and the helium went down the cliff in Lagrangian cells of 5·10⁻⁶ Msun, one after the other, each a hundredfold
in ρ within a step. 4 Msun, at 820–940 R☉ with 1.02 Msun of envelope left, took 160 steps for eleven years there, 37 more
failed, and then it stuck, also when it was let to throw its envelope off. It took two things to get it through:
- the mesh floats on into the helium, down to 10⁷ K, if that is less than a thousandth of what floats already. The flow blurs the
  edge over some 5·10⁻⁶ Msun, the mass of one of the cells before. 2 Msun, which had got through its pulses without, comes out the
  same: within 0.3% in L and R but for the fastest years, its core within 4·10⁻⁶ Msun 60 000 years on
- what flows into a convective zone is mixed there within the step. It used to wait for the next one, as the zones are mixed at
  the start of a step. So the foot of the envelope, on the cliff, held a little helium after one step and none after the next,
  and as the opacity there sets what the envelope lets out, L jumped by 3% to and fro from step to step. With the mesh alone 24
  years took 318 steps, with both 28 years took 57

Then the star went on through its brightest decades, where σ² fell to −0.08 GM/R³, and came back. How bright it is there hangs on
the last 10⁻⁵ Msun under the envelope: all along the cliff the gradient is within some 5% of what makes it convective, and with
the layers up to a tenth short of that mixed as well L came out 15% lower.

*Tried, not kept*: the heat spread over 3, 10 or 30 falls, no better than over one; steps no shorter than half a fall; the
density of freshly mixed layers told from their pressure for a better start; after seven halvings the step started over at its
full length with the cells split again; longer corrections of ln ρ where it hardly counts in the pressure.

**What had been tried on the cliff.** None of it got 1.5–2.5 Msun across; what was still in the code is gone with the floating
mesh, which left it nothing to do:
- a soft cap on the superadiabatic gradient so that the density never rises outward (∇ ≤ 1/χT): no effect there (∇ ≈ ∇ad already),
  but it changed the surface of red giants (R of the Sun by 0.08%) and added noise
- `newton.maxStep` 2 and 5: fewer failures, the same steps; the allowances of L, R and Teff relaxed 30 times: Newton failed at dt
  ≳ 0.02 yr
- shedding 2% of the envelope a step whatever dt: the steps collapsed to 10⁻¹¹ yr; stripping it at once to 10⁻²–10⁻³ Msun: no
  convergence, or the same cool giant with the same layer
- ln P instead of ln ρ as the unknown of the cells where radiation gives more than half of the pressure: 23 times as fast on the
  stalled 2.5 Msun for two years of the star, then the same stall; 2 Msun gained 10%
- the Lagrangian cells of the cliff split finer, linearly in mass or along its hydrostatic structure (dm ∝ r⁴P d ln P): the cliff
  came out smooth over ~20 cells, and the very next step failed, down to 10⁻⁶ yr: once drawn finely it had to move through cells
  that could not move
- a failing step reached by continuation in dt (solved for dt/64 first, then for dt stretched back two- to fourfold at a time,
  each solve from the last): off the tip with 2.5 Msun, not across, at some 470 Newton iterations a step instead of 20. At the
  peak of a helium flash it found another branch of the equations, with 10⁻³ L☉ at the surface and the flash held inside. A race
  between it and halving the step, each going on for 1000 iterations at a time as long as it carried the star farther, was better
  than either and still crawled
- moving mass from the envelope into the cells under the cliff as fast as the shell burnt it, and carrying the trend of the cells
  over to the refined mesh: no gain, as the cliff moves for other reasons than the burning

What stays from stage 5, which got the Sun, 1 and 1.2 Msun off the branch on the old mesh: a mesh of up to 4 times `cells` with ln
κ among its criteria (above), and the **Eddington cap** on ∇ (`physics.gradient`, ∇ held softly below 1/4(1 − β)), needed near
6000 K, where the hydrogen ionization zone of the thin envelope is super-Eddington locally. An MLT++ gated by β and λ (convection
made efficient only where β < 0.35–0.45 and λ = κL / 4πcGm > 0.5–1, as in MESA) changed nothing there: the gas pressure still
rules, but the opacity peak of hydrogen makes radiation carry more than the Eddington flux.

**Heat out of nothing** (after stage 5; corrected). The heat of a shell is −(Δu + ∫P dV) over a step, and the work was taken as
the mean of the pressures at the two ends times ΔV. That holds for small changes. But as a star loses its envelope, matter settles
from the swollen base of the envelope onto the burning shells, across the cliff, and in a long step it may be squeezed a
hundredfold. Squeezed 300 times along its adiabat, which gives no heat at all, a gas of 2·10⁵ K then seemed to take 60 times the
work it takes, and the rest came out as heat. An energy balance over the steps showed it: of the light of 2.5 Msun stalled at 6700
K 61% was paid for by nothing, of 2 Msun at 6400 K 32%, of 2.5 Msun at 4600 K 5%. This false light swelled the envelopes at the
Eddington limit and starved the hydrogen shell. In the tracks of 1 and 1.2 Msun of stage 5, whose steps were reached by
continuation and long, it raised L by a quarter to a third on the way from 4000 to 4800 K (1 Msun: from 3860 to 5270 L☉, burning
3350), and with L the wind, so that they reached 7080 K too soon. Now the work is taken along a power law between the two ends,
ln(V/V₀) times the logarithmic mean of PV and P₀V₀ (`star.work`): 2·10⁻⁴ off for the squeeze of 300 times. Nothing changes where
the steps are small: the helium flash of 1 Msun by 10⁻⁹, a thermal pulse by 1%.

**A shell that did not die.** The 2.5 Msun of stage 5, stalled at 12 000 K, burnt no hydrogen any more, and its light came from
the base of its envelope: a dead shell under an inflated envelope at the Eddington limit, as it seemed, and a case for physics
that keeps envelopes from inflating. It was the false heat. On the floating mesh, with the heat right, the shell of 2.5 Msun makes
96% of the light all the way across.

**The superwind fades in its logarithm.** Between pulsation periods of 100 and 50 days (`evolution.wind`) the rate goes over to
that of Reimers linearly in its logarithm. Linearly in the rate itself, the superwind blew the envelope of 2.5 Msun away within
the fade, from 1.6·10⁻⁴ to 10⁻⁵ Msun in three years.

**Light that outweighs the star** (2026-12-25). 4 and 5 Msun used to end as they got hot, at 136 000–151 000 K and 15 000–18 000
L☉. There iron makes the outer gas so opaque that the light pushes 1.2–1.8 times harder than gravity pulls:
- no atmosphere is in balance then, and a real star blows a dense wind. Now, on stars hotter than 80 000–100 000 K, the light
  holds up at most 95% of the weight of the atmosphere, coming to that smoothly from 90% on, and what it could do beyond is left
  to the wind. 4 Msun then went on to 303 000 K and down to a white dwarf of 10⁻³ L☉, 1000 steps without a failed one
- under the photosphere convection carries what the light cannot (the Eddington cap, above), and the star can be in balance, but
  only with a swollen skin: at 5 Msun 10⁻¹¹ Msun of gas, 0.3% of the pressure its own, filled the outer half of the radius. As
  the star shrank, that balance was lost at 97 000 K, the skin fell from 0.5 to 0.25 R☉ within half an hour, and there Newton
  failed at steps of a second. Such a skin could not stand still anyway: the wind of that nucleus, 2·10⁻⁷ Msun a year, would
  have to go through its thinnest layer at 190 km/s, more than three times the speed of sound in its gas. Models of Wolf–Rayet
  stars swell like that too, and are compact again with a wind strong enough to leave the skin at the speed of escape (Petrovic
  et al. 2006), which would take six times more here. So from 80 000–100 000 K on, where that balance ends by itself, the same
  95% hold for the layers below the photosphere. There the star jumps from the one balance to the other, 4 Msun from 0.68 to
  0.19 R☉ and from 80 000 to 153 000 K within two months, 5 Msun from 0.96 to 0.10 R☉ and from 72 000 to 220 000 K in one step
  of a week. From there 5 Msun went on in steps of half a year, 4 Msun of a year
- *tried*: the rule from 8000–12 000 K on, where winds driven by light begin. It took hold of the hydrogen that ionizes under the
  surface, too, and moved 1 Msun by up to 8% in its crossing; and from 20 000–30 000 K on 5 Msun fell from 9 to 0.1 R☉ within two
  days and skipped three years of its crossing

What it costs: for the century or so in which such a nucleus is that bright, its radius and Teff are those of the layers under
its wind, not of the wind that one would see. On nuclei hotter than 80 000 K the light could hold up to 1.4, 1.8 and 1.6 times
the weight at 5, 4 and 3 Msun, for some 20, 75 and 400 years, and up to 3–4 times at 2 and 2.5 Msun, for ten thousand years and
more, as their surfaces of helium and carbon count as five times the metals; stars below 2 Msun hardly feel the rule.

**A late flash that takes in hydrogen** (stage 5). On the white dwarf track at 110 000 K, a last helium shell flash (a very late
thermal pulse) grows a convective zone from q = 0.950 up into the hydrogen layer (from q = 0.9989). Mixed at once down to 2·10⁸
K, X ~ 10⁻⁸ gives ε_CNO ~ 5·10⁸ erg/g/s over 0.03 Msun, ~6·10⁶ L☉, and Newton fails. In real stars the protons burn on the way
down, within seconds, at the top of the zone, and the hydrogen flash splits it (the born-again stars such as Sakurai's object);
that needs mixing at a finite speed coupled with the burning. The formula for the CNO cycle is also wrong there: above ~10⁸ K
the cycle is limited by its β-decays (ε ≲ 6·10¹⁵ Z_CNO erg/g/s), not by the proton captures. Fix: a zone whose base is hotter
than 10⁸ K mixes in two parts, below and above the edge of the hydrogen-free core (X < 10⁻¹⁰, see below). A barrier for all
zones (a Ledoux criterion at that edge) did the same but stopped the second dredge-up of 4–5 Msun, whose envelope reaches into
the helium core at a few 10⁷ K (5 Msun: the core from 1.18 to 0.93 Msun, Xs from 0.675 to 0.630). With the barrier, the Sun's
flash of that stage went on: a cooler zone above it mixed the hydrogen layer with the helium below (the surface dropped from X =
0.70 to 0.52), the star swelled back to 6000 K and 65 R☉ for a few centuries, and returned. Since 2026-12-25 no flash mixes that
layer while it burns (The skin rule in a late helium flash, above, and the next paragraphs).

**The last of the hydrogen in a late flash** (2026-12-24). That edge was first taken at X = 10⁻⁴. It did for flashes that come
while hydrogen still burns, as under a burning shell X falls off steeply. But 2.5 Msun had its last flash on the way down to a
white dwarf, the shell dead, and under it lay a tail of hydrogen, X from 10⁻⁴ down to 10⁻³⁰ over 10⁻⁴ Msun. The zone of the
flash took 7·10⁻¹⁰ Msun of it in, which at 228 MK shone with 1.6·10⁷ L☉ in a model that has it all there at once, and Newton
failed. With the edge anywhere from 10⁻⁸ to 10⁻²⁰, and Newton's cycles broken (The solver), the star goes through, 58 of 1479
steps failing, and is a giant again of 104 R☉ at 5500 K, with X = 0.13 at its surface.

**Cooler zones above a late flash** (2026-12-24). 0.9 Msun had its last flash as a cooling white dwarf of 300 L☉. As the flash
waned, a second convective zone split off the top of its own, from q = 0.9936 to 0.9986, with 37 MK at its base. That is cooler
than 10⁸ K, so it mixed across the edge of the hydrogen, which it handed down with X = 0.06. In the next step the two zones were
one, then two again, each time with more hydrogen lower down; within nine steps it made 60 L☉, twice what the star shone, and
Newton failed. Fix: while a zone hotter than 10⁸ K burns, the zones above it do not mix across that edge either. The star goes
through its flash without a failed step. The rule can matter only where a convective zone lies above another one and reaches the
hydrogen: all such stretches of the other stars were taken again and came out the same to the last digit.

**A flash right under the hydrogen** (2026-12-25). 2 Msun had its last flash 7800 years after it left the branch, already down
to 107 L☉ at 104 000 K a year before its peak, and as such late ones are, a strong one: 7.6·10⁶ L☉ in helium. Its convective
zone came up to the edge of the hydrogen, and 4·10⁵ L☉ went on from there into a layer of 3·10⁻⁴ Msun that had shone with a
hundred. Convection carried them further, but as the front of the heat went out through the layer it left a stair of four or
five zones with thin quiet layers between them, which joined and parted from one step to the next. Each time their hydrogen was
mixed at once, X = 0.27 with 0.41 at 2·10⁷ K, and a leap in the composition stays the same however short the step: the steps
fell from two days to a fiftieth of a second within six of them. 1 Msun, which had gone through its flash of 3·10⁵ L☉ in one
run, failed in the same way in another that differed from it in the fourteenth digit.
- *tried*: the thin quiet layers mixed as well, up to 0.2 or 0.5 pressure scale heights. The stair went, but Newton's iterations
  came to turn round and round at the front
- while the zone of the flash comes within a pressure scale height of the hydrogen of a star that has left the branch, nothing
  above that edge mixes (`flashBelow`). None of that hydrogen may go down into the flash here anyway; the heat goes up as
  before. Both stars go through and swell into giants. 1 Msun keeps the hydrogen of its surface for good, 2 Msun keeps it
  through the flash and loses it as a giant, when its convective envelope reaches down into the helium and carbon. 0.9 Msun,
  whose flash comes while it is still a giant, stays the same to 10⁻¹²

**Massive envelopes.** 15 Msun crossing to a red supergiant at 5400 K and 7 Msun on a blue loop at 6500 K: Newton cycles in the
outer envelope, where the hydrogen ionization zone is super-Eddington locally (λ = L κ / 4πcGm up to 4) and the density inverts (∇
up to 4.6). Tried for the supergiants: a step floor of 0.01 yr instead of 1 yr; a damped retry (maxStep 0.03, 120 iterations); an
Armijo line search on the sum of squared residuals below a year. None got through; all *reverted*. A restart from a snapshot did
get through once, which was luck: the outcome depends on the mesh after `refine`. With Reimers alone and the stop at carbon
ignition, 10 and 15 Msun now reach 600 MK.

3, 4 and 5 Msun, which stopped in their thermal pulses with 0.4–1.5 Msun of envelope left, and 7 Msun, which stopped on the early
AGB, where its hydrogen shell comes back to life, go through all that on the floating mesh (above). 7 Msun then crawled through the
last of its envelope, which it should never have come to:

**Carbon that ignites off the center** (2026-12-25). A track ends where carbon ignites, at 600 MK, and only the center was
looked at. It is the hottest point of 10 and 15 Msun, but not of 7 Msun, where neutrinos cool the degenerate middle of the core:
during the second dredge-up, as the center cooled from 560 to 190 MK, the hottest point, 0.06 Msun out at first and 1 Msun at
last, rose to 945 MK, and the run went on for 57 000 years past 600 MK, without the burning that would have begun. By the rate
of Caughlan & Fowler (1988) carbon gives as much as the neutrinos of the plasma take at 530–580 MK, whatever the density from
10⁵ to 3·10⁷ g/cm³. At 600 MK it would give eight times as much at the hottest point, and in the whole core 15 000 L☉ against
the 3600 of the neutrinos. The star comes to 560–570 MK with 1.04–1.06 Msun of carbon and oxygen in its core, which is what the
lightest white dwarfs of oxygen and neon have in models that burn carbon, 1.06 (Doherty et al. 2015). Now the hottest point
counts, wherever it is, and 7 Msun ends in its second dredge-up. What it did later, the superwind that took 5 Msun of it within
24 000 years and the last 0.3 Msun that no step got through, was the life of no star: one whose core burns goes on as a
super-AGB star.

## The first thermal pulses and the lengths of the steps

The thermal pulses grow out of a slow swing of the helium shell, of some 30 kyr at 2.5 Msun. A scheme of first order in the step,
as the heat of the shells had it here until 2026-12-25, damps such a swing or drives it, so the first pulses hung on the lengths
of the steps. The peaks of the helium shell on the AGB, in 10³ L☉, each 30–70 kyr after the last (with the physics of 2026-12-23):

| Steps | 1.2 Msun | 2.5 Msun |
|---|---|---|
| as they were | 6, 810, 1 | 0.9, 32, 110, 160, 570, 760, 1600, 2100 |
| half as long | 0.7, 0.9, 82, 37, 170, 320 | 0.8, 1.3, 170, 29, 290, 270, 860, 1000 (ended there) |
| a quarter as long | | 0.8, 0.8, 1.9, 250, 14 (ended there) |
| as they were, the heat to second order | 0.7, 18, 62, 74, 290 | 0.8, 1.0, 120, 40, 300, 330, 990, 1300, 2100 (ended there) |
| half as long, the heat to second order | 0.6, 0.8, 49, 39, 90, 250 | 0.8, 0.9, 17, 93, 70, 290 (ended there) |

Strong and weak pulses may take turns at first whatever the steps, and did on the old mesh as well (8, 430, 3, 690, 110 at 2.5
Msun). With every pulse the runs come closer together: from the ninth to the last those of 2.5 Msun on the old and the new mesh
agreed, at the same mass of the core, within a tenth in strength and 1% in time. So stars that go through many pulses forget how
they began. 1–1.5 Msun lose their envelopes within the first few, and for them it matters: 1.2 Msun left the branch after three
with the steps as they were and after six with steps half as long, as a white dwarf of 0.572 or 0.575 Msun.

**The heat to second order** (2026-12-25). From the end of the burning of helium in the center on, once that is degenerate, the
rate of the heat at the end of a step is the mean over the step plus its change since the last one times dt / (dt + the last
dt), which is BDF2 for steps of any length, in the cells that keep their matter (`previous.w`, `gave` in `star.solve`). A white
dwarf cooled over 360 000 years in 6, 12 and 24 steps comes to 1.50247, 1.50127 and 1.50097 L☉, and to 1.50745, 1.50419 and
1.50254 with the first order: the error falls fourfold instead of twofold as the steps are halved, and six steps do better than
twenty-four did. The next pulse of 1.2 Msun after a given model comes after 66.6 kyr, after 65.7 and 65.5 with steps half and a
quarter as long; with the first order it came after 68.9. The steps between the pulses, which the growth of the core holds, are
half as long as before for it, by the width of the burning shell: 2% off in time, not 5%.

## Sensitivities worth knowing

- The core mass at the flash: a core 1% hotter ignites helium ~0.003 Msun earlier (from Tmax rising ~360 MK per Msun of core).
- `shellStep` 0.5 halves the red giant branch at −1.5% in Tmax at 900 L☉; 400 cells instead of 600 stall the shell.
- Blue loops appear or not with small changes: stage 3 had none at 5–7 Msun; stage 4, with winds and other small changes, had
  them at 7–15 Msun; now 7 Msun loops out to 7700 K and 10 Msun to 10 600 K, while 5 and 15 Msun stay red.
- The overshoot sets the lifetimes: with one value for stars of every mass, against those of Hurley et al. at 1.2–15 Msun, 0
  gives 0.77–0.86, 0.15 gives 0.91–0.95, 0.2 gives 0.95–1.00, 0.25 gives 0.99–1.05, 0.35 gives 1.05–1.15 (what observations say
  of it: [limits.md](limits.md)). With the CNO cycle as it was before 2026-12-24 they were up to 6% longer. Since 2026-12-25
  `overshoot` is the value from 2 Msun on, for hydrogen, and 1.2 and 1.5 Msun have 0.78 and 0.83 of their lifetimes.
- Whether and when a star past the AGB has a last helium flash hangs on the steps taken: 1 Msun of the same physics had one at
  92 000, 78 000 and 86 000 K and none at all in runs that differed only in how steps were taken. What follows from the phase of
  the pulses (how hot the star is at its flash, how long its loop lasts, how large it gets on the AGB: the Sun 1.24, 1.32 and
  1.35 AU with the same winds) is one draw of many; the mass of the white dwarf (0.558–0.559 Msun in those runs) is not. Its
  cooling is, in part: what hydrogen the flash leaves it burns on for hundreds of millions of years. Over 21 white dwarfs of
  0.534–0.603 Msun from four sets of runs the time to 10⁻³ L☉ is 761 Myr, and 7.3 Myr more for every percent of the light that
  hydrogen gives between 0.1 and 10⁻³ L☉, with a scatter of 19 Myr.
- The wind of the red giants sets how large the Sun grows: with Reimers' η = 0.1 it comes to the asymptotic branch with 0.94
  Msun, goes through five pulses and grows to 1.80 AU; with 0.3 it came with 0.80, had three pulses and grew to 1.35 AU.
- Runs are deterministic: the same code and settings repeat a track step for step, also when it was stopped and carried on. Any
  change in the last digits of the microphysics, such as those above, shifts the steps: the track agrees, not digit for digit.
