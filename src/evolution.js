import { Msun, year } from './constants.js';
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
// surface takes in the thin radiative skin above it, as the surface shows the composition of a convective envelope
const mix = (species, dm, face, overshoot = 0) => {
    const out = species.map(V => Float64Array.from(V)), N = dm.length;
    for (let k = 0; k < face.length; k++) if (face[k].gradRad > face[k].gradAd) {
        let j = k;
        while (j + 1 < face.length && face[j + 1].gradRad > face[j + 1].gradAd) j++;
        if (k === 0 && overshoot > 0) {
            const edge = face[j].r + overshoot * Math.min(face[j].hp, face[j].r);
            while (j + 1 < face.length && face[j + 1].r <= edge) j++;
        }
        const to = face[j].q > 1 - 1e-3 ? N - 1 : Math.min(j + 1, N - 1); // face k + 1 lies between cells k and k + 1
        let mass = 0;
        for (let i = k; i <= to; i++) mass += dm[i];
        species.forEach((V, s) => {
            let amount = 0;
            for (let i = k; i <= to; i++) amount += V[i] * dm[i];
            for (let i = k; i <= to; i++) out[s][i] = amount / mass;
        });
        k = j;
    }
    return out;
};

const copy = model => ({
    ...model, dm: model.dm.slice(), lnRho: model.lnRho.slice(), lnT: model.lnT.slice(), lnR: model.lnR.slice(), L: model.L.slice(),
    X: model.X.slice(), C: model.C.slice(), O: model.O.slice()
});

// The wind of a cool star past the main sequence, Msun/yr: by Reimers (1975), Ṁ = 4·10⁻¹³ η L R / M in solar units with
// η = reimers; on the asymptotic giant branch (no hydrogen nor helium in the center, which is degenerate) by Blöcker (1995)
// where that is more: Ṁ = 4.83·10⁻⁹ M^−2.1 L^2.7 times Reimers' with η = blocker, as the envelope pulsates and dust drives it out
// (the superwind); not so the red supergiants of massive stars, whose hot cores head for carbon burning. It fades out from 8000
// to 12 000 K, as a hot star blows no such wind.
const wind = (s, reimers, blocker) => {
    if (s.Xc > 1e-4) return 0;
    const base = 4e-13 * s.L * s.R / s.M, cool = Math.min(1, Math.max(0, (12000 - s.Teff) / 4000));
    return cool * (s.Xc < 1e-4 && s.Yc < 1e-4 && s.etac > 3 ? Math.max(reimers, blocker * 4.83e-9 * s.M ** -2.1 * s.L ** 2.7) : reimers) * base;
};

// the mass (g) from the center up to the envelope, the layers above that hold the hydrogen of the surface (to 10%)
const envelopeBase = ({ M, dm, X }) => {
    let k = X.length - 1;
    while (k > 0 && X[k - 1] >= 0.9 * X.at(-1)) k--;
    return faceMasses(dm, M).inside[k];
};

// The phase of a model, by its center and whether helium has ignited. A degenerate center (η > 3) with helium burning makes the
// helium flash and the flashes after it, until the burning reaches the center and makes it ordinary gas again; with no helium
// left in the center, the star is an asymptotic giant.
const phaseOf = s => s.Xc > 1e-4 ? 'main sequence'
    : s.Yc > 1e-4 ? (!s.ignited ? (s.L > 3 * s.Lstart ? 'red giant' : 'subgiant') : s.etac > 3 ? 'helium flash' : 'helium burning')
        : 'asymptotic giant';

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
// or at maxAge, after maxSteps, or when a step fails even at a millionth of a year. A cool star loses mass by its wind (see wind)
// at the efficiencies reimers and blocker, from its envelope (see mesh.shed).
export const evolve = (Mstar, physics, { cells = 600, maxAge = 2e10, until = 'hydrogen', maxSteps = 20000, profiles = [], remeshEvery = 1, coreStep = 0.002, shellStep = 0.25, maxIterations = 15,
    reimers = 0, blocker = 0, start = null, mesh = 'local', heun = true, heat = 'energy', newton = {}, onStep, onFail, onIteration } = {}) => {
    // `start` continues from a model ({ model, age, dt, L0, ignited } as onStep gives them); mesh, heun, heat and newton (options of
    // solver.newton) choose the methods, for tests
    let model = start ? { ...start.model, physics } : zamsStar(Mstar, physics, cells), age = start ? start.age * year : 0, dt = start ? start.dt * year : 1e5 * year;
    let d = describe(model), steps = 0, failures = 0, ignited = start?.ignited ?? false;
    const L0 = start?.L0 ?? d.summary.L, saved = [], stops = [...profiles].sort((a, b) => a - b).map(t => t * year);
    const state = (d, model) => ({ Lstart: L0, ignited, envelope: (model.M - envelopeBase(model)) / Msun, wind: wind(d.summary, reimers, blocker) });
    const history = [record(age, 0, 0, d, state(d, model))];
    if (stops[0] === 0) saved.push({ age: 0, ...d }), stops.shift();
    let reason = 'maxSteps', trend = null;
    while (steps < maxSteps) {
        const s = d.summary;
        if (age >= maxAge * year * (1 - 1e-9)) { reason = 'maxAge'; break; }
        if (s.Xc < 1e-4 && until === 'hydrogen') { reason = 'hydrogen'; break; }
        if (until === 'helium' && s.Lhelium > 100 && s.etac > 3) { reason = 'helium flash'; break; }
        if (until === 'helium' && s.Yc < 1e-4 && s.Xc < 1e-4) { reason = 'helium'; break; }
        if (until === 'agb' && s.Yc < 1e-4 && s.Xc < 1e-4 && s.etac > 3 && history.at(-1).envelope < 0.1 * (s.M - history.at(-1).envelope)) { reason = 'AGB tip'; break; }
        if (until === 'agb' && s.Tc > 6e8) { reason = 'carbon'; break; }
        const target = Math.min(maxAge * year, stops[0] ?? Infinity);
        const step = Math.min(dt, target - age), begin = copy(model);
        // the wind takes its mass off the envelope first, at most half of it a step
        const envelopeFrom = envelopeBase(model), blown = Math.min(wind(s, reimers, blocker) * Msun * step / year, 0.5 * (model.M - envelopeFrom));
        if (blown > 0) model = shed(model, blown, envelopeFrom);
        // burn at the rates of the model at the start, then mix the convective zones
        const rates = d.cell.map(rateCoefficients);
        [model.X, model.C, model.O] = mix(burn(d.cell, rates, step), model.dm, d.face, physics.settings.overshoot);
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
        let result;
        try {
            result = solve(model, { previous, dt: step, maxIterations: 30, tolerance: 1e-8, ...newton, onIteration });
            // then burn again from the start at the mean of the rates at both ends of the step, and solve once more: second order
            // in dt, so that a burning shell that moves out through the mesh within the step burns what it passes
            if (heun) {
                const end = describe(model), averaged = end.cell.map((c, k) => {
                    const b = d.cell[k], at = physics.burning(c.rho, c.T, b.X, b.C, b.O, c);
                    return rateCoefficients({ ...b, ...at }).map((v, i) => (v + rates[k][i]) / 2);
                });
                [model.X, model.C, model.O] = mix(burn(d.cell, averaged, step), model.dm, d.face, physics.settings.overshoot);
                refresh();
                const again = solve(model, { previous, dt: step, maxIterations: 30, tolerance: 1e-8, ...newton, onIteration });
                result = { iterations: result.iterations, total: result.iterations + again.iterations };
            }
        } catch (error) {
            onFail?.(error, step / year, d, model);
            model = begin, dt = step / 2, failures++, trend = null;
            if (dt < 1e-6 * year) { reason = 'failed'; break; }
            continue;
        }
        age += step, steps++;
        trend = { cells: model.dm.length, dt: step, ...Object.fromEntries(['lnRho', 'lnT', 'lnR', 'L'].map(key => [key, Float64Array.from(model[key], (v, i) => v - begin[key][i])])) };
        const next = describe(model), a = s, b = next.summary, ln = (p, q) => Math.abs(Math.log(q / p));
        // the next dt: each change against its allowance, at most 1.25 times the step just taken
        // the cores grow by at most coreStep of the mass, and the helium core by at most shellStep of the hydrogen-burning shell
        // (where 5–95% of it burns), so that the shell never jumps across itself in a step; the wind thins the envelope by at most 5%
        const shell = Math.max(shellStep * (a.shell[1] - a.shell[0]), 1e-6), grown = key => Math.abs(b[key] * b.M - a[key] * a.M) / a.M;
        const change = Math.max(Math.abs(b.Xc - a.Xc) / 0.01, Math.abs(b.Yc - a.Yc) / 0.01, grown('heliumCore') / Math.min(coreStep, a.Xc < 1e-4 ? shell : coreStep),
            grown('carbonCore') / coreStep, blown > 0 ? ln(begin.M - envelopeFrom, model.M - envelopeBase(model)) / 0.05 : 0,
            ln(a.L, b.L) / 0.02, ln(a.R, b.R) / 0.02, ln(a.Teff, b.Teff) / 0.01, ln(a.Tc, b.Tc) / 0.01, ln(a.rhoc, b.rhoc) / 0.03,
            ln(a.Tmax, b.Tmax) / 0.01, ln(a.Lhelium + 1e-3 * a.L, b.Lhelium + 1e-3 * b.L) / 0.1);
        dt = step * Math.min(1.25, Math.max(0.3, 0.9 / Math.max(change, 1e-9)), result.iterations > maxIterations ? 0.8 : 1.25);
        d = next, ignited ||= b.Xc < 1e-4 && b.Lhelium > 0.01 * b.L;
        history.push(record(age, step, result.iterations, d, state(d, model)));
        if (stops.length && age >= stops[0] * (1 - 1e-9)) saved.push({ age: age / year, ...d }), stops.shift();
        onStep?.(history.at(-1), steps, model, { model, age: age / year, dt: dt / year, L0, ignited });
        // the mesh of the helium core stays as it is through a helium flash, until the burning reaches the center, and while helium
        // burns faster than the star shines or its burning runs away or dies down: with steps of hours, the small error of splitting
        // a cell would read as a burst of heat
        const flashing = history.at(-1).phase === 'helium flash' || b.Lhelium > b.L || b.Lhelium > 0.01 * b.L && ln(a.Lhelium, b.Lhelium) > 0.02;
        if (steps % remeshEvery === 0) {
            const adjusted = mesh === 'global' ? { ...remesh(model, cells), changed: 1 } : refine(model, cells, { merge: mesh !== 'split', from: flashing ? b.heliumCore * model.M : 0 });
            if (adjusted.changed) model = adjusted, d = describe(model), trend = null;
        }
    }
    saved.push({ age: age / year, last: true, ...d });
    return { M: Mstar, history, profiles: saved, reason, steps, failures, settings: physics.settings };
};
