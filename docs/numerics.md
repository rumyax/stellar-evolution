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

**The tip of the AGB** (*open* in stage 4, solved in stage 5). With the envelope down to ~0.05 Msun on a 0.6 Msun core at
7000–8000 L☉, the base of the envelope (T ≈ 1.5·10⁵ K, ρ ~ 10⁻⁸ g/cm³, the iron opacity bump κ ≈ 2) runs on radiation pressure
(β ≈ 0.26–0.35). Newton's corrections of ln ρ there hit the damping limit (0.5) step after step; steps that do converge are
~0.01 yr, and the surface L swings by ±30% over weeks. The superwind needs ~1000 yr to take the rest. Tried in stage 4:

- a soft cap on the superadiabatic gradient so that the density never rises outward (∇ ≤ 1/χT): no effect here (∇ ≈ ∇ad
  already), but it changed the surface layers of red giants (R of the Sun by 0.08%) and added noise; *reverted*
- `newton.maxStep` 2 and 5: fewer failures, but the steps stay at ~0.01 yr (limited by the swinging L)
- relaxing the L, R, Teff step allowances 30 times: Newton then fails at dt ≳ 0.02 yr
- shedding 2% of the envelope a step regardless of dt: the steps collapsed to 10⁻¹¹ yr (the mass loss per step does not shrink
  with dt, the changes it causes do); *reverted*
- stripping the envelope at once to 10⁻³ or 10⁻² Msun, or by 30% stages with a near-equilibrium solve (dt = 10⁴ yr, 200
  iterations): no convergence, or the same cool giant with the same layer
- what remained to try then: ln P instead of ln ρ as the unknown of the cells (P is well defined where ρ is not), or convection
  made more efficient where radiation pressure dominates (MESA's MLT++)

What solved it (stage 5) was the mesh, not the variables: with the cap at 4 times `cells` and ln κ among the criteria (see the
mesh above), the base of the envelope is resolved and the tip goes through at steps of years. The crossing to the hot side
then stalled near 6000 K, where the hydrogen ionization zone of the thin envelope is locally super-Eddington: there the
**Eddington cap** on ∇ (`physics.gradient`, ∇ held softly below 1/4(1 − β)) got it through. A first MLT++ gated by β and λ
(convection made efficient only where β < 0.35–0.45 and λ = κL / 4πcGm > 0.5–1, as in MESA) changed nothing, the runs went
step for step as without it: the trouble was near the surface of the cool, thin envelope, where the gas pressure still rules
but the opacity peak of hydrogen makes radiation carry more than the Eddington flux.

**The tip of the AGB of 2–2.5 Msun** (stage 5, slow but not stuck). At 7000–8000 L☉, with the last ~0.008 Msun of envelope on
cores of 0.60–0.65 Msun, the steps stay at ~0.02–0.04 yr: Newton fails at the base of the envelope (ln ρ, correction > 1)
every third or fourth step, and dt halves each time and grows back by 1.25. The superwind takes ~3·10⁻⁵ Msun/yr, so leaving
the branch takes ~10 000 steps. Not the surface: a floor of a full G M M_env / R L on the steps changed nothing in 300 steps.
The final tracks of 1.5, 2 and 2.5 Msun ran out of their 20 000 steps there (the default `maxSteps` is now 50 000). Continued
from its restart, 2.5 Msun left the branch (1.0·10⁻³ Msun of envelope, 4600 K, 8800 L☉) and then stalled at steps of hours:
the base of its envelope at the iron bump (1.5–2·10⁵ K, ρ ~ 10⁻⁸ g/cm³, κ ≈ 1.4) runs on radiation pressure with β = 0.07–0.10
(the Sun's had 0.3), the Eddington cap holds ∇ at 0.26 against ∇rad = 0.4, and ln ρ, which the pressure hardly depends on
there, is what Newton cannot fix (blocks 585–593 of 797). *Open*: this is the case for ln P as the unknown of the cells.

**ln P as the unknown** (after stage 5, tried). In the cells where radiation gives more than half of the pressure, ln P
became the unknown instead of ln ρ, ρ following from P and T (`star.solve`, `unknown: 'auto'`); every other cell, and so every
star without such cells, is computed as before (the Sun at the zero-age main sequence to the last digit). On the stalled
2.5 Msun at 4600 K it went at once from 0.0004 to ~0.01 yr a step, 23 times as fast, for some 250 steps (2 years of the
star), and then stalled again at 10⁻⁴ yr with 6.3·10⁻⁴ Msun of envelope left; on 2 Msun at its tip it gained 10%. ln P in
every cell did no better, and fails from the first guess of a zero-age star where ln ρ converges no worse (0.6 Msun fails
from the polytrope either way). Kept as an option, ln ρ the default.

What stalls them is a cliff, not the variable: between the burning shells and the inflated envelope, T falls from 5·10⁶ to
3·10⁵ K and ρ by five orders of magnitude across four cells of 3.7·10⁻⁸ of the mass each, β from 0.6 to 0.07 (2 Msun: T from
4·10⁶ to 1.3·10⁵ K across ~20 cells). `refine` does not split them, being narrower than 4·10⁻⁵ in s. Allowing cells down to
10⁻⁸ in s to split where ln P and ln T change by much across them made things worse at once: the split cells, interpolated
linearly in mass, are far from equilibrium in so curved a profile (Newton's corrections of ln r reached 300), and both tests
failed within a few steps; *reverted*. Then a split along the hydrostatic structure (the new faces evenly in ln P between
those of the cell, their masses by dm ∝ r⁴P d ln P with ln r linear in ln P, ln T linear in ln P, ρ from the equation of
state, the volume shared by dm/ρ): it drew the cliff smoothly over ~20 cells (T 5·10⁶ → 2·10⁵ K, r 0.05 → 1.5 R☉, β 0.4 →
0.06), but the next step failed at once, down to 10⁻⁶ yr, with ln ρ or with ln P alike; *reverted*. Neither the split model nor
the unsplit one converges as a static star (no ε_grav) either, Newton's corrections growing to 10²–10³. So the cliff is no
local flaw: its cells are far from what the continuous equations want there (∇rad = 0.12 across it, where the cells fall
tenfold in T), and once it is drawn finely the faces above it, the whole inflated envelope, would have to move at once, which
an implicit step with ε_grav at small dt does not allow. What might: a relaxation of the envelope at a frozen core (a run of
steps of growing dt with the composition held, as MESA relaxes models), or keeping such envelopes from inflating (the
treatment of super-Eddington layers: turbulent pressure, porosity, or hydrodynamics).

**Continuation in dt** (after stage 5, an option: `evolve({ continuation: true })`). The stalled step of 2.5 Msun at 4600 K,
which Newton could take only up to 10⁻⁴ yr, solved by continuation from the same start (dt from 10⁻⁴ yr stretched ×1.5–4,
each solve from the last solution) reached 10 years in a minute, the model hardly changed (L from 9023 to 9709 L☉, R from 139
to 143 R☉): the long step has a solution near the start, which Newton just does not reach from it at once. One such step
alone did not unstall the evolution, so a failing step now tries this before halving dt. With it alone the steps stayed at
~0.02 yr, held by the Newton iterations (13–18 above `maxIterations` 15 shrink the next dt by 0.8); with `maxIterations` 30
they grew to 0.16 yr, and with no failure the star lost its envelope from 7.2·10⁻⁴ to 3·10⁻⁵ Msun in 12.5 years and left the
branch, 4800 → 6600 K. There the steps fell to 10⁻³ yr, held by L swinging 2–4% a step (6 envelope thermal times a step); a
floor of 30 such times on what the surface may impose (`surfaceFloor` 30) took it, still without failures, through
6600–11 700 K in 0.07 years while its wind took the envelope to 5·10⁻⁷ Msun. Around 12 000 K (25 R☉) it crawled: steps of
10⁻³ yr, Newton failing again at the base of the envelope (blocks 570–640, where the cliff is), Teff wandering between 11 800
and 12 700 K over 250 steps. A step reached by continuation costs some six times an ordinary one. The 3 Msun failure on the
thermally pulsing AGB is not helped: it fails at the same point.

**Continuation, where and with what guard.** Made the default for the rerun with the new winds, it went wrong twice. At the
peak of the helium flash of 0.9 Msun it converged to another branch of the equations: 10⁻³ L☉ and 71 K at the surface, the
flash's 2·10⁹ L☉ held inside; a step reached by continuation is now dropped if the surface L or R changed by more than a factor
of 1.65 (|Δ ln| > 0.5) against allowances of 2%. And in the flash of 1 Msun, steps reached by continuation, where halved steps
had gone before, took the star down another path to a failure at 12.1 Gyr; so continuation acts only from the tip of the AGB
on (no hydrogen nor helium in the center, the envelope below a tenth of the core), and every earlier phase is computed as in
the stage-5 runs.

**Continuation or halving: a race** (after stage 5). A step reached by continuation takes some 470 Newton iterations instead of
the 20 of an ordinary one. Used at every failure from the tip of the AGB on, it made 1 Msun crawl there: halving the steps carried
the star three times as far in the same time. But halving alone does not get 2.5 Msun off the tip: its steps stay at days, while
continuation lets them grow, one after the other, to years (21 years of the star a minute of computing, against 3.5). A rule by
the single step — continuation only where the last step could have been 30 times longer within its allowances — chose wrongly for
2.5 Msun (1 year a minute), as the gain builds up over many steps. So the two race: each goes on for 1000 Newton iterations at a
time, the one that carried the star farther for that work takes the next turn, and the other shows its pace anew every eighth
time. The race picks halving for 1 and 2 Msun and continuation for 2.5 Msun, and past the tip 1 Msun goes five times as fast as
with continuation always. It counts iterations, not seconds, so a run still repeats itself, also when carried on.

**Heat out of nothing** (after stage 5; corrected). The heat of a shell is −(Δu + ∫P dV) over a step, and the work was taken as
the mean of the pressures at the two ends times ΔV. That holds for small changes. But as a star loses its envelope, shells settle
from the swollen base of the envelope onto the burning shells, across the cliff where ρ rises by orders of magnitude, and in a
long step one of them may be squeezed a hundredfold. Squeezed 300 times along its adiabat, which gives no heat at all, a gas of
2·10⁵ K then seemed to take 60 times the work it takes, and the rest came out as heat. An energy balance over the steps showed it:
of the light of 2.5 Msun stalled at 6700 K 61% was paid for by nothing, of 2 Msun at 6400 K 32%, of 2.5 Msun at 4600 K 5%. This
false light swelled the envelopes at the Eddington limit and starved the hydrogen shell. In the reference tracks of 1 and 1.2
Msun, whose steps were reached by continuation and long, it raised L by a quarter to a third on the way from 4000 to 4800 K (1
Msun: from 3860 to 5270 L☉, burning 3350), and with L the wind, so that they reached 7080 K too soon. Now the work is taken along
a power law between the two ends, ln(V/V₀) times the logarithmic mean of PV and P₀V₀ (`star.work`): 2·10⁻⁴ off for the squeeze of
300 times, and the light of those stalled stars is paid for but for 9%, 0.7% and 0.2%. Nothing changes where the steps are small:
the helium flash of 1 Msun by 10⁻⁹, a thermal pulse by 1%. The entries that follow were written before; what they tell of the
light from the base of the envelope is at least in part this error.

What it leaves of the stall: 1.5 and 2.5 Msun still crawl, but on a mesh held as it is they go 5–6 times as fast (2 Msun does not), so
what `refine` does at the cliff is part of it. *Open*.

**What held 2.5 Msun at 12 000 K: a dead shell under an Eddington envelope.** At 12 700 K (23 R☉, 12 600 L☉) the star burns
no hydrogen at all: the layer rich in it (X > 0.6) is down to 5·10⁻⁷ Msun and starts at 1.5·10⁷ K, above ~6·10⁻⁵ Msun of
half-burnt matter, and what the star radiates comes from the contraction of those layers (the hydrogen burning gave 92% of L
at the tip of the AGB, 47% when it stalled at 4600 K, none from 6500 K on). Above them the envelope, from 0.5 to 23 R☉, runs
on radiation pressure (β 0.01–0.16), at the Eddington limit throughout (∇rad ≈ ∇ad ≈ 0.25, convective zones flickering in and
out), its base a cliff where β falls to 0.009; Newton's corrections there reach 10–1000 in ln ρ (and still 1–50 with ln P),
and only steps of minutes converge. The shell starved because the superwind went on: Blöcker's wind fades only from 8000 K,
and while the star crawled off the tip of the branch it took ~5·10⁻⁵ Msun a year, against ~10⁻⁷ Msun a year that the shell
burns, until the envelope was gone at 6500 K. Continued without it (Reimers alone) from the stalled model at 4600 K, the star
went 44 years in 100 steps of up to 0.7 yr without a single failure, its shell burning on: then the envelope is eaten by the
shell alone, over thousands of years. In the models of Miller Bertolami (2016), as in Vassiliadis & Wood (1994), the
dust-driven superwind dies as the star leaves the branch, its pulsation period falling with its radius.

**The superwind fading by the pulsation period, and a shell that dies anyway** (after stage 5). With the superwind fading
from a period of 100 to 50 days (`evolution.wind`), 2.5 Msun continued from the tip of the AGB keeps it down to 108 R☉
(5400 K) and loses it by 74 R☉ (6600 K); faded linearly in the rate it still blew the envelope away within the fade (from
1.6·10⁻⁴ to 10⁻⁵ Msun in three years), so it fades in the logarithm. But the hydrogen shell weakens long before: from 92% of L
at the tip to 63% after 27 years and ~0 after 50–90 years, while L stays at 8000–10 000 L☉ (in steps of 0.02 yr it had fallen
to 47% after 86 years; in steps of years it falls faster, an error that grows with dt). In the stalled model 36% of L is
released at the base of the inflated envelope (~10⁵ K), which contracts, and the shell, cooler by 8% (5.9 → 5.4·10⁷ K), burns
half as much (CNO ∝ T¹⁵): the inflated envelope near the Eddington limit takes over the luminosity. That points at problem 0b
of [roadmap.md](roadmap.md) rather than at the wind.

**The rerun: off the tip, stalled in the crossing** (after stage 5). With the new winds and continuation on by default,
1.5, 2 and 2.5 Msun leave the tip of the AGB within the run (after 13 700, 13 950 and 9980 steps from the zero-age main
sequence), and within 120–180 years stall again: 1.5 Msun at 4100 K (163 R☉, an envelope of 2.6·10⁻³ Msun), by steps of
0.07 yr; 2 and 2.5 Msun at 6400 and 6700 K (82 R☉, 2.4 and 1.6·10⁻⁵ Msun of envelope, 10 700 and 12 100 L☉ on cores of 0.60
and 0.64 Msun), by steps of 10⁻⁴ and 7·10⁻⁴ yr. 2 Msun took 13 000 steps over its last 9 years without gaining a degree; of
its 28 604 steps 6599 were reached by continuation, and 1568 failed (1.5 Msun: 2532 and 2245 of 14 805). So continuation
gets a star off the tip, not across: what holds 2 and 2.5 Msun is the inflated envelope of the test bench above. Their
luminosity, above what their cores give on the AGB (7000–7700 L☉ at the tip), was heat out of nothing (above).

**A thin envelope that rings** (stage 5). Past the AGB, an envelope of 10⁻³–10⁻⁴ Msun swings in L and R within days; the
surface allowances (L, R 2%, Teff 1%) cut the steps to minutes on the loop after a late flash. Fix: past the AGB (envelope below
1% of the core) the surface does not hold dt below a tenth of the envelope's thermal time G M M_env / R L, and steps that long
damp the ringing out. First applied from the AGB on: then 3 Msun failed in a thermal pulse with 0.7 Msun of envelope, where
G M M_env / R L is years to a century and the pulses need steps down to a hundredth of the floor (in the stage-4 run 2266 of
3 Msun's 8412 AGB steps were below it, none of 1 Msun's).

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

**Massive envelopes.** 15 Msun crossing to a red supergiant at 5400 K, 7 Msun on a blue loop at 6500 K, 4 and 5 Msun in a
thermal pulse with 0.7–1.5 Msun of envelope: Newton cycles in the outer envelope, where the hydrogen ionization zone is
super-Eddington locally (λ = L κ / 4πcGm up to 4) and the density inverts (∇ up to 4.6). Tried for the supergiants: a step floor
of 0.01 yr instead of 1 yr; a damped retry (maxStep 0.03, 120 iterations); an Armijo line search on the sum of squared residuals
below a year. None got through; all *reverted*. A restart from a snapshot did get through once, which was luck: the outcome
depends on the mesh after `refine`. With Reimers alone and the stop at carbon ignition, 10 and 15 Msun now reach 600 MK.

In stage 5, 3 Msun (which reached its AGB tip in stage 4) stops on the TP-AGB at 517 Myr with 0.66 Msun of envelope left, at
1.6·10⁴ L☉, 620 R☉ and 2600 K, cooler and brighter than the stage-4 track at the same envelope: Newton fails at the base of the
envelope (ln ρ, at the edge of the hydrogen-free core), the steps fall to minutes and the envelope shrinks from 620 to 500 R☉
within days. From its restart it fails at the same point without the hot-zone barrier, without the Eddington cap, and on
meshes of 700 and 800 cells (the 700-cell mesh blows the envelope up to 2500 R☉ first). *Open*. The 7 Msun of stage 4,
continued from its snapshot on the blue loop with the stage-5 code, gets through the loop, the second dredge-up (Xs from 0.675
to 0.59) and onto the AGB, and fails there at 4·10⁴ L☉ with 4.9 Msun of envelope.

## Sensitivities worth knowing

- The core mass at the flash: a core 1% hotter ignites helium ~0.003 Msun earlier (from Tmax rising ~360 MK per Msun of core).
- `shellStep` 0.5 halves the red giant branch at −1.5% in Tmax at 900 L☉; 400 cells instead of 600 stall the shell.
- Blue loops appear or not with small changes (stage 3 had none at 5–7 Msun; stage 4, with winds and other small changes,
  has them at 7–15 Msun).
- The overshoot sets the lifetimes: against those of Hurley et al. at 1.2–15 Msun, 0 gives 0.79–0.89, 0.15 gives 0.95–0.99, 0.2
  gives 1.00–1.06, 0.25 gives 1.03–1.10, 0.35 gives 1.10–1.22 (what observations say of it: [limits.md](limits.md)).
- When the last helium flash of a star past the AGB comes hangs on the steps taken: 1 Msun of the same physics flashed at 92 000 K
  with one way of taking failing steps and at 70 000 K with another. What follows from the phase of the pulses (how hot the star
  is at its flash, how long its loop lasts) is one draw of many; the mass of the white dwarf (0.558 Msun) and its cooling (856 and
  855 Myr to 10⁻³ L☉) are not.
- Runs are deterministic: the same code and settings repeat a track step for step, also when it was stopped and carried on. Any
  change in the last digits of the microphysics, such as those above, shifts the steps: the track agrees, not digit for digit.
