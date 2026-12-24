# Numerics: problems, fixes, and what did not work

Each entry: what was seen, why, what fixed it. Entries marked *open* are not solved; *tried, reverted* lists attempts that made
no difference or made things worse, kept here so they are not tried again blindly.

## The solver and the Jacobian

- **Singular Jacobian at 800 cells.** The hydrostatic residual P(k) − P(k+1) − ... underflowed in finite differences near the
  surface, where P is ~10⁻¹² of the central. Fix: the residual in logs, ln P(k) − ln(P(k+1) + ...).
- **Slow Newton, 10–16 iterations a step.** Three causes: L corrections were measured against L itself, which is ~0 in a
  degenerate core; L was damped like the logs, so a burning shell passing through a cell took many iterations; each step started
  from the last model. Fixes: L measured against at least a tenth of the surface L; L not damped (it enters the equations
  linearly); the start extrapolated from the change over the last step (as MESA does). Now 3–6 iterations.
- **Noise-limited convergence in short steps** (stage 4). With dt of hours, ε_grav = −(Δu + P̄Δ(1/ρ))/dt turns the last digits
  of the equation of state (~10⁻¹² of u) into ~10⁻³ L☉ per cell, and Newton stalled with corrections of ~10⁻⁵ of L. Fix: L
  converges to 10⁻⁴ of itself (scale ×10⁴); the logs still to 10⁻⁸.
- **Newton cycles between a few points** in the hydrogen ionization zone of supergiant envelopes (corrections 0.15, 0.07, 0.08,
  repeating, undamped). *Open*; see the envelopes below.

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
  (`resourceLimits` in `pool.js`) keeps a thread near 100 MB instead of 180, for 4% of the time.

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
  T⁴⁰) read as a burst of heat, and a step failed every few steps (with the mesh frozen, 2 failures in 80 steps).
  Fix: the mesh of the helium core is held while the phase is 'helium flash', while L_He > L, or while L_He (above 1% of L)
  changes by more than 2% a step. Holding the whole star instead failed after the flash: the envelope shrinks from 190 to
  10 R☉ in a few thousand years and its cells must follow.
- **The 0.9 Msun flash** fails at its peak in the envelope (block ~768, ln ρ), which is still refined then. *Open*. Tried in
  stage 5 from a snapshot: the stage-5 code (ln κ in the mesh, local interpolation) and, on top, holding the whole mesh while
  L_He > L both fail the same way: at L_He ≈ 2·10⁹ L☉ the surface L jumps by 15% within a step of hours, which no flash can do
  to the surface of a red giant in that time, then Newton fails in the outermost blocks (and an opacity lookup meets NaN).
- **The mesh full on the AGB** (stage 5): `refine` kept the mesh under twice `cells`; the thermal pulses leave steps of
  composition below the hydrogen shell that each hold cells, the cap was reached, and the base of the envelope got none. Now 4
  times `cells` (the Sun's post-AGB models hold ~1500 cells).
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
- ε_grav in the energy form and in the entropy form (−cP T (d ln T − ∇ad d ln P)/dt) gave the same red giant cores; the energy
  form is kept, as it holds however far a shell moves in a step.

## The helium flash (stage 4)

What makes it go through: the core-mesh hold, L to 10⁻⁴, the step floor at 10⁻⁶ yr (steps reach ~10⁻⁴ yr at the peak), and
the dt criterion on ln(L_He + 10⁻³ L) (10% a step). The flash and subflashes of the Sun take ~2100 steps.

## Winds and envelopes

- **The envelope base was found wrong**: the outermost cells, above the convective envelope, never mixed and kept X = 0.70 while
  the envelope had 0.68 after the first dredge-up, so "X ≥ 0.99 Xs" stopped at the surface. Fixes: a convective zone within 10⁻³
  of the mass of the surface mixes the skin above it; the base is where X falls below 0.9 Xs.
- **The skin rule on a white dwarf** (stage 5): its whole hydrogen layer is ~3·10⁻⁴ of the mass, so a thin convective zone at
  70 000 K just under it (q = 0.99971) counted as reaching the surface and mixed the layer with the helium below, again and
  again: the surface fell from X = 0.52 to 0.43. Now the skin is mixed only if it holds less mass than the zone.
- **Blöcker's wind on red supergiants** (10, 15 Msun): it grows as L^3.7 and blew 9 Msun off 15 Msun in 13 000 years. It is
  meant for AGB stars: now only with a degenerate center (η > 3). On 1–3 Msun this changes nothing: wherever Blöcker exceeds
  Reimers there, η_c ≥ 15.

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
of the envelope, to 10⁻³ in X, C and O, or to 0.05 where it is colder than 10⁷ K, so that the flow blurs nothing that burns. Cells
are still split and merged, but along ln P and only in the first guess of a step: the heat is told from the model before on its
own mesh, so a split costs nothing.

Newton converges quadratically there, in 4–7 iterations. The energy of the star adds up within 4·10⁻⁴ of its light, through a late
helium flash too (0.2–0.6% in the worst states: 5 Msun losing its last envelope, a loop of 1.5 Msun with an uneven one), where the
old mesh left 0.2–9% past the tip. The number of cells hardly matters: on 600 and on 1200, 2 Msun takes 0.76 kyr from an envelope
of 1% to 7080 K, and 4.80 kyr more to its hottest point. And where the old mesh worked, the two agree: the next thermal pulse of 1
Msun comes 0.3–0.5% sooner on the floating one, as strong and on the same core, and its late flash 71.8 kyr after that state, as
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
  mesh.)
- *Tried, not kept*: shortening each correction until the next one comes out smaller (the natural monotonicity test of Deuflhard).
  It helped where the digits were lost, and failed at the edges of the convective zones of the thermal pulses, where a whole
  correction jumps over the bend in ∇ and a shortened one stays before it. Masses changed by factors instead of sums, and 900 or
  1200 cells: no gain.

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

**A late flash that takes in hydrogen** (stage 5). On the white dwarf track at 110 000 K, a last helium shell flash (a very late
thermal pulse) grows a convective zone from q = 0.950 up into the hydrogen layer (from q = 0.9989). Mixed at once down to
2·10⁸ K, X ~ 10⁻⁸ gives ε_CNO ~ 5·10⁸ erg/g/s over 0.03 Msun, ~6·10⁶ L☉, and Newton fails. In real stars the protons burn on
the way down, within seconds, at the top of the zone, and the hydrogen flash splits it (the born-again stars such as Sakurai's
object); that needs mixing at a finite speed coupled with the burning. The formula for the CNO cycle is also wrong there: above
~10⁸ K the cycle is limited by its β-decays (ε ≲ 6·10¹⁵ Z_CNO erg/g/s), not by the proton captures. Fix: a zone whose base is
hotter than 10⁸ K mixes in two parts, below and above the edge of the hydrogen-free core (X < 10⁻⁴). A barrier for all zones
(a Ledoux criterion at that edge) did the same but stopped the second dredge-up of 4–5 Msun, whose envelope reaches into the
helium core at a few 10⁷ K (5 Msun: the core from 1.18 to 0.93 Msun, Xs from 0.675 to 0.630). With the barrier, the Sun's
flash still goes on: a cooler zone above it mixes the hydrogen layer with the helium below (the surface drops from X = 0.70 to
0.52), the star swells back to 6000 K and 65 R☉ for a few centuries, and returns.

**Massive envelopes.** 15 Msun crossing to a red supergiant at 5400 K and 7 Msun on a blue loop at 6500 K: Newton cycles in the
outer envelope, where the hydrogen ionization zone is super-Eddington locally (λ = L κ / 4πcGm up to 4) and the density inverts (∇
up to 4.6). Tried for the supergiants: a step floor of 0.01 yr instead of 1 yr; a damped retry (maxStep 0.03, 120 iterations); an
Armijo line search on the sum of squared residuals below a year. None got through; all *reverted*. A restart from a snapshot did
get through once, which was luck: the outcome depends on the mesh after `refine`. With Reimers alone and the stop at carbon
ignition, 10 and 15 Msun now reach 600 MK.

3, 4 and 5 Msun, which stopped in their thermal pulses with 0.4–1.5 Msun of envelope left, and 7 Msun, which stopped on the early
AGB, where its hydrogen shell comes back to life, go through all that on the floating mesh (above). 7 Msun then crawls from 0.2
Msun of envelope on. Its gas pressure is down to 0.03% of the whole at the iron bump, so the density follows from a small
difference of large terms; Newton's corrections there fall as 10², 10⁻¹, 10⁻⁶, 10⁻⁸ and then jitter at 10⁻⁸–2·10⁻⁷ without getting
below the tolerance of 10⁻⁸ but by chance ([roadmap.md](roadmap.md), problem 4).

## The first thermal pulses and the lengths of the steps

The thermal pulses grow out of a slow swing of the helium shell, of some 30 kyr at 2.5 Msun. A scheme of first order in the step,
as the heat of the shells has it here, damps such a swing or drives it, so the first pulses hang on the lengths of the steps. The
peaks of the helium shell on the AGB, in 10³ L☉, each 30–70 kyr after the last:

| Steps | 1.2 Msun | 2.5 Msun |
|---|---|---|
| as they are | 6, 810, 1 | 0.9, 32, 110, 160, 570, 760, 1600, 2100 |
| half as long | 0.7, 0.9, 82, 37, 170, 320 | 0.8, 1.3, 170, 29, 290, 270, 860, 1000 (ended there) |
| a quarter as long | | 0.8, 0.8, 1.9, 250, 14 (ended there) |
| as they are, the heat to second order | 0.7, 18, 62, 74, 290 | 0.8, 1.0, 120, 40, 300, 330, 990, 1300, 2100 (ended there) |
| half as long, the heat to second order | 0.6, 0.8, 49, 39, 90, 250 | 0.8, 0.9, 17, 93, 70, 290 (ended there) |

Strong and weak pulses may take turns at first whatever the steps, and did on the old mesh as well (8, 430, 3, 690, 110 at 2.5
Msun). With every pulse the runs come closer together: from the ninth to the last those of 2.5 Msun on the old and the new mesh
agree, at the same mass of the core, within a tenth in strength and 1% in time. So stars that go through many pulses forget how
they began. 1–1.5 Msun lose their envelopes within the first few, and for them it matters: 1.2 Msun leaves the branch after three
with the steps as they are and after six with steps half as long, as a white dwarf of 0.572 or 0.575 Msun.

**The heat to second order** was tried on a copy of the code: at the end of a step the heat flows at the mean rate of this step
plus its change since the last one times dt / (dt + dt of the last), which is BDF2 for steps of any length. The next pulse of 1
Msun after a given model then comes after 20.32, 19.69 and 19.54 kyr with the steps as they are, 1/2 and 1/4 as long; with the
heat as it is, after 18.40, 18.79, 19.11 and, with 1/8, 19.30 kyr. Both head for 19.5 kyr. With steps half as long the one is 1%
off, the other 4%. It is the next thing to put in ([roadmap.md](roadmap.md), problem 5).

## Sensitivities worth knowing

- The core mass at the flash: a core 1% hotter ignites helium ~0.003 Msun earlier (from Tmax rising ~360 MK per Msun of core).
- `shellStep` 0.5 halves the red giant branch at −1.5% in Tmax at 900 L☉; 400 cells instead of 600 stall the shell.
- Blue loops appear or not with small changes (stage 3 had none at 5–7 Msun; stage 4, with winds and other small changes,
  has them at 7–15 Msun).
- The overshoot sets the lifetimes: against those of Hurley et al. at 1.2–15 Msun, 0 gives 0.79–0.89, 0.15 gives 0.95–0.99, 0.2
  gives 1.00–1.06, 0.25 gives 1.03–1.10, 0.35 gives 1.10–1.22 (what observations say of it: [limits.md](limits.md)).
- Whether and when a star past the AGB has a last helium flash hangs on the steps taken: 1 Msun of the same physics had one at 92
  000, 78 000 and 86 000 K and none at all in runs that differed only in how steps were taken. What follows from the phase of the
  pulses (how hot the star is at its flash, how long its loop lasts) is one draw of many; the mass of the white dwarf (0.558–0.559
  Msun) and its cooling (847–858 Myr to 10⁻³ L☉) are not.
- Runs are deterministic: the same code and settings repeat a track step for step, also when it was stopped and carried on. Any
  change in the last digits of the microphysics, such as those above, shifts the steps: the track agrees, not digit for digit.
