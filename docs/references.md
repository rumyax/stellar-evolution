# References

Works to check the model against as it grows, stage by stage: what each one gives and what of ours to hold against it. Collected
on 2026-12-24. Every entry was found in the records of arXiv (as DataCite keeps them) or in Crossref, its title, authors and link
checked there. The numbers come from the abstracts, those of the first table from the texts of the papers too; so read a paper
before leaning on it, and tune nothing to it: a mismatch is to be explained, on either side. The works the model is built on
(Iglesias & Rogers 1996, Blöcker 1995, Kippenhahn et al. 2012 and the like) are cited where they are used and not repeated here.

★ marks what to check first. "In the docs" tells whether the readme or these pages use the work already.

## Where the model stands against them

As of 2026-12-24, with the code of that day and the runs of 2026-12-23, whose numbers the [readme](../readme.md) gives. *Tried*
means on a copy of the code: nothing in the project was changed. How to repeat the trials is below the table.

| Quantity | Model | Literature | What follows |
|---|---|---|---|
| The CNO cycle | ¹⁴N(p,γ)¹⁵O by the old rate, S(0) = 3.15 keV b, on all of C, N and O (0.7 Z): 2.5% of the light of the Sun | S(0) = 1.68 ± 0.14 keV b (Acharya et al. 2025). In the Sun oxygen hardly takes part, and the cycle makes 1.3–1.5% of the light even at the old rate (Christensen-Dalsgaard 2021, Bahcall et al. 2001) | in low-mass stars about five times too strong: 1.9 by the rate, 2.7 by the oxygen. Tried with C and N alone: the star of the next row keeps as much hydrogen in its center as the codes find. But oxygen does join in as the center grows hotter (from some 17 MK: the last third of the main sequence of 1 Msun), so C, N and O want following one by one |
| 1 Msun of X = 0.70, Z = 0.02 against nine codes with the same physics: the old rates, no overshooting, no wind, α from the radius of the Sun | α = 2.48; at 7 R☉ 4865 K and 24.6 L☉. (The tracks of the readme, α = 2.0: 4622 K and 20.1 L☉) | α = 1.95–2.07; 4685–4742 K and 21.2–22.2 L☉ (Silva Aguirre et al. 2020) | far outside their spread, for two reasons, both tried: the CNO cycle and the photosphere (next row). With both mended α = 1.96, 4678 K and 21.0 L☉, at the edge of the codes. The first test to repeat after any change of the physics |
| Pressure at the photosphere | ⅔ g/κ with κ at τ = ⅔: 6.2·10⁴ dyn/cm² for the Sun | the same grey atmosphere, integrated from its top, gives 1.0·10⁵ | tried in `physics.photosphere`: at a given α a star like the Sun shrinks by 4.5%, and the calibrated Sun asks for α = 1.64 instead of 1.93. The calibration hides the error on the Sun, not on the giants |
| The Sun without settling | Y₀ = 0.2657; in the center 15.47 MK, 149.2 g/cm³, X = 0.352; convective from 0.734 R☉ | the model without diffusion of Bahcall et al. (2001): 0.2656; 15.45 MK, 148.6 g/cm³, 0.365; from 0.726 R☉ | the same star but for the hydrogen in the center (the CNO cycle: 0.365 once mended) and the convective zone. So settling explains the way from 0.726 to 0.713, not the rest |
| Opacity between the tables | interpolated in Z by its logarithm: 2.7% too low at the base of the solar convective zone, 0.5% in the center | it must be right to 1% for the depth of the zone to be right to 0.001 R☉; ways to interpolate the OPAL tables differ by 4% (Bahcall, Serenelli & Pinsonneault 2004) | κ itself is all but linear in Z, within 0.3% there. Tried in `opacityTables`: 0.731 R☉ instead of 0.734, and the Sun 2% fainter before Y₀ is tuned anew |
| ¹²C(α,γ)¹⁶O | 1.7 times Caughlan & Fowler (1988) | 1.2–1.3 times lower at 150–200 MK, where helium burns; even the upper bound is 3–7% lower (deBoer et al. 2017) | too much oxygen in the cores: take their table |
| Helium flash of 1 Msun without wind | a core of 0.470 Msun, log L = 3.44, the hottest point 0.19 Msun from the center | 0.462–0.472 Msun, 3.39–3.45, 0.16–0.19 Msun in four codes (the tips of the branch among the models of Silva Aguirre et al. 2020) | inside their spread. The new rate of ¹⁴N(p,γ) adds 0.002–0.003 Msun to the core and takes 0.02 off log L (Serenelli et al. 2017) |
| Mass lost on the red giant branch | 0.16, 0.12 and 0.08 Msun from 1, 1.2 and 1.5 Msun (Reimers, η = 0.3) | at the metals of the Sun 0.06 ± 0.01 (Li 2025) and 0.04 ± 0.01 Msun (Brogaard et al. 2024) from 1.0–1.3 Msun, and none from 1.6 Msun in NGC 6819 (Handberg et al. 2017) | two to four times too much: η near 0.1, as MIST has it. The 0.48 of McDonald & Zijlstra (2015) is that of metal-poor clusters. The Sun would keep 0.1 Msun more for the rest of its life |
| Early asymptotic branch against helium burning (R₂) | the time below ten times the light of the clump is 0.13, 0.11 and 0.11 of that of helium burning, for 1, 1.2 and 1.5 Msun | 0.117 ± 0.005 in 48 globular clusters (Constantino et al. 2016) | agrees, though those stars are lighter and poor in metals. The spacing of gravity modes is the sharper test (stage 4) |
| Time between thermal pulses | before the last pulse 70, 73, 77 and 50 kyr for 1.2, 1.5, 2 and 2.5 Msun; 28, 6.7 and 3.0 for 3, 4 and 5 Msun | 66, 70, 74 and 53; 32, 8.1 and 4.2 for the same cores and envelopes (Wagenhuber & Groenewegen 1998, eq. 11) | within 6% up to 2.5 Msun, 12–29% short above. Some 5–6% are the steps in time ([numerics.md](numerics.md)) |
| Masses left by 1–5 Msun | 0.558, 0.572, 0.588, 0.603, 0.643, 0.698, 0.841, 0.924 Msun from 1, 1.2, 1.5, 2, 2.5, 3, 4, 5 Msun | the white dwarfs within 40 pc (Cunningham et al. 2024): within 2% at 1–1.5 and 4–5 Msun, 6–7% above us at 2–3. Those of clusters (Miller et al. 2025): 11–12% above us at 3–5 | the observers differ by 0.12 Msun at 5 Msun, so no wind can be tuned to both. At 2 Msun both a weaker wind and the third dredge-up are candidates: Marigo et al. (2020) see carbon stars there leave up to 0.75 Msun |
| Hydrogen burning on cool white dwarfs | at 10⁻³ L☉ 12–25% of the light of the Sun, 1 and 2 Msun, on layers of 2–7·10⁻⁵ Msun | all but negligible for progenitors of Z = 0.01, whose layer settles at 8·10⁻⁵ Msun; up to 30% only for Z = 0.001 (Renedo et al. 2010) | not explained: ours burns far more on less. Compare with their figures 3 and 4 |
| Cooling to 10⁻³ L☉ | 794–892 Myr against 800 of Renedo et al. (2010) | two codes with the same physics agree within 2% (Salaris, Althaus & García-Berro 2013) | so the difference is physics or the start of the cooling, not numerics; their white dwarf of 0.55 Msun is the test to make |
| The Sun at the tip of the red giant branch | 2757 L☉, 3050 K, 188 R☉ = 0.88 AU, 0.17 Msun lost | 2730 L☉, 2602 K, 256 R☉ = 1.2 AU, 0.33 Msun lost (Schröder & Smith 2008) | the light agrees; the size hangs on the wind, α and the photosphere, which are to be mended first. Whether the Earth survives is open in the literature as well (Esseldeurs et al. 2026) |

The trials, to be repeated:
- the cycle: `0.255 * Z` in place of `0.7 * Z` in `burning`: of the metals of Grevesse & Noels (1993) 0.173 is carbon and 0.053
  nitrogen, and in equilibrium the carbon has turned into nitrogen, 0.173 · 14/12 + 0.053
- the photosphere: dP/dτ = g/κ − σTeff⁴/c for the gas, with T⁴ = ¾Teff⁴(τ + ⅔), by Runge–Kutta in 40 steps of ln τ from 10⁻⁴ to ⅔
- the tables: in `atZ` the logarithm of the mean of κ instead of the mean of its logarithms
- the star of the nine codes: X = 0.70, Z = 0.01715 without overshooting and with the α that gives it 6.95508·10¹⁰ cm at 4.57
  Gyr; with that α, X = 0.70 and Z = 0.02, on to 7 R☉ (11 s and 2 minutes). At 4.57 Gyr the first has 1.19–1.22 L☉ and X =
  0.280–0.295 in the center by the codes, 1.18 and 0.26 here, 1.20 and 0.287 with both mended. The second runs out of hydrogen
  in the center after 8.9–9.2 Gyr by the codes, 9.3 here, 9.8 with both mended: leaving oxygen out for good is no answer either

## Reviews to start from

| Work | Covers | For |
|---|---|---|
| ★ Christensen-Dalsgaard (2021), *Solar structure and evolution*, [arXiv:2007.06488](https://arxiv.org/abs/2007.06488) | the Sun from the equations to its oscillations and neutrinos; how a solar model answers a change of each piece of its physics (§4.2) | stages 1–2 |
| ★ Karakas & Lattanzio (2014), *The Dawes Review 2*, [arXiv:1405.0062](https://arxiv.org/abs/1405.0062) | the life of single stars up to some 10 Msun to the tip of the asymptotic branch, its nucleosynthesis and what is uncertain in it | stages 3–4 |
| ★ Saumon, Blouin & Tremblay (2022), *Current challenges in the physics of white dwarf stars*, [arXiv:2209.02846](https://arxiv.org/abs/2209.02846) | what is open in their equation of state, transport and opacities, written for those outside the field | stage 5 and on |
| Salaris & Cassisi (2017), *Chemical element transport in stellar evolution models*, [arXiv:1707.07454](https://arxiv.org/abs/1707.07454) | every kind of mixing, how codes put it in, with what free parameters | stages 2–5 |
| Joyce & Tayar (2023), *A review of the mixing length theory of convection in 1D stellar modeling*, [arXiv:2303.09596](https://arxiv.org/abs/2303.09596) | the theory derived, calibrated on the Sun and on other stars | stage 1 |
| Anders & Pedersen (2023), *Convective boundary mixing in main-sequence stars*, [arXiv:2303.12099](https://arxiv.org/abs/2303.12099) | mixing beyond convective cores: the prescriptions, how one converts into another, what observations ask for | stages 2–3 |
| Girardi (2016), *Red clump stars*, [doi:10.1146/annurev-astro-081915-023354](https://doi.org/10.1146/annurev-astro-081915-023354) | why the clump is narrow, how age and metals move it | stage 4 |
| Höfner & Olofsson (2018), *Mass loss of stars on the asymptotic giant branch*, [doi:10.1007/s00159-017-0106-5](https://doi.org/10.1007/s00159-017-0106-5) | the mechanism of these winds, models and measurements | stage 4 |
| Althaus, Córsico, Isern & García-Berro (2010), *Evolutionary and pulsational properties of white dwarf stars*, [arXiv:1007.2659](https://arxiv.org/abs/1007.2659) | how white dwarfs form, cool and pulsate | stage 5 |
| Buldgen et al. (2025), *The future of solar modelling*, [arXiv:2506.14514](https://arxiv.org/abs/2506.14514) | what limits the solar models of today | stage 2 |
| Doherty et al. (2017), *Super-AGB stars and their role as electron capture supernova progenitors*, [arXiv:1703.06895](https://arxiv.org/abs/1703.06895) | stars of 6.5–12 Msun | our 7 Msun; massive stars |
| Langer (2012), *Presupernova evolution of massive single and binary stars*, [arXiv:1206.5443](https://arxiv.org/abs/1206.5443) | massive stars, and why most of them are not alone | massive stars |

## Codes against codes: tests to repeat

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Silva Aguirre et al. (2020), *The Aarhus red giants challenge I*, [arXiv:1912.04909](https://arxiv.org/abs/1912.04909), and Christensen-Dalsgaard et al. (2020), *II*, [arXiv:2002.02816](https://arxiv.org/abs/2002.02816) | nine codes on 1, 1.5, 2 and 2.5 Msun of X = 0.70, Z = 0.02 with one set of physics, that of this model but for the overshooting and the winds; ages, light, temperatures and cores at given radii, then the oscillations. All [tracks and models](https://github.com/vaguirrebkoch/aarhus_RG_challenge) are public | our tracks at the same radii, with `overshoot: 0` and the α of the same calibration | — |
| ★ Serenelli et al. (2017), *The brightness of the red giant branch tip*, [arXiv:1706.09910](https://arxiv.org/abs/1706.09910) | what each piece of physics does to the core and the light at the flash; two codes brought to agree by the rate of ¹⁴N(p,γ), the screening of the triple alpha and steps of a few hundred years near the tip | our core at the flash and the steps before it | — |
| ★ Salaris, Althaus & García-Berro (2013), *Comparison of theoretical white dwarf cooling timescales*, [arXiv:1306.2575](https://arxiv.org/abs/1306.2575) | white dwarfs of 0.55 Msun, of carbon and of half carbon, half oxygen, by two codes with the same physics; tables of the cooling and of the physics, made for others to compare | our cooling in the same setting | — |
| Cinquegrana, Joyce & Karakas (2022), *Bridging the gap between intermediate and massive stars I*, [arXiv:2208.01859](https://arxiv.org/abs/2208.01859) | MESA against the Monash code, 2 Msun through its thermal pulses: cores within 4.2% on the way, 1.5% at the end | how well two codes can agree there at all | — |
| Lebreton et al. (2008), *CoRoT/ESTA–TASK 1 and TASK 3*, [doi:10.1007/s10509-008-9740-8](https://doi.org/10.1007/s10509-008-9740-8) | five codes on stars like those CoRoT would see: differences of a percent from the equation of state, the opacities and the edges of convection | the main sequence | — |
| Stancliffe et al. (2016), *Confronting uncertainties in stellar physics II*, [arXiv:1601.03054](https://arxiv.org/abs/1601.03054) | published tracks of 1 Msun differ as if their masses were 0.97–1.01 Msun; those of 3 Msun mostly in the length of the main sequence, by the overshooting | the spread to expect against any one grid | — |

## Stage 1: the gas and the static star

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Acharya et al. (2025), *Solar fusion III*, [arXiv:2405.06470](https://arxiv.org/abs/2405.06470) | the rates of hydrogen burning recommended now, with their errors | every rate of `burning` | — |
| Weiss et al. (2005), *Influence of two updated nuclear reaction rates on the evolution of low and intermediate mass stars*, [arXiv:astro-ph/0503408](https://arxiv.org/abs/astro-ph/0503408), and Imbriani et al. (2004), [arXiv:astro-ph/0403071](https://arxiv.org/abs/astro-ph/0403071) | what the lower rate of ¹⁴N(p,γ) changes: a little of the helium flash, the blue loop of a heavier star; the oldest clusters 0.7–1 Gyr older by their turnoff | our flash, loops and turnoffs before and after | — |
| deBoer et al. (2017), *The ¹²C(α,γ)¹⁶O reaction and its implications for stellar helium burning*, [arXiv:1709.03144](https://arxiv.org/abs/1709.03144) | the rate with its bounds, in a table and a fit | the carbon and oxygen of the cores | — |
| ★ Bahcall, Serenelli & Pinsonneault (2004), *How accurately can we calculate the depth of the solar convective zone?*, [arXiv:astro-ph/0403604](https://arxiv.org/abs/astro-ph/0403604) | how the depth answers the opacity, and how finely tables must be spaced to give it to 1% | our interpolation in X, Z, T and ρ | — |
| Farag et al. (2024), *An expanded set of Los Alamos OPLIB tables in MESA*, [arXiv:2406.02845](https://arxiv.org/abs/2406.02845), and Badnell et al. (2005), *Updated opacities from the Opacity Project*, [arXiv:astro-ph/0410744](https://arxiv.org/abs/astro-ph/0410744) | two other sets of tables: OPLIB up to 8% off OPAL at the base of the solar convective zone, 7% in the core; OP within 2.5% from 0.4 to 0.7 R☉, its iron bump at a slightly higher temperature | how much of a mismatch the opacities can carry | — |
| Cassisi et al. (2007), *Updated electron-conduction opacities*, [arXiv:astro-ph/0703011](https://arxiv.org/abs/astro-ph/0703011), Blouin et al. (2020), [arXiv:2006.16390](https://arxiv.org/abs/2006.16390), and Cassisi et al. (2021), [arXiv:2108.11653](https://arxiv.org/abs/2108.11653) | conduction for any mixture; then the disputed range of moderate degeneracy: the two differ by up to 3 times in the envelopes of white dwarfs, one of 4000 K comes out up to 2 Gyr younger, the tip of the giants moved by up to 0.1 mag | our formula; both choices on the flash and the cooling | yes (2007) |
| Marigo et al. (2022), *Low-temperature gas opacities with ÆSOPUS 2.0*, [arXiv:2210.08587](https://arxiv.org/abs/2210.08587) | opacities of cool gas for any mixture, computed on request | envelopes after a third dredge-up | — |
| Rogers & Nayfonov (2002), *Updated and expanded OPAL equation-of-state tables*, [doi:10.1086/341894](https://doi.org/10.1086/341894) | the gas of stars from 0.1 Msun up, with molecules | P and ∇ad in ionization zones and in red dwarfs | — |
| Jermyn et al. (2021), *Skye: a differentiable equation of state*, [arXiv:2104.00691](https://arxiv.org/abs/2104.00691), and Potekhin & Chabrier (2010), [arXiv:1001.0690](https://arxiv.org/abs/1001.0690) | fully ionized matter from one free energy, with its freezing | dense cores, the Maxwell relation ([limits.md](limits.md)), later the latent heat | — |
| ★ Trampedach et al. (2014), *Improvements to stellar structure models, based on a grid of 3D convection simulations I*, [doi:10.1093/mnras/stu889](https://doi.org/10.1093/mnras/stu889), and *II*, [arXiv:1410.1559](https://arxiv.org/abs/1410.1559) | T(τ) of real atmospheres and how to put it into a model without contradiction; α from 1.6 to 2.05, some 1.76 about the Sun, nearly constant up the giant branch | the photosphere; one α for every star | — |
| Magic, Weiss & Asplund (2015), *The Stagger-grid III*, [arXiv:1403.1062](https://arxiv.org/abs/1403.1062), and Salaris & Cassisi (2015), [arXiv:1503.04582](https://arxiv.org/abs/1503.04582) | α from another grid of simulations; put into tracks it moves them by 30–50 K at most, less than the choice of T(τ) does | the same | — |
| Southworth (2015), *The DEBCat detached eclipsing binary catalogue*, [arXiv:1411.1219](https://arxiv.org/abs/1411.1219), and Torres, Andersen & Giménez (2010), *Accurate masses and radii of normal stars*, [arXiv:0908.2624](https://arxiv.org/abs/0908.2624) | masses and radii of stars in eclipsing pairs to 2–3% | both stars of a pair at one age on our tracks | — |
| Eker et al. (2018), *Interrelated main-sequence mass–luminosity, mass–radius and mass–effective temperature relations*, [arXiv:1807.02568](https://arxiv.org/abs/1807.02568) | the mean relations of 509 measured stars | the main sequence as it is, beside that of Tout et al. | — |

## Stage 2: the main sequence and the Sun

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Bahcall, Pinsonneault & Basu (2001), *Solar models: current epoch and time dependences, neutrinos, and helioseismological properties*, [arXiv:astro-ph/0010346](https://arxiv.org/abs/astro-ph/0010346) | eleven solar models, one of them without diffusion; tables of the structure and the history of the Sun | our Sun, radius by radius | — |
| Vinyoles et al. (2017), *A new generation of standard solar models*, [arXiv:1611.09867](https://arxiv.org/abs/1611.09867) | the standard models for two compositions, with their neutrinos, sound speeds and errors | the Sun once helium and metals settle | — |
| ★ Borexino Collaboration (2018), *Comprehensive measurement of pp-chain solar neutrinos*, [doi:10.1038/s41586-018-0624-y](https://doi.org/10.1038/s41586-018-0624-y), and (2020), *Experimental evidence of neutrinos produced in the CNO fusion cycle in the Sun*, [arXiv:2006.15115](https://arxiv.org/abs/2006.15115) | how the pp chains end, measured; the CNO cycle makes of the order of 1% of the light | our 13% through ⁷Be and 0.015% through ⁸B; our 2.5% of CNO | — |
| Magg et al. (2022), *Observational constraints on the origin of the elements IV*, [arXiv:2203.02255](https://arxiv.org/abs/2203.02255), and Amarsi & Grevesse (2026), *Solar chemical composition*, [arXiv:2608.23155](https://arxiv.org/abs/2608.23155) | the metals of the Sun: Z/X = 0.0225 in the first, with which its solar models fit helioseismology; the values recommended now in the second | our Z/X of 0.0245 | — |
| Basu & Antia (2008), *Helioseismology and solar abundances*, [arXiv:0711.4590](https://arxiv.org/abs/0711.4590) | what helioseismology measures, and what was tried to fit it | the depth of the convective zone, the helium, the sound speed | — |
| Zhang, Li & Christensen-Dalsgaard (2019), *Solar models with convective overshoot, the solar-wind mass loss, and a PMS disk accretion*, [arXiv:1907.02166](https://arxiv.org/abs/1907.02166), and Deal et al. (2025), [arXiv:2507.12335](https://arxiv.org/abs/2507.12335) | what a standard model leaves out; diffusion and electron screening in two codes side by side | the Sun, after settling | — |
| Ball & Gizon (2014), *A new correction of stellar oscillation frequencies for near-surface effects*, [arXiv:1408.0986](https://arxiv.org/abs/1408.0986), and Kjeldsen, Bedding & Christensen-Dalsgaard (2008), [arXiv:0807.1769](https://arxiv.org/abs/0807.1769) | what the top layers of any 1D model do to its frequencies, as a formula | our modes of high n, 0.3% too high | — |
| Claret & Torres (2019), *The dependence of convective core overshooting on stellar mass: reality check, and additional evidence*, [arXiv:1904.02714](https://arxiv.org/abs/1904.02714), after [2016](https://arxiv.org/abs/1606.00834) | overshooting growing with the mass, from 50 eclipsing pairs | the ramp from 1.2 to 2 Msun ([limits.md](limits.md)) | yes (2016) |
| Constantino & Baraffe (2018), *Significant uncertainties from calibrating overshooting with eclipsing binary systems*, [arXiv:1808.03523](https://arxiv.org/abs/1808.03523) | the other side: one pair is fitted by many overshootings, and one moderate value serves all eight of theirs | how much to believe the ramp | — |
| Deheuvels et al. (2016), *Measuring the extent of convective cores in low-mass stars using Kepler data*, [arXiv:1603.02332](https://arxiv.org/abs/1603.02332) | the size of the convective cores of eight stars, by their oscillations | our cores at 1.1–1.5 Msun | — |
| Jermyn et al. (2022), *Convective penetration in early-type stars*, [arXiv:2203.09525](https://arxiv.org/abs/2203.09525) | how far convection reaches beyond a core, by a theory tried in 3D, as a formula for 1.1–60 Msun | in place of 0.2 H_P | — |
| Gaia Collaboration, Babusiaux et al. (2018), *Gaia Data Release 2: observational Hertzsprung–Russell diagrams*, [arXiv:1804.09378](https://arxiv.org/abs/1804.09378) | the sequences of open clusters | our isochrones | — |
| Dotter (2016), *MESA Isochrones and Stellar Tracks (MIST) 0*, [arXiv:1601.05144](https://arxiv.org/abs/1601.05144) | how to draw an isochrone through giants and white dwarfs: between like points of the tracks | our isochrones, whose giants are single dots | — |

## Stage 3: red giants

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Li (2025), *Evidence that mass loss on the red giant branch decreases with metallicity*, [arXiv:2505.12794](https://arxiv.org/abs/2505.12794), Brogaard et al. (2024), [arXiv:2410.08330](https://arxiv.org/abs/2410.08330), and Roberts et al. (2026), [arXiv:2601.10800](https://arxiv.org/abs/2601.10800) | masses of giants before and after the flash, from their oscillations: the loss falls as metals grow, against Reimers; the last gives an η by mass and metals | the wind on the branch | — |
| Handberg et al. (2017), *NGC 6819: testing the asteroseismic mass scale, mass loss*, [arXiv:1707.08223](https://arxiv.org/abs/1707.08223), and Miglio et al. (2012), [arXiv:1109.4376](https://arxiv.org/abs/1109.4376) | the same in open clusters: next to nothing in NGC 6819, 0.09 ± 0.03 ± 0.04 Msun in the metal-rich NGC 6791 | the same | — |
| McDonald & Zijlstra (2015), *Mass-loss on the red giant branch*, [arXiv:1501.00874](https://arxiv.org/abs/1501.00874) | η = 0.477 ± 0.070 from 56 globular clusters | why the usual η is so high | — |
| Khan et al. (2018), *The red-giant branch bump revisited*, [arXiv:1804.06669](https://arxiv.org/abs/1804.06669), and Briganti et al. (2025), [arXiv:2506.20794](https://arxiv.org/abs/2506.20794) | the bump of the branch in nearly 3000 giants and in clusters: convective envelopes reach deeper than Schwarzschild's criterion has them | our bumps, at 28, 38 and 50 L☉ for 1, 1.2 and 1.5 Msun | — |
| Straniero et al. (2020), *The RGB tip of galactic globular clusters and the revision of the bound of the axion–electron coupling*, [arXiv:2010.03833](https://arxiv.org/abs/2010.03833) | the tip measured in 22 clusters, with the errors of the models | the core at the flash, for stars poor in metals | — |
| Tayar et al. (2017), *The correlation between mixing length and metallicity on the giant branch*, [arXiv:1704.01164](https://arxiv.org/abs/1704.01164) | the temperatures of 3000 giants: models drift by 100 K for a tenfold change of the metals unless α changes | the color of our giants | — |
| Rowan et al. (2025), *Precise and accurate mass and radius measurements of fifteen Galactic red giants in detached eclipsing binaries*, [arXiv:2409.02983](https://arxiv.org/abs/2409.02983), and Pinsonneault et al. (2024), *APOKASC-3*, [arXiv:2410.00102](https://arxiv.org/abs/2410.00102) | giants with masses and radii: 15 to within 3% by eclipses, 15 808 by oscillations | R and Teff on the branch and in the clump | — |
| Mosser et al. (2014), *Mixed modes in red giants: a window on stellar evolution*, [arXiv:1411.1082](https://arxiv.org/abs/1411.1082), and Vrard, Mosser & Samadi (2016), [arXiv:1602.04940](https://arxiv.org/abs/1602.04940) | the spacing of gravity modes in over 6100 giants, from subgiants to the end of the clump | the same from our cores: an integral over the buoyancy frequency, which a model has at hand | — |
| Schröder & Smith (2008), *Distant future of the Sun and Earth revisited*, [arXiv:0801.4031](https://arxiv.org/abs/0801.4031), and Esseldeurs, Mathis & Decin (2026), *The fate of Earth during the Sun's giant phases*, [doi:10.1051/0004-6361/202660576](https://doi.org/10.1051/0004-6361/202660576) | the Sun as a giant and whether it takes the Earth: yes in the first; by the tides of the second it hangs on how much mass the Sun loses | the picture of the life of the Sun in the readme | — |

## Stage 4: after the helium flash

The flash, the clump and the loops:

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| Bildsten et al. (2012), *Acoustic signatures of the helium core flash*, [arXiv:1111.6867](https://arxiv.org/abs/1111.6867) | the flash and its subflashes in MESA | the peak, the number and the span of ours | yes |
| Gautschy (2012), *Helium ignition in the cores of low-mass stars*, [arXiv:1208.3870](https://arxiv.org/abs/1208.3870) | the flash explained step by step, for learning | to read beside our own flash | — |
| Mocák et al. (2009), *The core helium flash revisited II*, [arXiv:0811.4083](https://arxiv.org/abs/0811.4083), and Ocampo & Miller Bertolami (2026), *On the possibility of chemically driven convection in red giants*, [arXiv:2604.12117](https://arxiv.org/abs/2604.12117) | the flash in 3D: no explosion, but its convective zone eats into its surroundings; in the second the fresh carbon stirs the matter below the flash | whether convection by Schwarzschild's criterion alone does | — |
| ★ Constantino et al. (2015), *The treatment of mixing in core helium burning models I*, [arXiv:1506.01209](https://arxiv.org/abs/1506.01209), and (2016), *II*, [arXiv:1512.04845](https://arxiv.org/abs/1512.04845) | the spacing of gravity modes (most low-mass clump stars at 250–340 s) and star counts against several ways of mixing the core | the core of our clump stars and its 0.2 H_P | — |
| Bossini et al. (2017), *Kepler red-clump stars in the field and in open clusters*, [arXiv:1705.03077](https://arxiv.org/abs/1705.03077), and Noll, Basu & Hekker (2024), [arXiv:2401.05519](https://arxiv.org/abs/2401.05519) | moderate overshooting fits the spacings; ways of mixing differ by 30 s, a doubled ¹²C(α,γ) by 10 s | the same | — |
| Schimak et al. (2026), *Testing red clump models with the asteroseismic binary KIC 10841730*, [arXiv:2601.12773](https://arxiv.org/abs/2601.12773) | a clump star of 1.01 ± 0.06 Msun and a giant of 1.08 ± 0.06 Msun of one age | 1 Msun on both sides of the flash, and its loss between | — |
| Halabi & El Eid (2015), *Sensitivity of the blue loops of intermediate-mass stars to nuclear reactions*, [arXiv:1410.1652](https://arxiv.org/abs/1410.1652), Walmswell, Tout & Eldridge (2015), [arXiv:1502.04311](https://arxiv.org/abs/1502.04311), and Smolec et al. (2026), [arXiv:2603.26111](https://arxiv.org/abs/2603.26111) | the loops of 5–8 Msun hang on the rate of ¹⁴N(p,γ) and come back with overshooting of the envelope; why helium above the shell keeps a star red; a grid of Cepheids of 2–8 Msun | our loops, which come and go with small changes ([numerics.md](numerics.md)) | — |

The thermal pulses and the dredge-up:

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Wagenhuber & Groenewegen (1998), *New input data for synthetic AGB evolution*, [arXiv:astro-ph/9809338](https://arxiv.org/abs/astro-ph/9809338) | the light, the time between pulses and the core at the first of them as formulas of the core, the envelope, the metals and α, the weak first pulses included | every pulse of our tracks | — |
| ★ Wagstaff, Miller Bertolami & Weiss (2020), *Impact of convective boundary mixing on the TP-AGB*, [arXiv:2002.01860](https://arxiv.org/abs/2002.01860), and Herwig (2000), *The evolution of AGB stars with convective overshoot*, [arXiv:astro-ph/0007139](https://arxiv.org/abs/astro-ph/0007139) | overshooting that falls off exponentially at each edge brings the third dredge-up; no one choice of it fits all observations at once | the third dredge-up, once it is in | — |
| Karakas, Lattanzio & Pols (2002), *Parameterising the third dredge-up*, [arXiv:astro-ph/0210058](https://arxiv.org/abs/astro-ph/0210058) | fits of the core at the first pulse and at the first dredge-up, and of its efficiency | our first pulses now, the dredge-up later | — |
| Frost & Lattanzio (1996), *On the numerical treatment and dependence of the third dredge-up phenomenon*, [doi:10.1086/178152](https://doi.org/10.1086/178152) | whether there is a dredge-up at all hangs on how a code treats the edge of convection | the same | — |
| Cristallo et al. (2015), *Evolution, nucleosynthesis and yields of AGB stars III*, [arXiv:1507.07338](https://arxiv.org/abs/1507.07338), and Karakas & Lugaro (2016), [arXiv:1604.02178](https://arxiv.org/abs/1604.02178) | whole grids with their nucleosynthesis; the first pulse by pulse online (FRUITY) | cores, pulses and surfaces | — |
| Molnár, Joyce & Kiss (2019), *Stellar evolution in real time*, [arXiv:1905.00597](https://arxiv.org/abs/1905.00597) | T UMi, 2.0 ± 0.15 Msun, caught in a thermal pulse as its period shortens | R and the period of our 2 Msun through a pulse | — |

The end of the branch and its winds:

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Rees & Izzard (2024), *Evolving past instabilities on the thermally pulsing-(super)asymptotic giant branch*, [doi:10.1093/mnras/stae1387](https://doi.org/10.1093/mnras/stae1387), and Lau et al. (2012), *The end of super AGB and massive AGB stars I*, [arXiv:1204.3931](https://arxiv.org/abs/1204.3931) | the two instabilities that stop codes near the end: hydrogen recombining in the outer envelope, and the iron opacity peak at its base, where ours met its cliff; cures for MESA that change the physics there | the floating mesh, which got through the second with the physics as it is: do the stars come out alike? | — |
| Cui et al. (2026), *Dynamical mass loss at the end of TP-AGB stars*, [arXiv:2601.18194](https://arxiv.org/abs/2601.18194) | hydrodynamics: at 0.25 Msun of envelope 1.5 Msun starts to pulsate violently and may throw off the rest within centuries | the end of our superwind; problem 0b of [roadmap.md](roadmap.md) | — |
| Vassiliadis & Wood (1993), *Evolution of low- and intermediate-mass stars to the end of the asymptotic giant branch with mass loss*, [doi:10.1086/173033](https://doi.org/10.1086/173033) | the other classical superwind, by the pulsation period | the masses left with it instead of Blöcker's | — |
| Bladh et al. (2019), *An extensive grid of DARWIN models for M-type AGB stars I*, [arXiv:1904.10943](https://arxiv.org/abs/1904.10943), and Groenewegen & Sloan (2018), [arXiv:1711.07803](https://arxiv.org/abs/1711.07803) | winds computed from the dust up, which level off above 14 000 L☉; winds measured in the Local Group | Blöcker's, which has no ceiling | — |
| ★ Trabucchi et al. (2019), *Modelling long-period variables I*, [arXiv:1810.05655](https://arxiv.org/abs/1810.05655), and (2021), *II*, [arXiv:2010.13654](https://arxiv.org/abs/2010.13654) | periods of giants by mass and radius: linear for five modes, then the fundamental one at full amplitude, shorter at large radii | the period that ends the superwind, now by Ostlie & Cox (1986), and that of `oscillations.js` | — |
| Ahmad, Freytag & Höfner (2023), *Properties of self-excited pulsations in 3D simulations of AGB stars and red supergiants*, [arXiv:2211.07682](https://arxiv.org/abs/2211.07682) | the same in 3D, with a formula for the mass | the same | — |

The masses left:

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| Cummings et al. (2018), *The white dwarf initial–final mass relation for progenitor stars from 0.85 to 7.5 Msun*, [arXiv:1809.01673](https://arxiv.org/abs/1809.01673) | 79 white dwarfs of 13 clusters and Sirius B | the masses left | yes |
| ★ Miller et al. (2025), *The white dwarf initial–final mass relation from open clusters in Gaia DR3*, [arXiv:2510.24877](https://arxiv.org/abs/2510.24877) | 69 white dwarfs of clusters by Gaia: 0.179 M + 0.244 from 2.67 to 3.84 Msun, 0.079 M + 0.628 up to 8.39. (Take these lines, eqs. 3–4; the one-line form in the abstract is misprinted and leaves 0.48 Msun of 3) | the same; it runs some 0.04 Msun above Cummings et al. at 3–4 Msun | — |
| Cunningham, Tremblay & O'Brien (2024), *Initial–final mass relation from white dwarfs within 40 pc*, [arXiv:2310.15410](https://arxiv.org/abs/2310.15410), and Hollands, Littlefair & Parsons (2024), [arXiv:2311.14801](https://arxiv.org/abs/2311.14801) | the same from all near white dwarfs and from pairs of them, with errors of another kind; for the first take the points of its table 2, as its formulas are rounded | the same | — |
| Marigo et al. (2020), *Carbon star formation as seen through the non-monotonic initial–final mass relation*, [arXiv:2007.04163](https://arxiv.org/abs/2007.04163), and Addari et al. (2024), [arXiv:2401.09812](https://arxiv.org/abs/2401.09812) | a kink at 1.65–2.10 Msun, up to 0.70–0.75 Msun, laid to carbon stars; models that make it by dredge-up and wind | our 1.5–2.5 Msun, once they can become carbon stars | — |

## Stage 5: past the giants

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| Miller Bertolami (2016), *New models for the evolution of post-asymptotic giant branch stars and central stars of planetary nebulae*, [arXiv:1512.04129](https://arxiv.org/abs/1512.04129) | the crossing, 3–10 times quicker than in older models; appendix C tells how his code got through the end of the branch, with the same cliff and steps of an hour | the crossing and the masses left | yes |
| Gautschy (2023), *On an early post-AGB instability*, [arXiv:2303.11374](https://arxiv.org/abs/2303.11374), and MacDonald (2025), [arXiv:2505.13313](https://arxiv.org/abs/2505.13313) | stars fresh off the branch pulsate ever harder where L/M is high; in the second they loop in the HR diagram, and their hydrogen ends as thin as asteroseismology has it | our way to 7080 K, too quick; our layers of hydrogen | — |
| Gesicki, Zijlstra & Miller Bertolami (2018), *The mysterious cut-off of the planetary nebula luminosity function*, [arXiv:1805.02643](https://arxiv.org/abs/1805.02643), and González-Santamaría et al. (2021), [arXiv:2109.12114](https://arxiv.org/abs/2109.12114) | nuclei from 1.1–2 Msun all shine alike; 74 real ones with their masses and ages | the light of our nuclei | — |
| ★ Miller Bertolami et al. (2006), *New evolutionary calculations for the born again scenario*, [arXiv:astro-ph/0511406](https://arxiv.org/abs/astro-ph/0511406), and Miller Bertolami & Althaus (2007), [arXiv:0706.0714](https://arxiv.org/abs/0706.0714) | the very late pulse with its hydrogen burnt as it is mixed: steps below 5·10⁻⁵ yr, the star back within 5–10 years; stars below 0.6 Msun swell, heavier ones hardly | problem 3 of [roadmap.md](roadmap.md) | — |
| Herwig et al. (2011), *Convective–reactive proton–¹²C combustion in Sakurai's object*, [arXiv:1002.2241](https://arxiv.org/abs/1002.2241), and (2014), [arXiv:1310.4584](https://arxiv.org/abs/1310.4584) | the same in 3D, and why mixing by a 1D recipe misses it | the same | — |
| Hajduk et al. (2005), *The real-time stellar evolution of Sakurai's object*, [doi:10.1126/science.1108953](https://doi.org/10.1126/science.1108953), Schaefer, Bond & Sahu (2021), [arXiv:2012.04223](https://arxiv.org/abs/2012.04223), and Lawlor (2021), [arXiv:2104.00733](https://arxiv.org/abs/2104.00733) | stars seen on their loops: Sakurai's, and the nucleus of the Stingray nebula with models of a late pulse for it | the years our loops take | — |
| Liu et al. (2025), *Theoretical models for the late thermal pulse in post-AGB stars*, [arXiv:2510.26250](https://arxiv.org/abs/2510.26250), and Werner & Herwig (2006), *The elemental abundances in bare planetary nebula central stars*, [arXiv:astro-ph/0512320](https://arxiv.org/abs/astro-ph/0512320) | a grid of late pulses by core, hydrogen and overshooting; what the surfaces of the stars that had one are made of | our surfaces after a loop | — |
| Renedo et al. (2010), *New cooling sequences for old white dwarfs*, [arXiv:1005.2170](https://arxiv.org/abs/1005.2170) | cooling from the main sequence on, with diffusion and freezing | the cooling | yes |
| ★ Bauer et al. (2025), *MESA Isochrones and Stellar Tracks (MIST) III. The white dwarf cooling sequence*, [arXiv:2509.21717](https://arxiv.org/abs/2509.21717) | a large public grid with diffusion, burning at the base of the hydrogen, freezing and the parting of carbon and oxygen | the cooling, the layers of hydrogen and what they burn | — |
| Bédard et al. (2020), *On the spectral evolution of hot white dwarf stars I*, [arXiv:2008.07469](https://arxiv.org/abs/2008.07469) | the cooling tracks of the Montréal group, and hot white dwarfs: a quarter begin without hydrogen at the surface | the cooling; the share of late flashes | yes |
| Miller Bertolami, Althaus & García-Berro (2013), *Quiescent nuclear burning in low-metallicity white dwarfs*, [arXiv:1308.2062](https://arxiv.org/abs/1308.2062), Althaus et al. (2015), [arXiv:1502.03882](https://arxiv.org/abs/1502.03882), and Chen et al. (2021), [arXiv:2109.02306](https://arxiv.org/abs/2109.02306) | where hydrogen does keep white dwarfs warm: few metals and no third dredge-up; seen in the cluster M13 | why it does so in ours at Z = 0.02 | — |
| Romero et al. (2019), *The white dwarf mass–radius relation and its dependence on the hydrogen envelope*, [arXiv:1901.04644](https://arxiv.org/abs/1901.04644), Bond, Bergeron & Bédard (2017), [arXiv:1709.00478](https://arxiv.org/abs/1709.00478), and Bond et al. (2017), [arXiv:1703.10625](https://arxiv.org/abs/1703.10625) | radii by mass and hydrogen; 40 Eri B and Sirius B weighed | the radii of our white dwarfs | — |

## Envelopes held up by radiation

For problems 0b and 1 of [roadmap.md](roadmap.md).

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Jiang et al. (2015), *Local radiation hydrodynamic simulations of massive star envelopes at the iron opacity peak*, [arXiv:1509.05417](https://arxiv.org/abs/1509.05417), and (2018), [arXiv:1809.10187](https://arxiv.org/abs/1809.10187) | what 3D convection does there: light leaks through the thin places, and yet a density inversion stays in the mean; the brightest stars blow winds and flicker | the Eddington cap on ∇ | — |
| Sanyal et al. (2015), *Massive main sequence stars evolving at the Eddington limit*, [arXiv:1506.02997](https://arxiv.org/abs/1506.02997), and Gräfener, Owocki & Vink (2012), [arXiv:1112.1910](https://arxiv.org/abs/1112.1910) | how far static envelopes inflate: all above 4·10⁵ L☉, by up to 40 times | the main sequence above 40 Msun | yes (2012) |
| Goldberg, Jiang & Bildsten (2022), *Numerical simulations of convective 3-dimensional red supergiant envelopes*, [arXiv:2110.03261](https://arxiv.org/abs/2110.03261), and Freytag, Liljegren & Höfner (2017), *Global 3D radiation-hydrodynamics models of AGB stars*, [arXiv:1702.05433](https://arxiv.org/abs/1702.05433) | red supergiants convect as if α were 3–4; giants of the asymptotic branch have no sharp surface at all | what R and Teff of the brightest giants can mean | — |
| Pauli et al. (2026), *The drastic impact of Eddington-limit induced mass ejections on massive star populations*, [arXiv:2601.08822](https://arxiv.org/abs/2601.08822) | another answer: what cannot be held is thrown off | stars above 15 Msun | — |

## The next stages

White dwarfs done more carefully, and settling:

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Blouin et al. (2020), *Toward precision cosmochronology: a new C/O phase diagram for white dwarfs*, [arXiv:2007.13669](https://arxiv.org/abs/2007.13669), and Bauer (2023), *Carbon–oxygen phase separation in MESA white dwarf models*, [arXiv:2303.10110](https://arxiv.org/abs/2303.10110) | how a mixture of carbon and oxygen freezes, and what their parting gives: in MESA a delay of 0.5–0.8 Gyr at 0.5–1.0 Msun | the latent heat and the sinking oxygen | — |
| Tremblay et al. (2019), *Core crystallization and pile-up in the cooling sequence of evolving white dwarfs*, [arXiv:1908.00370](https://arxiv.org/abs/1908.00370), Barrientos et al. (2024), [arXiv:2407.18763](https://arxiv.org/abs/2407.18763), and Bédard, Blouin & Cheng (2024), [arXiv:2409.04419](https://arxiv.org/abs/2409.04419) | the freezing seen in Gaia; pairs that rule out delays over 3.6 Gyr at 0.6–0.9 Msun; crystals poor in ²²Ne that float up and halt some heavy ones for billions of years | the delay, once it is in | — |
| Campilho, Deal & Bossini (2022), *Atomic diffusion in solar-like stars with MESA*, [arXiv:2201.03439](https://arxiv.org/abs/2201.03439) | the profiles of 14 elements by three codes at 1.1 and 1.4 Msun | our diffusion, once it is in | — |

Massive stars:

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Farmer et al. (2016), *On variations of pre-supernova model properties*, [arXiv:1611.01207](https://arxiv.org/abs/1611.01207), and Renzo et al. (2024), *Progenitor with small reaction networks should not be used as initial conditions for core collapse*, [arXiv:2406.02590](https://arxiv.org/abs/2406.02590) | cells of 0.01 Msun for the helium core to 5%, some 127 isotopes for the core at collapse to 10%; a small network gives the energy, not the collapse | which network to build, and where to stop trusting it | — |
| Timmes, Hoffman & Woosley (2000), *An inexpensive nuclear energy generation network for stellar hydrodynamics*, [doi:10.1086/313407](https://doi.org/10.1086/313407) | seven isotopes for the energy of thirteen, within 30% | the first network | — |
| Jones et al. (2015), *Code dependencies of pre-supernova evolution and nucleosynthesis in massive stars*, [arXiv:1412.6518](https://arxiv.org/abs/1412.6518), and Agrawal et al. (2022), *Explaining the differences in massive star models from various simulations*, [arXiv:2112.02800](https://arxiv.org/abs/2112.02800) | three codes on 15, 20 and 25 Msun to the end of helium burning, alike but for convection; five sets of models that part above 40 Msun, by up to 20 Msun of remnant | 15 Msun now, heavier stars later | — |
| Limongi & Chieffi (2018), *Presupernova evolution and explosive nucleosynthesis of rotating massive stars*, [arXiv:1805.09640](https://arxiv.org/abs/1805.09640), and Sukhbold, Woosley & Heger (2018), *A high-resolution study of presupernova core structure*, [arXiv:1710.03243](https://arxiv.org/abs/1710.03243) | grids to the collapse, 13–120 Msun; how chance decides the last core | cores, one star at a time and as a crowd | — |
| Renzo et al. (2017), *Systematic survey of the effects of wind mass loss algorithms on the evolution of single massive stars*, [arXiv:1703.09705](https://arxiv.org/abs/1703.09705), Vink (2022), *Theory and diagnostics of hot star mass loss*, [arXiv:2109.08164](https://arxiv.org/abs/2109.08164), and Beasor et al. (2020), *A new mass-loss rate prescription for red supergiants*, [arXiv:2001.07222](https://arxiv.org/abs/2001.07222) | what the choice of wind does; the winds of hot stars; those of red supergiants, of which models take up to 20 times too much | the recipes of Vink et al. and de Jager et al. in [roadmap.md](roadmap.md) | — |
| Doherty et al. (2015), *Super- and massive AGB stars IV. Final fates*, [arXiv:1410.5431](https://arxiv.org/abs/1410.5431) | 5–10 Msun: which ignite carbon, what mass they leave | our 7 Msun, with its core of 1.178 Msun | — |

Birth:

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Baraffe et al. (2015), *New evolutionary models for pre-main sequence and main sequence low-mass stars*, [arXiv:1503.04107](https://arxiv.org/abs/1503.04107), and Tognelli, Prada Moroni & Degl'Innocenti (2011), *The Pisa pre-main sequence tracks and isochrones*, [arXiv:1107.2318](https://arxiv.org/abs/1107.2318) | the contraction to the main sequence, the first with real atmospheres, the second for several α and two abundances of deuterium | the tracks of Hayashi and Henyey | — |
| Stahler (1983), *The birthline for low-mass stars*, [doi:10.1086/161495](https://doi.org/10.1086/161495), Hosokawa, Offner & Krumholz (2011), [arXiv:1101.3599](https://arxiv.org/abs/1101.3599), and Kunitomo et al. (2017), [arXiv:1702.07901](https://arxiv.org/abs/1702.07901) | where a star first shows itself, and how much the way it gathered its gas and its deuterium matter after | where to start | — |
| Stassun, Feiden & Torres (2014), *Empirical tests of pre-main-sequence stellar evolution models with eclipsing binaries*, [arXiv:1406.3788](https://arxiv.org/abs/1406.3788), and Paolino, Kerr & Gagné (2026), [arXiv:2610.36223](https://arxiv.org/abs/2610.36223) | 26 young stars weighed in pairs; one association of 23 Myr, to which five sets of tracks give 18–55 Myr | the same stars on our tracks | — |

Red dwarfs:

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Mann et al. (2015), *How to constrain your M dwarf*, [arXiv:1501.01635](https://arxiv.org/abs/1501.01635), and (2019), *II*, [arXiv:1811.06938](https://arxiv.org/abs/1811.06938) | temperatures, radii and masses of M dwarfs measured; the best models are 2.2% too hot and 4.6% too small | 0.3–0.5 Msun, now at 0.3–0.9 of the light of Tout et al. | — |
| Chabrier & Baraffe (1997), *Structure and evolution of low-mass stars*, [arXiv:astro-ph/9704118](https://arxiv.org/abs/astro-ph/9704118) | what they need: a dense gas with molecules, and atmospheres that are not grey; tables of 0.07–0.8 Msun | the list of what to add, then the tables | — |
| Feiden & Chaboyer (2012), *Reevaluating the mass–radius relation for low-mass, main sequence stars*, [arXiv:1207.3090](https://arxiv.org/abs/1207.3090), and Morrell & Naylor (2019), [arXiv:1908.03025](https://arxiv.org/abs/1908.03025) | good models still miss radii by some 2–4% in eclipsing pairs, by 3–7% in the field | how close is close enough | — |
| van Saders & Pinsonneault (2012), *An ³He-driven instability near the fully convective boundary*, [doi:10.1088/0004-637X/751/2/98](https://doi.org/10.1088/0004-637X/751/2/98), and Jao et al. (2018), *A gap in the lower main sequence revealed by Gaia Data Release 2*, [arXiv:1806.07792](https://arxiv.org/abs/1806.07792) | ³He short of its equilibrium makes stars just above 0.35 Msun mix in fits; a gap in the main sequence at that place | ³He followed as a species of its own | — |

## The numerics

| Work | Gives | Check against it | In the docs |
|---|---|---|---|
| ★ Sugimoto (1970), *On the numerical stability of computations of stellar evolution*, [doi:10.1086/150336](https://doi.org/10.1086/150336) | why steps in time go unstable where the heat of the shells meets the balance of pressures, and one scheme for slow and fast phases; Miller Bertolami et al. (2006) use it for the very late pulse | problem 5 of [roadmap.md](roadmap.md): the heat to second order | — |
| Jermyn et al. (2023), *Modules for Experiments in Stellar Astrophysics (MESA): time-dependent convection, energy conservation, automatic differentiation, and infrastructure*, [arXiv:2208.03651](https://arxiv.org/abs/2208.03651), and Paxton et al. (2019), [arXiv:1903.01426](https://arxiv.org/abs/1903.01426) | derivatives carried along with the values, no differences; the accounts of energy; superadiabatic convection where radiation rules | the 12 extra calls of our Jacobian, the energy of the changed composition, the Eddington cap | — |
| Manchon et al. (2025), *Cesam2k20 I. Description of the code*, [arXiv:2511.02801](https://arxiv.org/abs/2511.02801) | a star as polynomials between the points of its mesh instead of cells | what a scheme of higher order gains | — |

## Open codes and tables to run beside ours

| Code or tables | Compare | License |
|---|---|---|
| [Tracks of the Aarhus challenge](https://github.com/vaguirrebkoch/aarhus_RG_challenge) | stages 2 and 3, before anything else | none given |
| [MESA](https://github.com/MESAHub/mesa) | any star, with the physics set as ours | LGPL-3.0 |
| [YREC](https://github.com/yreclab/yrec) (Pinsonneault et al. 2026, [arXiv:2603.25792](https://arxiv.org/abs/2603.25792)) | the Sun, giants, helium burning | see the repository |
| [STARS](https://people.ast.cam.ac.uk/~stars/) (Cambridge) | the code of Eggleton, whose mesh floats through the whole star | see the page |
| [GYRE](https://github.com/rhdtownsend/gyre) (Townsend & Teitler 2013, [arXiv:1308.2965](https://arxiv.org/abs/1308.2965)) | the modes of `oscillations.js`, and the gravity modes it has not | GPL-3.0 |
| MIST, on [Zenodo](https://doi.org/10.5281/zenodo.15242046) and at [mist.science](https://mist.science) (Dotter et al. 2026, [arXiv:2602.22012](https://arxiv.org/abs/2602.22012)); [BaSTI](http://basti-iac.oa-abruzzo.inaf.it/) (Hidalgo et al. 2018, [arXiv:1802.07319](https://arxiv.org/abs/1802.07319)); [PARSEC](https://stev.oapd.inaf.it/PARSEC/) (Nguyen et al. 2022, [arXiv:2207.08642](https://arxiv.org/abs/2207.08642)) | the grids of today, beside Tout et al. (1996) and Hurley et al. (2000), whose physics is that of the 1990s | see the pages |
| [Models of the La Plata group](https://evolgroup.fcaglp.unlp.edu.ar/modelos.html) (LPCODE) | the crossing and the white dwarfs: the group of Renedo et al. and Miller Bertolami | see the page |
| [Cooling tracks of Montréal](https://www.astro.umontreal.ca/~bergeron/CoolingModels/) | white dwarfs with thick and thin hydrogen | see the page |
| [FRUITY](http://fruity.oa-abruzzo.inaf.it/) | the thermal pulses of 1.3–6 Msun | see the page |
| [Solar models of A. Serenelli](https://aldoserenelli.github.io/) | the Sun, the generation after Vinyoles et al. | see the page |
| [Nuclear networks](https://cococubed.com/code_pages/burn.shtml) and [equations of state](https://cococubed.com/code_pages/eos.shtml) of F. Timmes | the network to come; the electrons of `electrons.js` | see the pages |
| [Conduction](http://www.ioffe.ru/astro/conduct/) and [dense plasma](http://www.ioffe.ru/astro/EIP/) of A. Potekhin | `conductiveOpacity`, the Coulomb energy | see the pages |
| [JINA Reaclib](https://reaclib.jinaweb.org/) | rates for a network | see the page |

## Observations

| Data | Check |
|---|---|
| [DEBCat](https://www.astro.keele.ac.uk/jkt/debcat/): masses and radii of eclipsing pairs | stages 1–3 |
| [Results of BiSON](https://bison.ph.bham.ac.uk/portal/results): the frequencies of the Sun | stage 2 |
| APOKASC-3 (Pinsonneault et al. 2024, above): 15 808 giants with masses, radii and metals | stages 3–4 |
| [Montreal White Dwarf Database](https://www.montrealwhitedwarfdatabase.org/) | stage 5 |

On the day of the check mist.science, PARSEC, DEBCat and BiSON did not answer from here; their addresses are those the papers and
search give.
