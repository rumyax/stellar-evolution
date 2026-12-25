import { G, Msun, Rsun, year } from './constants.js';
import { releaseAlpha, releaseCarbon, releaseCNO } from './physics.js';
import { bothEnds, faceMasses, gatherer, refine, regrid, remesh, shed } from './mesh.js';
import { describe, solve, zams } from './star.js';

// Evolution: a sequence of static models, each a time step dt after the one before. A step
//   1. burns, in every cell at the rates of the model at its start: hydrogen to helium, dX/dt = −ε_pp/Q_pp − ε_CNO/Q_CNO with
//      ε_pp ∝ X² and ε_CNO ∝ X, integrated exactly, while the oxygen of the metals joins the nuclei of the CNO cycle (CN); then
//      helium to carbon (3α, dY/dt ∝ −Y³) and carbon to oxygen (dO/dt ∝ CY), implicitly (backward Euler), as those run away;
//      after the structure is solved (3.), burns again from the start at the mean of the rates of both ends, and solves once
//      more (Heun's method, second order in dt);
//   2. mixes each convective zone of the model at its start to a uniform composition, as convection does in a small part of a step;
//   3. solves the structure with the new composition, the shells releasing the heat they lose by the first law (ε_grav, see
//      star.solve).
// dt grows by at most 1.25 a step and shrinks so that the central X and Y, the cores, L, R, Teff, Tc and ρc change little; a step
// whose Newton iterations fail is taken again at half the dt. After each step the mesh is adjusted locally (mesh.refine): cells
// split or merge where the star changed, the rest keep their values, so that no shell seems to lose or gain heat. Above the
// burning shells of an asymptotic giant, and of what becomes of it, the mesh floats instead (mesh.regrid): the matter flows
// through its cells.

// a zero-age main-sequence star of mass M (Msun), from 1 Msun by steps in mass of at most 25%, a step that fails taken again at
// half its length (where convective zones come and go, the star of the last mass is a poor start), the last one fitted twice
export const zamsStar = (Mstar, physics, cells) => {
    let { model } = zams(1, physics, { cells, passes: Mstar === 1 ? 2 : 0 }), M = 1, step = Math.log(1.25);
    while (M !== Mstar) {
        const left = Math.log(Mstar / M), next = Math.abs(left) <= step ? Mstar : M * Math.exp(Math.sign(left) * step);
        try {
            model = zams(next, physics, { cells, from: model, passes: next === Mstar ? 2 : 0 }).model, M = next, step = Math.min(Math.log(1.25), 1.5 * step);
        } catch (error) {
            if ((step /= 2) < 1e-3) throw error;
        }
    }
    return model;
};

// X after dt at the fixed rates a = dX/dt / X² (pp) and b = dX/dt / X (CNO), dX/dt = −aX² − bX, and what it was over dt, ∫X dt;
// traces below 10⁻³⁰ are gone
const burnt = (X, a, b, dt) => {
    if (!(X > 1e-30 && Number.isFinite(a) && Number.isFinite(b))) return [0, 0];
    const fall = -Math.expm1(-b * dt), time = b * dt < 1e-9 ? dt : fall / b, met = a * X * time;
    return [X * (1 - fall) / (1 + met), X * time * (met < 1e-9 ? 1 : Math.log1p(met) / met)];
};

// hydrogen and the nuclei of the CNO cycle after dt at the fixed rates a, b (as above, b for the nuclei there were) and
// j = (d ln left/dt) / X, at which the oxygen left out of the cycle, `all` less CN, joins it; b grows with them on the way
const hydrogenBurnt = (X, CN, all, [a, b, j], dt) => {
    const [once, first] = burnt(X, a, b, dt), left = all - CN, y = j * first;
    if (!(y > 0 && left > 0 && CN > 0)) return [once, CN];
    const mean = CN + left * (y < 1e-4 ? y / 2 : 1 + Math.expm1(-y) / y), [now, met] = burnt(X, a, b * mean / CN, dt);
    return [now, CN - left * Math.expm1(-j * met)];
};

// helium and carbon after dt at the fixed rates A = −dY/dt / Y³ (3α) and B = dO/dt / CY (¹²C + α, which takes 4 parts of helium
// to 12 of carbon), by backward Euler: Newton on the two
const heliumBurnt = (Y, C, A, B, dt) => {
    let y = Y, c = C;
    for (let i = 0; i < 50; i++) {
        const f1 = y - Y + dt * (A * y ** 3 + B * c * y / 4), f2 = c - C - dt * (A * y ** 3 - 0.75 * B * c * y);
        const a11 = 1 + dt * (3 * A * y * y + B * c / 4), a12 = dt * B * y / 4, a21 = -dt * (3 * A * y * y - 0.75 * B * c), a22 = 1 + 0.75 * dt * B * y;
        const det = a11 * a22 - a12 * a21, dy = (f1 * a22 - f2 * a12) / det, dc = (a11 * f2 - a21 * f1) / det;
        y = Math.max(0, y - dy), c = Math.max(0, c - dc);
        if (Math.abs(dy) + Math.abs(dc) < 1e-14) break;
    }
    return [y, c];
};

// the rate coefficients of a cell: a = (dX/dt)/X² (pp), b = (dX/dt)/X (CNO), j, the share of the oxygen of the metals that joins the
// CNO cycle in a second, over X, A = −(dY/dt)/Y³ (3α), B = (dO/dt)/CY (¹²C + α)
const rateCoefficients = c => [
    c.X > 1e-30 ? c.pp / (c.ppRelease * c.X * c.X) : 0, c.X > 1e-30 ? c.cno / (releaseCNO * c.X) : 0, c.X > 1e-30 ? c.joining / c.X : 0,
    c.Y > 1e-30 ? c.alpha / (releaseAlpha * c.Y ** 3) : 0, c.C > 1e-30 && c.Y > 1e-30 ? c.carbon / (releaseCarbon * c.C * c.Y) : 0
];

// the composition of the cells after dt at the given rate coefficients: hydrogen first, then helium; `all` the nuclei of the CNO cycle
// once the oxygen of the metals is in
const burn = (cells, rates, dt, all) => {
    const X = new Float64Array(cells.length), C = Float64Array.from(cells, c => c.C), O = Float64Array.from(cells, c => c.O), CN = new Float64Array(cells.length);
    cells.forEach((c, k) => {
        const [,,, A, B] = rates[k];
        [X[k], CN[k]] = hydrogenBurnt(c.X, c.CN, all, rates[k], dt);
        const Y = c.Y + c.X - X[k];
        if (A + B > 0 && Y > 1e-30) {
            const [y, cc] = heliumBurnt(Y, c.C, A, B, dt);
            C[k] = cc, O[k] = Math.max(0, c.O + (Y - y) + (c.C - cc));
        }
    });
    return [X, C, O, CN];
};

// cells mixed by convection: the faces where ∇rad > ∇ad join the cells on both sides of them; each array of `species` averaged.
// A convective core mixes further out by `overshoot` times the pressure scale height at its edge (no more than its radius), as
// its moving gas does not stop dead where it stops being buoyant; a zone that reaches within a thousandth of the mass of the
// surface takes in the thin radiative skin above it, as the surface shows the composition of a convective envelope, if the skin
// holds less mass than the zone (not so a thin zone under the hydrogen layer of a white dwarf, which is lighter). A zone whose
// base is hotter than 10⁸ K does not mix across the edge of the hydrogen-free core (X < 10⁻¹⁰, as at such a base even 10⁻⁸ of
// hydrogen makes a million L☉ for a moment): hydrogen carried into it would burn within seconds on its way down, at the top of
// the zone, not at its base as instantaneous mixing would have it. This keeps the hydrogen of a white dwarf out of the
// convective zone of a late helium flash (in real stars it burns there in a flash of its own: the born-again stars), which is
// beyond this model. While such a zone burns, those above it are held back as well: they split off its top and join it again
// from step to step, and would hand the hydrogen down. All others mix across: the second dredge-up of 4–7 Msun.
const mix = (species, dm, face, T, overshoot = 0) => {
    const out = species.map(V => Float64Array.from(V)), N = dm.length;
    let held = false;
    for (let k = 0; k < face.length; k++) if (face[k].gradRad > face[k].gradAd) {
        let j = k;
        while (j + 1 < face.length && face[j + 1].gradRad > face[j + 1].gradAd) j++;
        if (k === 0 && overshoot > 0) {
            const edge = face[j].r + overshoot * Math.min(face[j].hp, face[j].r);
            while (j + 1 < face.length && face[j + 1].r <= edge) j++;
        }
        let to = Math.min(j + 1, N - 1), zone = 0, skin = 0; // face k + 1 lies between cells k and k + 1
        for (let i = k; i < N; i++) i <= to ? zone += dm[i] : skin += dm[i];
        if (face[j].q > 1 - 1e-3 && skin < zone) to = N - 1;
        held ||= T[k] > 1e8;
        for (let from = k, i = k; i <= to; i++) if (i === to || held && (species[0][i + 1] < 1e-10) !== (species[0][from] < 1e-10)) {
            let mass = 0;
            for (let c = from; c <= i; c++) mass += dm[c];
            species.forEach((V, s) => {
                let amount = 0;
                for (let c = from; c <= i; c++) amount += V[c] * dm[c];
                for (let c = from; c <= i; c++) out[s][c] = amount / mass;
            });
            from = i + 1;
        }
        k = j;
    }
    return out;
};

const copy = model => ({
    ...model, dm: model.dm.slice(), lnRho: model.lnRho.slice(), lnT: model.lnT.slice(), lnR: model.lnR.slice(), L: model.L.slice(),
    X: model.X.slice(), C: model.C.slice(), O: model.O.slice(), CN: model.CN.slice()
});

// The wind of a star past the main sequence, Msun/yr, M, L, R in solar units. Cool: by Reimers (1975), Ṁ = 4·10⁻¹³ η L R / M with
// η = reimers; on and past the asymptotic giant branch (no hydrogen nor helium in the center, which is degenerate) by Blöcker
// (1995) where that is more: Ṁ = 4.83·10⁻⁹ M^−2.1 L^2.7 times Reimers' with η = blocker, the superwind, as the envelope pulsates
// and dust drives it out. As Blöcker has it, the superwind dies as the star leaves the branch and its pulsation in the
// fundamental mode quickens, from a period of 100 to 50 days (Ostlie & Cox 1986: log P = −1.92 − 0.73 log M + 1.86 log R, days),
// its rate going over to Reimers' linearly in its logarithm, as the rates of pulsating stars rise exponentially with their
// periods (linearly in the rate, the superwind blew the envelope away within this fade). Hot, past the branch: the wind a
// planetary nebula nucleus drives by its radiation (Miller Bertolami 2016, eq. 6, after Pauldrach et al. 2004), Ṁ = 9.778·10⁻¹⁵
// L^1.674 (Z/Z☉)^⅔, Z☉ = 0.0176 of the calibrated Sun. The cool wind gives way to the hot one from 8000 to 12 000 K. Neither for
// the red supergiants of massive stars, whose hot cores head for carbon burning, nor for hot massive stars, whose own winds are
// not modelled.
export const wind = (s, reimers, blocker, Z = 0.02) => {
    if (s.Xc > 1e-4) return 0;
    const late = s.Yc < 1e-4 && s.etac > 3, hot = Math.min(1, Math.max(0, (s.Teff - 8000) / 4000));
    const period = 10 ** (-1.92 - 0.73 * Math.log10(s.M) + 1.86 * Math.log10(s.R)), pulsing = Math.min(1, Math.max(0, (period - 50) / 50));
    const superwind = late ? Math.max(reimers, blocker * 4.83e-9 * s.M ** -2.1 * s.L ** 2.7) : reimers;
    const eta = reimers > 0 ? reimers * (superwind / reimers) ** pulsing : pulsing * superwind, cool = eta * 4e-13 * s.L * s.R / s.M;
    return (1 - hot) * cool + (late ? hot * 9.778e-15 * s.L ** 1.674 * (Z / 0.0176) ** (2 / 3) : 0);
};

// the cell where the envelope begins, the layers above that hold the hydrogen of the surface (to 10%), and the mass (g) from the
// center up to it
const envelopeCell = ({ X }) => {
    let k = X.length - 1;
    while (k > 0 && X[k - 1] >= 0.9 * X.at(-1)) k--;
    return k;
};
const envelopeBase = model => faceMasses(model.dm, model.M).inside[envelopeCell(model)];

// Where the mesh floats from the asymptotic giant branch on: the first cell above which matter may flow from cell to cell,
// because it is the matter of the middle of the envelope (which begins with cell `base`), to 10⁻³ in X, C, O and CN, or to 0.05 where
// it is colder than 10⁷ K: nothing burns there, and no harm comes of what the flow blurs. None, the number of cells, where fewer
// than 30 would float. `above` has the masses above the faces
const floatingFrom = (cells, matter, above, base) => {
    const N = cells.length, middle = above.findIndex(x => x < above[base] / 2) - 1, flows = k => matter.every(V => Math.abs(V[k] - V[middle]) < (cells[k].T < 1e7 ? 0.05 : 1e-3));
    let from = N;
    while (from > 2 && flows(from - 1)) from--;
    return N - from < 30 ? N : from;
};

// What the cells and faces of a model changed by from `origin`, the model at the start of the step, over dt: the trend it goes on
// with; with the logarithm of the masses of the cells where the mesh floats
const trendOf = (model, origin, dt, floats) => ({
    cells: model.dm.length, dt, ...Object.fromEntries(['lnRho', 'lnT', 'lnR', 'L'].map(key => [key, Float64Array.from(model[key], (v, i) => v - origin[key][i])])),
    ...floats ? { lnDm: Float64Array.from(model.dm, (v, k) => Math.log(v / origin.dm[k])) } : {}
});

// A better start for Newton: each shell of the model goes on changing as it did over the last step, scaled to this one by f (as
// MESA does), which follows a burning shell that moves out through the mesh; so do the masses of the floating cells, from cell
// `from` up, those of the outer half making up the sum
const goOn = (model, trend, f, from) => {
    for (const key of ['lnRho', 'lnT', 'lnR', 'L']) {
        const V = model[key], D = trend[key];
        for (let i = 0; i < V.length; i++) if (Number.isFinite(D[i])) V[i] += f * D[i];
    }
    const N = model.dm.length;
    if (from === N || !trend.lnDm) return;
    const { below, above } = bothEnds(model.dm, from), dm = model.dm.map((x, k) => x * (k < from ? 1 : Math.exp(f * trend.lnDm[k]))), outer = k => k >= from && below[k + 1] >= above[k + 1];
    let deep = 0, rest = 0;
    for (let k = from; k < N; k++) if (outer(k)) rest += dm[k]; else deep += dm[k];
    const scale = (above[from] - deep) / rest;
    if (scale > 0.5 && scale < 2) model.dm = dm.map((x, k) => outer(k) ? x * scale : x);
};

// The phase of a model, by its center, whether helium has ignited, its envelope (Msun) and its burning. A degenerate center
// (η > 3) with helium burning makes the helium flash and the flashes after it, until the burning reaches the center and makes it
// ordinary gas again; with no helium left in the center, the star is an asymptotic giant while its envelope holds more than 1%
// of its core, then leaves the branch burning hydrogen in a shell (post-AGB: the nucleus of a planetary nebula, once hot), and
// once it is compact (log g > 6.5, a few Earth radii) and that burning gives less than half of its light, it is a white dwarf (a
// cool one may still burn hydrogen at the base of its envelope for a tenth of its light; a giant just off the branch may burn
// little for a while after a thermal pulse).
export const phaseOf = s => s.Xc > 1e-4 ? 'main sequence'
    : s.Yc > 1e-4 ? (!s.ignited ? (s.L > 3 * s.Lstart ? 'red giant' : 'subgiant') : s.etac > 3 ? 'helium flash' : 'helium burning')
        : s.envelope > 0.01 * (s.M - s.envelope) ? 'asymptotic giant' : s.logg > 6.5 && s.pp + s.cno + s.Lhelium / s.L < 0.5 ? 'white dwarf' : 'post-AGB';

// what the history keeps of a model; `state` adds the luminosity at the zero-age main sequence (Lstart), whether helium has
// ignited, the envelope and the wind (Msun, Msun/yr)
const record = (age, dt, iterations, { summary: s, cell }, state) => {
    const half = s.Xs / 2, burntCore = cell.find(c => c.X >= half)?.q ?? 1; // m/M where X climbs to half its surface value
    return {
        age: age / year, dt: dt / year, iterations, phase: phaseOf({ ...s, ...state }), M: s.M, envelope: state.envelope, wind: state.wind,
        L: s.L, R: s.R, Teff: s.Teff, logg: s.logg,
        Tc: s.Tc, rhoc: s.rhoc, etac: s.etac, Tmax: s.Tmax, qTmax: s.qTmax, Xc: s.Xc, Yc: s.Yc, Cc: s.Cc, Oc: s.Oc, Xs: s.Xs,
        nuclear: s.pp + s.cno, cno: s.cno, Lhelium: s.Lhelium, Lneutrino: s.Lneutrino, heliumCore: s.heliumCore, carbonCore: s.carbonCore,
        zones: s.zones.map(z => z.q), burning: [s.burning.q50, s.burning.q90], burntCore: s.Xc < half ? burntCore : 0
    };
};

// a model from plain arrays, as a state keeps them and JSON writes them: the center's ln r, −∞, comes back from a null
const species = ['X', 'C', 'O', 'CN'], arrays = ['dm', 'lnRho', 'lnT', 'lnR', 'L', ...species];
const restored = model => ({ M: model.M, ...Object.fromEntries(arrays.map(key => [key, Float64Array.from(model[key], (v, i) => key === 'lnR' && i === 0 ? -Infinity : v)])) });

// The life of a star of mass M (Msun) from its zero-age main sequence: its history, a line a model, and the full models
// (describe) at the ages in `profiles` (years), each reached exactly, and the last one. It ends at `until`:
//   'hydrogen' — the center runs out of hydrogen (X < 10⁻⁴);
//   'helium' — the center runs out of helium as well, or helium ignites in a degenerate core (the helium flash: L_He > 100 L☉
//   with the electrons of the center degenerate, η > 3);
//   'agb' — on through the helium flash, the burning of helium in the core and the asymptotic giant branch with its thermal
//   pulses, until the wind has left an envelope of a tenth of the degenerate core: the tip of the branch, where the superwind
//   takes the rest within some thousand years, the star leaves the branch and its core, the mass left without the envelope,
//   becomes a white dwarf; or until the center of a massive star reaches 600 MK, where carbon ignites ('carbon'), which this
//   model does not burn;
//   'dwarf' — on past that tip, as the star leaves the branch and burns out, until it is a white dwarf fainter than dwarfL (L☉),
//   or carbon ignites;
// or at maxAge, after maxSteps or maxHours (of the clock on the wall), or when a step fails even at a millionth of a year. A cool star
// loses mass by its wind (see wind) at the efficiencies reimers and blocker, from its envelope (see mesh.shed).
// Every keepEvery steps the state of the run is kept (and handed to onKeep, with the history): the model and all the next step hangs on,
// as plain arrays and numbers. The one kept 200–400 steps before the end comes back as `restart`, the last one as `state`. Either goes
// on as `start`: from its model alone, or, with the records up to it as `start.history`, as the same run, to the last digit.
export const evolve = (Mstar, physics, { cells = 600, maxAge = 2e10, until = 'hydrogen', maxSteps = 50000, maxHours = Infinity, profiles = [], remeshEvery = 1, coreStep = 0.002, shellStep = 0.25,
    maxIterations = 15, reimers = 0, blocker = 0, dwarfL = 1e-3, start = null, mesh = 'local', floating = true, heun = true, heat = 'energy', newton = {},
    keepEvery = 200, onStep, onKeep, onProfile, onFail, onIteration } = {}) => {
    // mesh, floating, heun, heat and newton (options of solver.newton) choose the methods, for tests
    let model = start ? { ...restored(start.model), physics } : zamsStar(Mstar, physics, cells), [age, dt] = start ? start.clock ?? [start.age * year, start.dt * year] : [0, 1e5 * year];
    let d = describe(model), failures = start?.failures ?? 0, ignited = start?.ignited ?? false, trend = start?.trend ?? null;
    const L0 = start?.L0 ?? d.summary.L, saved = [], stops = profiles.map(t => t * year).filter(t => !start || t > age * (1 + 1e-9)).sort((a, b) => a - b);
    const state = (d, model) => ({ Lstart: L0, ignited, envelope: (model.M - envelopeBase(model)) / Msun, wind: wind(d.summary, reimers, blocker, physics.settings.Z) });
    const history = start?.history ?? [record(age, 0, 0, d, state(d, model))], began = performance.now();
    const profile = last => { saved.push({ age: age / year, ...last, ...d }), onProfile?.(saved.at(-1)); };
    if (stops[0] === 0) profile(), stops.shift();
    let reason = 'maxSteps', steps = history.length - 1, halved = 0, { rest = 0, pace = 1 } = start ?? {}; // rest: the steps for which the floating cells stay as they are; pace: see solve
    const snapshot = () => ({
        steps, failures, age: age / year, dt: dt / year, clock: [age, dt], L0, ignited, rest, pace, // clock: age and dt in seconds
        trend: trend && Object.fromEntries(Object.entries(trend).map(([key, v]) => [key, typeof v === 'number' ? v : Array.from(v)])),
        model: Object.fromEntries(['M', ...arrays].map(key => [key, key === 'M' ? model.M : Array.from(model[key])]))
    });
    const kept = start?.history ? [{ ...start, history: undefined }] : []; // a run carried on has its start to go back to
    while (steps < maxSteps) {
        const s = d.summary;
        if (performance.now() - began > maxHours * 3.6e6) { reason = 'maxHours'; break; }
        if (age >= maxAge * year * (1 - 1e-9)) { reason = 'maxAge'; break; }
        if (s.Xc < 1e-4 && until === 'hydrogen') { reason = 'hydrogen'; break; }
        if (until === 'helium' && s.Lhelium > 100 && s.etac > 3) { reason = 'helium flash'; break; }
        if (until === 'helium' && s.Yc < 1e-4 && s.Xc < 1e-4) { reason = 'helium'; break; }
        if (until === 'agb' && s.Yc < 1e-4 && s.Xc < 1e-4 && s.etac > 3 && history.at(-1).envelope < 0.1 * (s.M - history.at(-1).envelope)) { reason = 'AGB tip'; break; }
        if ((until === 'agb' || until === 'dwarf') && s.Tc > 6e8) { reason = 'carbon'; break; }
        if (until === 'dwarf' && history.at(-1).phase === 'white dwarf' && s.L < dwarfL) { reason = 'white dwarf'; break; }
        const target = Math.min(maxAge * year, stops[0] ?? Infinity);
        const step = Math.min(dt, target - age), begin = copy(model), faces = faceMasses(begin.dm, begin.M), N = begin.dm.length;
        // burn at the rates of the model at the start
        const rates = d.cell.map(rateCoefficients), ashes = burn(d.cell, rates, step, physics.cycle.all), envelopeFrom = envelopeBase(model);
        // past the burning of helium, with a degenerate center, the mesh floats above the burning shells
        const late = floating && heat === 'energy' && s.Xc < 1e-4 && s.Yc < 1e-4 && s.etac > 3, from = late ? floatingFrom(d.cell, ashes, faces.above, envelopeCell(model)) : N, floats = from < N;
        // the wind takes its mass off the envelope, at most half of it a step; off the outer half of floating cells, so that the
        // faces deep down, where the cells are tiny, stay where they were in the mass
        const base = floats ? faces.inside[faces.above.findIndex(x => x < faces.above[from] / 2) - 1] : envelopeFrom, blown = Math.min(wind(s, reimers, blocker, physics.settings.Z) * Msun * step / year, 0.5 * (model.M - base));
        if (blown > 0) model = shed(model, blown, base);
        // then mix the convective zones
        const masses = model.dm, temperatures = d.cell.map(c => c.T), mixed = matter => mix(matter, masses, d.face, temperatures, physics.settings.overshoot);
        let matter = mixed(ashes);
        [model.X, model.C, model.O, model.CN] = matter;
        const went = trend;
        let shares = null;
        if (floats) ({ model, trend, shares } = regrid(model, cells, from, trend, rest > 0));
        const origin = copy(model);
        if (trend && trend.cells === model.dm.length) goOn(model, trend, step / trend.dt, from);
        // the shells as they were, at their new composition, for the heat they give off
        const previous = heat === 'entropy' ? { lnT: begin.lnT, lnP: Float64Array.from(d.cell, c => Math.log(c.P)) }
            : { rho: Float64Array.from(begin.lnRho, Math.exp), u: new Float64Array(N), P: new Float64Array(N), dm: begin.dm, lost: begin.M - model.M };
        const refresh = () => {
            if (heat === 'entropy') return;
            previous.rho.forEach((rho, k) => {
                const was = physics.thermo(rho, Math.exp(begin.lnT[k]), matter[0][k], matter[1][k], matter[2][k]);
                previous.u[k] = was.u, previous.P[k] = was.P;
            });
        };
        refresh();
        // the composition of the floating cells: that of the matter now in them
        const fill = () => {
            const ends = bothEnds(model.dm, from), gather = gatherer(begin.dm, from, previous.lost, false);
            species.forEach((key, i) => {
                const V = matter[i], surface = V[N - 1];
                for (let k = from; k < model.dm.length; k++) model[key][k] = surface + gather(k, ends, model.dm[k], j => V[j] - surface) / model.dm[k];
            });
        };
        const options = { previous, float: floats ? { from, shares } : null, dt: step, pace, maxIterations: 60, tolerance: 1e-8, ...newton, onIteration };
        let result;
        try {
            result = solve(model, options);
            // then burn again from the start at the mean of the rates at both ends of the step, and solve once more: second order
            // in dt, so that a burning shell that moves out through the mesh within the step burns what it passes
            if (heun) {
                const end = describe(model), averaged = d.cell.map((b, k) => {
                    if (k >= from) return rates[k]; // what little burns in a floating cell: other matter is in it by the end
                    const c = end.cell[k], at = physics.burning(c.rho, c.T, b.X, b.C, b.O, b.CN, c);
                    return rateCoefficients({ ...b, ...at }).map((v, i) => (v + rates[k][i]) / 2);
                });
                matter = mixed(burn(d.cell, averaged, step, physics.cycle.all));
                species.forEach((key, i) => { model[key] = floats ? model[key].map((x, k) => k < from ? matter[i][k] : x) : matter[i]; });
                if (floats) fill();
                refresh();
                const again = solve(model, options);
                result = { iterations: result.iterations, total: result.iterations + again.iterations };
            }
            if (floats) fill();
        } catch (error) {
            onFail?.(error, step / year, d, model);
            // where the mesh floats, it may be the splitting and merging of its cells that Newton cannot make up, as at the
            // opacity peak of iron, and no shorter step would mend that: so the same step once more with the cells as they were,
            // which then stay so for ten steps. Else half the step, and half the pace, as layers that take the whole of their fall
            // to give off their heat do not feel a step shorter than that; the pace grows back by a quarter a step. The first
            // of these tries still goes on from the trend, the next ones do not
            const again = floats && !rest;
            model = begin, failures++;
            if (again) rest = 10; else dt = step / 2, pace = Math.max(1 / 32, pace / 2), halved++;
            trend = floats && halved < 2 ? went : null;
            if (dt < 1e-6 * year) { reason = 'failed'; break; }
            continue;
        }
        age += step, steps++, halved = 0, rest = Math.max(0, rest - 1), pace = Math.min(1, 1.25 * pace);
        trend = trendOf(model, origin, step, floats);
        const next = describe(model), a = s, b = next.summary, ln = (p, q) => Math.abs(Math.log(q / p));
        // the next dt: each change against its allowance, at most 1.25 times the step just taken
        // the cores grow by at most coreStep of the mass, and the helium core by at most shellStep of the hydrogen-burning shell
        // (where 5–95% of it burns), so that the shell never jumps across itself in a step; the wind thins the envelope by at most 5%
        const shell = Math.max(shellStep * (a.shell[1] - a.shell[0]), 1e-6), grown = key => Math.abs(b[key] * b.M - a[key] * a.M) / a.M;
        const inside = Math.max(Math.abs(b.Xc - a.Xc) / 0.01, Math.abs(b.Yc - a.Yc) / 0.01, grown('heliumCore') / Math.min(coreStep, a.Xc < 1e-4 ? shell : coreStep),
            grown('carbonCore') / coreStep, blown > 0 ? ln(begin.M - envelopeFrom, model.M - envelopeBase(model)) / 0.05 : 0,
            ln(a.Tc, b.Tc) / 0.01, ln(a.rhoc, b.rhoc) / 0.03, ln(a.Tmax, b.Tmax) / 0.01, ln(a.Lhelium + 1e-3 * a.L, b.Lhelium + 1e-3 * b.L) / 0.1);
        const surface = Math.max(ln(a.L, b.L) / 0.02, ln(a.R, b.R) / 0.02, ln(a.Teff, b.Teff) / 0.01), factor = c => Math.min(1.25, Math.max(0.3, 0.9 / Math.max(c, 1e-9)));
        // the surface of an asymptotic giant, or of what becomes of it, does not hold the step below 0.03 of the time it would
        // take to fall, √(R³ / GM): a thin envelope swings in L and R within days then, which a star in balance at all times
        // cannot tell
        const floor = floats ? 0.03 * Math.sqrt((b.R * Rsun) ** 3 / (G * model.M)) : 0;
        dt = Math.min(step * factor(inside), Math.max(step * factor(surface), Math.min(floor, 1.25 * step)), result.iterations > maxIterations ? 0.8 * step : Infinity);
        d = next, ignited ||= b.Xc < 1e-4 && b.Lhelium > 0.01 * b.L;
        history.push(record(age, step, result.iterations, d, state(d, model)));
        if (stops.length && age >= stops[0] * (1 - 1e-9)) profile(), stops.shift();
        onStep?.(history.at(-1), steps, model, { model, age: age / year, dt: dt / year, L0, ignited });
        // the mesh of the helium core stays as it is through a helium flash, until the burning reaches the center, and while helium
        // burns faster than the star shines or its burning runs away or dies down: with steps of hours, the small error of splitting
        // a cell would read as a burst of heat
        const flashing = history.at(-1).phase === 'helium flash' || b.Lhelium > b.L || b.Lhelium > 0.01 * b.L && ln(a.Lhelium, b.Lhelium) > 0.02;
        if (steps % remeshEvery === 0) {
            // where the mesh floats, the next step adjusts it, and the trend goes along
            const adjusted = mesh === 'global' ? { ...remesh(model, cells), changed: 1 }
                : refine(model, cells, { merge: mesh !== 'split', from: flashing ? b.heliumCore * model.M : 0, ...floats ? { upTo: from, trend } : {} });
            // a mesh with a cell that is not finite is dropped, and the step goes on from the old one
            const finite = adjusted.changed && ['lnRho', 'lnT', 'L'].every(key => adjusted[key].every(Number.isFinite)) && adjusted.lnR.every((x, i) => i === 0 || Number.isFinite(x));
            if (finite) ({ trend = null, ...model } = adjusted), d = describe(model);
        }
        if (steps % keepEvery === 0) {
            if (kept.push(snapshot()) > 2) kept.shift();
            onKeep?.(kept.at(-1), history);
        }
    }
    profile({ last: true });
    return { M: Mstar, history, profiles: saved, reason, steps, failures, settings: physics.settings, restart: kept[0] ?? null, state: snapshot() };
};
