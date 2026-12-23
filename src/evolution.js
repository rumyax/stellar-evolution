import { G, Lsun, Msun, Rsun, year } from './constants.js';
import { releaseAlpha, releaseCarbon, releaseCNO } from './physics.js';
import { faceMasses, refine, remesh, shed } from './mesh.js';
import { describe, solve, zams } from './star.js';

// Evolution: a sequence of static models, each a time step dt after the one before. A step
//   1. burns, in every cell at the rates of the model at its start: hydrogen to helium, dX/dt = −ε_pp/Q_pp − ε_CNO/Q_CNO with
//      ε_pp ∝ X² and ε_CNO ∝ X, integrated exactly; then helium to carbon (3α, dY/dt ∝ −Y³) and carbon to oxygen (dO/dt ∝ CY),
//      implicitly (backward Euler), as those run away; after the structure is solved (3.), burns again from the start at the
//      mean of the rates of both ends, and solves once more (Heun's method, second order in dt);
//   2. mixes each convective zone of the model at its start to a uniform composition, as convection does in a small part of a step;
//   3. solves the structure with the new composition, the shells releasing the heat they lose by the first law (ε_grav, see
//      star.solve).
// dt grows by at most 1.25 a step and shrinks so that the central X and Y, the cores, L, R, Teff, Tc and ρc change little; a step
// whose Newton iterations fail is taken again at half the dt. After each step the mesh is adjusted locally (mesh.refine): cells
// split or merge where the star changed, the rest keep their values, so that no shell seems to lose or gain heat.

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

// X after dt at the fixed rates a = dX/dt / X² (pp) and b = dX/dt / X (CNO): dX/dt = −aX² − bX; traces below 10⁻³⁰ are gone
const burnt = (X, a, b, dt) => {
    if (!(X > 1e-30 && Number.isFinite(a) && Number.isFinite(b))) return 0;
    if (b * dt < 1e-9) return X / (1 + a * X * dt);
    const fall = -Math.expm1(-b * dt);
    return b * X * (1 - fall) / (b + a * X * fall);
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

// the rate coefficients of a cell: a = (dX/dt)/X² (pp), b = (dX/dt)/X (CNO), A = −(dY/dt)/Y³ (3α), B = (dO/dt)/CY (¹²C + α)
const rateCoefficients = c => [
    c.X > 1e-30 ? c.pp / (c.ppRelease * c.X * c.X) : 0, c.X > 1e-30 ? c.cno / (releaseCNO * c.X) : 0,
    c.Y > 1e-30 ? c.alpha / (releaseAlpha * c.Y ** 3) : 0, c.C > 1e-30 && c.Y > 1e-30 ? c.carbon / (releaseCarbon * c.C * c.Y) : 0
];

// the composition of the cells after dt at the given rate coefficients: hydrogen first, then helium
const burn = (cells, rates, dt) => {
    const X = new Float64Array(cells.length), C = Float64Array.from(cells, c => c.C), O = Float64Array.from(cells, c => c.O);
    cells.forEach((c, k) => {
        const [a, b, A, B] = rates[k];
        X[k] = burnt(c.X, a, b, dt);
        const Y = c.Y + c.X - X[k];
        if (A + B > 0 && Y > 1e-30) {
            const [y, cc] = heliumBurnt(Y, c.C, A, B, dt);
            C[k] = cc, O[k] = Math.max(0, c.O + (Y - y) + (c.C - cc));
        }
    });
    return [X, C, O];
};

// cells mixed by convection: the faces where ∇rad > ∇ad join the cells on both sides of them; each array of `species` averaged.
// A convective core mixes further out by `overshoot` times the pressure scale height at its edge (no more than its radius), as
// its moving gas does not stop dead where it stops being buoyant; a zone that reaches within a thousandth of the mass of the
// surface takes in the thin radiative skin above it, as the surface shows the composition of a convective envelope, if the skin
// holds less mass than the zone (not so a thin zone under the hydrogen layer of a white dwarf, which is lighter). A zone whose
// base is hotter than 10⁸ K does not mix across the edge of the hydrogen-free core (X < 10⁻⁴): hydrogen carried into it would burn
// within seconds on its way down, at the top of the zone, not at its base as instantaneous mixing would have it. This keeps the
// hydrogen of a white dwarf out of the convective zone of a late helium flash (in real stars it burns there in a flash of its
// own: the born-again stars), which is beyond this model. Cooler zones mix across: the second dredge-up of 4–7 Msun.
const mix = (species, dm, face, T, overshoot = 0) => {
    const out = species.map(V => Float64Array.from(V)), N = dm.length;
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
        const held = T[k] > 1e8;
        for (let from = k, i = k; i <= to; i++) if (i === to || held && (species[0][i + 1] < 1e-4) !== (species[0][from] < 1e-4)) {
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
    X: model.X.slice(), C: model.C.slice(), O: model.O.slice()
});

// The wind of a star past the main sequence, Msun/yr, M, L, R in solar units. Cool: by Reimers (1975), Ṁ = 4·10⁻¹³ η L R / M
// with η = reimers; on and past the asymptotic giant branch (no hydrogen nor helium in the center, which is degenerate) by
// Blöcker (1995) where that is more: Ṁ = 4.83·10⁻⁹ M^−2.1 L^2.7 times Reimers' with η = blocker, the superwind, as the envelope
// pulsates and dust drives it out. As Blöcker has it, the superwind dies as the star leaves the branch and its pulsation in
// the fundamental mode quickens, from a period of 100 to 50 days (Ostlie & Cox 1986: log P = −1.92 − 0.73 log M + 1.86 log R,
// days), its rate going over to Reimers' linearly in its logarithm, as the rates of pulsating stars rise exponentially with
// their periods (linearly in the rate, the superwind blew the envelope away within this fade). Hot, past the branch: the wind a planetary nebula nucleus drives by its radiation (Miller Bertolami
// 2016, eq. 6, after Pauldrach et al. 2004), Ṁ = 9.778·10⁻¹⁵ L^1.674 (Z/Z☉)^⅔, Z☉ = 0.0176 of the calibrated Sun. The cool wind
// gives way to the hot one from 8000 to 12 000 K. Neither for the red supergiants of massive stars, whose hot cores head for
// carbon burning, nor for hot massive stars, whose own winds are not modelled.
export const wind = (s, reimers, blocker, Z = 0.02) => {
    if (s.Xc > 1e-4) return 0;
    const late = s.Yc < 1e-4 && s.etac > 3, hot = Math.min(1, Math.max(0, (s.Teff - 8000) / 4000));
    const period = 10 ** (-1.92 - 0.73 * Math.log10(s.M) + 1.86 * Math.log10(s.R)), pulsing = Math.min(1, Math.max(0, (period - 50) / 50));
    const superwind = late ? Math.max(reimers, blocker * 4.83e-9 * s.M ** -2.1 * s.L ** 2.7) : reimers;
    const eta = reimers > 0 ? reimers * (superwind / reimers) ** pulsing : pulsing * superwind, cool = eta * 4e-13 * s.L * s.R / s.M;
    return (1 - hot) * cool + (late ? hot * 9.778e-15 * s.L ** 1.674 * (Z / 0.0176) ** (2 / 3) : 0);
};

// the mass (g) from the center up to the envelope, the layers above that hold the hydrogen of the surface (to 10%)
const envelopeBase = ({ M, dm, X }) => {
    let k = X.length - 1;
    while (k > 0 && X[k - 1] >= 0.9 * X.at(-1)) k--;
    return faceMasses(dm, M).inside[k];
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
const arrays = ['dm', 'lnRho', 'lnT', 'lnR', 'L', 'X', 'C', 'O'];
const restored = model => ({ M: model.M, ...Object.fromEntries(arrays.map(key => [key, Float64Array.from(model[key], (v, i) => key === 'lnR' && i === 0 ? -Infinity : v)])) });

// The life of a star of mass M (Msun) from its zero-age main sequence: its history, a line a model, and the full models
// (describe) at the ages in `profiles` (years), each reached exactly, and the last one. It ends at `until`:
//   'hydrogen' — the center runs out of hydrogen (X < 10⁻⁴);
//   'helium' — the center runs out of helium as well, or helium ignites in a degenerate core (the helium flash: L_He > 100 L☉
//   with the electrons of the center degenerate, η > 3);
//   'agb' — on through the helium flash, the burning of helium in the core and the asymptotic giant branch with its thermal
//   pulses, until the wind has left an envelope of a tenth of the degenerate core: the tip of the branch, where the superwind
//   takes the rest within some thousand years, the star leaves the branch and its core, the mass left without the envelope,
//   becomes a white dwarf (a static model can follow neither that envelope, whose base then runs on radiation pressure, nor its
//   loss); or until the center of a massive star reaches 600 MK, where carbon ignites ('carbon'), which this model does not burn;
//   'dwarf' — on past that tip, as the star leaves the branch and burns out, until it is a white dwarf fainter than dwarfL (L☉),
//   or carbon ignites;
// or at maxAge, after maxSteps or maxHours (of the clock on the wall), or when a step fails even at a millionth of a year. A cool star
// loses mass by its wind (see wind) at the efficiencies reimers and blocker, from its envelope (see mesh.shed).
// Every keepEvery steps the state of the run is kept (and handed to onKeep, with the history): the model and all the next step hangs on,
// as plain arrays and numbers. The one kept 200–400 steps before the end comes back as `restart`, the last one as `state`. Either goes
// on as `start`: from its model alone, or, with the records up to it as `start.history`, as the same run, to the last digit.
export const evolve = (Mstar, physics, { cells = 600, maxAge = 2e10, until = 'hydrogen', maxSteps = 50000, maxHours = Infinity, profiles = [], remeshEvery = 1, coreStep = 0.002, shellStep = 0.25,
    maxIterations = 15, reimers = 0, blocker = 0, dwarfL = 1e-3, start = null, mesh = 'local', heun = true, heat = 'energy', newton = {}, continuation = true, surfaceFloor = 0.1,
    keepEvery = 200, onStep, onKeep, onProfile, onFail, onIteration } = {}) => {
    // mesh, heun, heat, newton (options of solver.newton) and continuation ('always', or false for never) choose the methods, for tests
    let model = start ? { ...restored(start.model), physics } : zamsStar(Mstar, physics, cells), [age, dt] = start ? start.clock ?? [start.age * year, start.dt * year] : [0, 1e5 * year];
    let d = describe(model), failures = start?.failures ?? 0, continued = start?.continued ?? 0, ignited = start?.ignited ?? false, trend = start?.trend ?? null;
    const L0 = start?.L0 ?? d.summary.L, saved = [], stops = profiles.map(t => t * year).filter(t => !start || t > age * (1 + 1e-9)).sort((a, b) => a - b);
    const state = (d, model) => ({ Lstart: L0, ignited, envelope: (model.M - envelopeBase(model)) / Msun, wind: wind(d.summary, reimers, blocker, physics.settings.Z) });
    const history = start?.history ?? [record(age, 0, 0, d, state(d, model))], began = performance.now();
    const profile = last => { saved.push({ age: age / year, ...last, ...d }), onProfile?.(saved.at(-1)); };
    if (stops[0] === 0) profile(), stops.shift();
    let reason = 'maxSteps', steps = history.length - 1;
    const snapshot = () => ({
        steps, failures, continued, age: age / year, dt: dt / year, clock: [age, dt], L0, ignited, race: { ...race, pace: [...race.pace] }, // clock: age and dt in seconds
        trend: trend && Object.fromEntries(Object.entries(trend).map(([key, v]) => [key, typeof v === 'number' ? v : Array.from(v)])),
        model: Object.fromEntries(['M', ...arrays].map(key => [key, key === 'M' ? model.M : Array.from(model[key])]))
    });
    const kept = start?.history ? [{ ...start, history: undefined }] : []; // a run carried on has its start to go back to
    // From the tip of the AGB on, a step that Newton cannot take is halved, or reached by continuation in dt (see solveStep), which costs
    // some twenty ordinary steps but lets the steps grow where halving keeps them at days for good. Which of the two carries the star
    // farther for the same work changes along the way, so they race: each way (0 halves, 1 continues) goes on for 1000 Newton
    // iterations at a time; the one with the better pace, seconds of the star an iteration, takes the next turn, and the other gets
    // a turn to show its pace anew every eighth time
    const race = start?.race ? { ...start.race, pace: [...start.race.pace] } : { way: 0, pace: [null, null], time: 0, work: 0, trouble: false, turns: 0 };
    let work = 0; // Newton iterations of the step at hand
    const judge = (time, trouble) => {
        race.time += time, race.work += work, race.trouble ||= trouble;
        if (race.work < 1000) return;
        if (race.trouble) {
            const other = 1 - race.way;
            race.pace[race.way] = race.time / race.work;
            if (race.pace[other] === null || race.pace[other] > race.pace[race.way] || ++race.turns >= 8) race.way = other, race.turns = 0;
        }
        race.time = race.work = 0, race.trouble = false;
    };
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
        const step = Math.min(dt, target - age), begin = copy(model);
        // the wind takes its mass off the envelope first, at most half of it a step
        const envelopeFrom = envelopeBase(model), blown = Math.min(wind(s, reimers, blocker, physics.settings.Z) * Msun * step / year, 0.5 * (model.M - envelopeFrom));
        if (blown > 0) model = shed(model, blown, envelopeFrom);
        // burn at the rates of the model at the start, then mix the convective zones
        const rates = d.cell.map(rateCoefficients);
        [model.X, model.C, model.O] = mix(burn(d.cell, rates, step), model.dm, d.face, d.cell.map(c => c.T), physics.settings.overshoot);
        // a better start for Newton: each shell goes on changing as it did over the last step, scaled to this one (as MESA does),
        // which follows a burning shell that moves out through the mesh
        if (trend && trend.cells === model.dm.length) for (const key of ['lnRho', 'lnT', 'lnR', 'L']) {
            const V = model[key], D = trend[key], f = step / trend.dt;
            for (let i = 0; i < V.length; i++) if (Number.isFinite(D[i])) V[i] += f * D[i];
        }
        // the shells as they were, at their new composition, for the heat they give off
        const previous = heat === 'entropy' ? { lnT: begin.lnT, lnP: Float64Array.from(d.cell, c => Math.log(c.P)) }
            : { rho: Float64Array.from(begin.lnRho, Math.exp), u: new Float64Array(begin.dm.length), P: new Float64Array(begin.dm.length) };
        const refresh = () => {
            if (heat === 'entropy') return;
            previous.rho.forEach((rho, k) => {
                const old = physics.thermo(rho, Math.exp(begin.lnT[k]), model.X[k], model.C[k], model.O[k]);
                previous.u[k] = old.u, previous.P[k] = old.P;
            });
        };
        refresh();
        // the step solved; failing that, halved, or reached by continuation in dt, whichever leads the race: the same step (its
        // composition and mass as they are now) solved first for dt/64 from the structure at its start, which it hardly leaves,
        // then for dt stretched back, each solve from the last solution. Newton cannot always jump to the end of a long step at
        // once, though the step has a solution: a giant leaving the AGB, its envelope in thermal balance within days, stalled at
        // steps of hours without it (see docs/numerics.md)
        const structure = ['lnRho', 'lnT', 'lnR', 'L'], options = { previous, dt: step, maxIterations: 30, tolerance: 1e-8, ...newton, onIteration: (...now) => { work++; onIteration?.(...now); } };
        const before = continued;
        work = 0;
        // only from the tip of the AGB on (its envelope below a tenth of the core), where it is needed: earlier, in a helium flash,
        // steps reached so took a 1 Msun star down another path, to a failure the halved steps had never met
        const tip = s.Xc < 1e-4 && s.Yc < 1e-4 && s.etac > 3 && history.at(-1).envelope < 0.1 * (s.M - history.at(-1).envelope);
        const solveStep = () => {
            try { return solve(model, options); } catch (error) {
                if (!tip || !continuation || continuation !== 'always' && !race.way) throw error;
                const set = from => structure.forEach(key => model[key].set(from[key])), copyOf = () => Object.fromEntries(structure.map(key => [key, model[key].slice()]));
                set(begin);
                let last = null, reached = 0, dtc = step / 64, factor = 2;
                for (;;) {
                    let iterations;
                    try { ({ iterations } = solve(model, { ...options, dt: dtc })); } catch {
                        set(last ?? begin);
                        if (last) { factor = Math.sqrt(factor); if (factor < 1.05) throw error; dtc = Math.min(step, reached * factor); }
                        else { dtc /= 4; if (dtc < step / 4096) throw error; }
                        continue;
                    }
                    if (dtc >= step) {
                        // a surface that went dark or swelled within the step is another branch of the equations, not its end: at
                        // the peak of a helium flash it found one with 10⁻³ L☉ at the surface, the flash's heat held inside
                        const N = model.dm.length, jump = Math.max(Math.abs(Math.log(model.L[N] / begin.L[N])), Math.abs(model.lnR[N] - begin.lnR[N]));
                        if (!(jump < 0.5)) throw error;
                        return continued++, { iterations }; // those of the last solve, which the next dt heeds
                    }
                    last = copyOf(), reached = dtc, factor = Math.min(4, factor * 1.5), dtc = Math.min(step, reached * factor);
                }
            }
        };
        let result;
        try {
            result = solveStep();
            // then burn again from the start at the mean of the rates at both ends of the step, and solve once more: second order
            // in dt, so that a burning shell that moves out through the mesh within the step burns what it passes
            if (heun) {
                const end = describe(model), averaged = end.cell.map((c, k) => {
                    const b = d.cell[k], at = physics.burning(c.rho, c.T, b.X, b.C, b.O, c);
                    return rateCoefficients({ ...b, ...at }).map((v, i) => (v + rates[k][i]) / 2);
                });
                [model.X, model.C, model.O] = mix(burn(d.cell, averaged, step), model.dm, d.face, d.cell.map(c => c.T), physics.settings.overshoot);
                refresh();
                const again = solveStep();
                result = { iterations: result.iterations, total: result.iterations + again.iterations };
            }
        } catch (error) {
            onFail?.(error, step / year, d, model);
            model = begin, dt = step / 2, failures++, trend = null;
            if (tip) judge(0, true);
            if (dt < 1e-6 * year) { reason = 'failed'; break; }
            continue;
        }
        age += step, steps++;
        if (tip) judge(step, continued > before);
        trend = { cells: model.dm.length, dt: step, ...Object.fromEntries(['lnRho', 'lnT', 'lnR', 'L'].map(key => [key, Float64Array.from(model[key], (v, i) => v - begin[key][i])])) };
        const next = describe(model), a = s, b = next.summary, ln = (p, q) => Math.abs(Math.log(q / p));
        // the next dt: each change against its allowance, at most 1.25 times the step just taken
        // the cores grow by at most coreStep of the mass, and the helium core by at most shellStep of the hydrogen-burning shell
        // (where 5–95% of it burns), so that the shell never jumps across itself in a step; the wind thins the envelope by at most 5%
        const shell = Math.max(shellStep * (a.shell[1] - a.shell[0]), 1e-6), grown = key => Math.abs(b[key] * b.M - a[key] * a.M) / a.M;
        const inside = Math.max(Math.abs(b.Xc - a.Xc) / 0.01, Math.abs(b.Yc - a.Yc) / 0.01, grown('heliumCore') / Math.min(coreStep, a.Xc < 1e-4 ? shell : coreStep),
            grown('carbonCore') / coreStep, blown > 0 ? ln(begin.M - envelopeFrom, model.M - envelopeBase(model)) / 0.05 : 0,
            ln(a.Tc, b.Tc) / 0.01, ln(a.rhoc, b.rhoc) / 0.03, ln(a.Tmax, b.Tmax) / 0.01, ln(a.Lhelium + 1e-3 * a.L, b.Lhelium + 1e-3 * b.L) / 0.1);
        const surface = Math.max(ln(a.L, b.L) / 0.02, ln(a.R, b.R) / 0.02, ln(a.Teff, b.Teff) / 0.01), factor = c => Math.min(1.25, Math.max(0.3, 0.9 / Math.max(c, 1e-9)));
        // past the asymptotic giant branch (an envelope of less than a hundredth of the core), the surface does not hold the step
        // below a tenth of the thermal time of the envelope, G M M_env / R L: so thin an envelope swings in L and R within days, a
        // pulsation that steps longer than it damp out. On the branch, the thermal pulses of a massive envelope need the short steps
        const above = model.M - envelopeBase(model), envelope = above * G * model.M / (b.R * Rsun * b.L * Lsun);
        const floor = b.Xc < 1e-4 && b.Yc < 1e-4 && above < 0.01 * (model.M - above) ? surfaceFloor * envelope : 0;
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
            const adjusted = mesh === 'global' ? { ...remesh(model, cells), changed: 1 } : refine(model, cells, { merge: mesh !== 'split', from: flashing ? b.heliumCore * model.M : 0 });
            // a mesh with a cell that is not finite is dropped, and the step goes on from the old one
            const finite = adjusted.changed && ['lnRho', 'lnT', 'L'].every(key => adjusted[key].every(Number.isFinite)) && adjusted.lnR.every((x, i) => i === 0 || Number.isFinite(x));
            if (finite) model = adjusted, d = describe(model), trend = null;
        }
        if (steps % keepEvery === 0) {
            if (kept.push(snapshot()) > 2) kept.shift();
            onKeep?.(kept.at(-1), history);
        }
    }
    profile({ last: true });
    return { M: Mstar, history, profiles: saved, reason, steps, failures, continued, settings: physics.settings, restart: kept[0] ?? null, state: snapshot() };
};
