import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { gunzipSync } from 'node:zlib';
import { G, Lsun, Msun, Rsun, a, amu, c, k, sigma, year } from './constants.js';
import { electronGas, electrons, exchange } from './electrons.js';
import { differences, idealGas, sahaGas } from './eos.js';
import { evolve, mix, overshooting, zamsStar } from './evolution.js';
import { bothEnds, faceMasses, gatherer, regrid } from './mesh.js';
import { frequency, radialModes } from './oscillations.js';
import { opacityTables, tableOpacity } from './opacity.js';
import { createPhysics, hot } from './physics.js';
import { laneEmden } from './polytrope.js';
import { henyey } from './polytropes.js';
import { keeper } from './runs.js';
import { describe, solve, toutZAMS, work } from './star.js';
import { coolingStart, hurleyMS, leaving } from './tracks-report.js';

// Checks of the model, `npm run checks [-- eos star ...]`: the solvers, the microphysics, static stars, the floating mesh, the
// energy and the repeatability of an evolution, a star that nine other codes made too, the Sun with its oscillations, how the
// reports read a track, and the hard moments of a life (data/benches), each from a model saved shortly before. The groups run
// side by side on worker threads. A check passes within its bound, which is what the code reached when the check was written,
// with some room: a failure means that something has changed, for better or worse. The program ends with 1 if any failed

const groups = {
    // The two solvers on polytropes, whose structure is known
    solvers: ({ below, near }) => {
        const n1 = laneEmden(1);
        below('Lane–Emden n = 1 against sin ξ / ξ, largest error', Math.max(...n1.xi.slice(1).map((x, i) => Math.abs(n1.theta[i + 1] - Math.sin(x) / x))), 1e-11);
        near('Lane–Emden n = 3: ξ₁ (Horedt 1986)', laneEmden(3).surface.xi, 6.89684862, 1e-8);
        const [coarse, fine] = [200, 400].map(cells => henyey(1.5, cells)), off = run => Math.abs(run.rhoc / run.rhocExact - 1);
        below('Henyey solver, n = 1.5 on 400 cells: error of ρc', off(fine), 7e-5);
        near('its order of convergence from 200 to 400 cells', Math.log2(off(coarse) / off(fine)), 1.92, 0.05);
    },

    // The equation of state: its derivatives, its limits, and whether its pressure and energy belong to one free energy
    eos: ({ below, near }) => {
        const gas = sahaGas(0.02), ideal = idealGas(0.02), states = [];
        for (let t = 3.5; t <= 7.61; t += 0.05) for (let R = -7; R <= 1.01; R += 0.25) states.push([10 ** (R + 3 * (t - 6)), 10 ** t, 0.7, 0, 0]); // the band of the stars
        for (let t = 6; t <= 8.51; t += 0.1) for (let r = 1; r <= 6.31; r += 0.25) states.push([10 ** r, 10 ** t, 0, 0, 0], [10 ** r, 10 ** t, 0, 0.4, 0.58]); // helium and carbon–oxygen cores
        const off = eos => states.map(state => {
            const s = eos.state(...state), d = differences(eos.thermo, ...state);
            return Math.max(...['chiRho', 'chiT', 'cV'].map(key => Math.abs(s[key] / d[key] - 1)));
        }).sort((a, b) => a - b);
        for (const [name, eos] of [['Saha gas', gas], ['ideal gas', ideal]]) {
            const e = off(eos);
            below(`${name}, ${states.length} states: χρ, χT and cV against central differences, median`, e[e.length >> 1], 5e-8);
            below('and the largest (across the nodes of the electron table)', e.at(-1), 2e-5);
        }
        // (∂u/∂ln ρ) at constant T must be (P / ρ)(1 − χT)
        const h = 1e-4, maxwell = states.map(([rho, T, X, C, O]) => {
            const s = gas.state(rho, T, X, C, O), du = (gas.thermo(rho * Math.exp(h), T, X, C, O).u - gas.thermo(rho * Math.exp(-h), T, X, C, O).u) / (2 * h);
            return Math.abs(du - s.P / rho * (1 - s.chiT)) / s.u;
        }).sort((a, b) => a - b);
        below('P and u of one free energy: how far the Maxwell relation is off, in units of u, median', maxwell[maxwell.length >> 1], 4e-5);
        below('and in 99% of the states', maxwell[Math.floor(0.99 * maxwell.length)], 0.03);
        // electrons at zero temperature, P = (πm⁴c⁵/3h³)[x(2x² − 3)√(x² + 1) + 3 asinh x], x = p_F/mc (Chandrasekhar)
        const mu = 9.7393e5, cold = [1e4, 1e6, 1e8].map(rho => { const x = Math.cbrt(rho / mu); return electronGas(rho / amu, 1e5).P / (6.0023e22 * (x * (2 * x * x - 3) * Math.sqrt(x * x + 1) + 3 * Math.asinh(x))) - 1; });
        below('cold electrons at ρ/μe = 10⁴, 10⁶, 10⁸ g/cm³ against Chandrasekhar’s formula', Math.max(...cold.map(Math.abs)), 1e-5);
        let table = 0;
        for (let i = 0; i < 400; i++) {
            const n = 10 ** (20 + 12 * ((i * 0.618034) % 1)), T = 10 ** (4 + 5 * ((i * 0.754878) % 1)), a = electrons(n, T), b = electronGas(n, T);
            table = Math.max(table, Math.abs(a.P / b.P - 1), Math.abs(a.U / b.U - 1));
        }
        below('the electron table against the integrals between its nodes, P and U', table, 1e-4);
        // the exchange energy against what it is a formula for, to first order in e² and with x, y the momenta in mc, ε their energies:
        // F = e²/λ⁴ / 2π³ ∫∫ x²y²/εε′ N(x)N(y) {1 + ln[(x − y)²(εε′ + 1 − xy) / (x + y)²(εε′ + 1 + xy)] / 2xy} dx dy, λ = ħ/mc
        // (Kovetz, Lamb & Van Horn 1972; Irwin, the FreeEOS code IV), summed over even steps with x at their middles and y at their
        // ends, so that x ≠ y; what the sum misses of the pole there, ln 2 of a step, is put back
        const lambda = 3.8615927e-11, pairs = (n, T, steps = 400) => {
            const theta = k * T / 8.1871058e-7, { eta } = electronGas(n, T), top = (Math.max(eta, 0) + 36) * theta, h = Math.sqrt(top * (top + 2)) / steps;
            const at = Array.from({ length: 2 * steps }, (_, i) => { const x = i * h / 2, e = Math.sqrt(1 + x * x); return [x, e, x / e / (1 + Math.exp(x * x / (e + 1) / theta - eta))]; });
            let sum = 0;
            for (let i = 1; i < 2 * steps; i += 2) {
                const [x, e, u] = at[i];
                for (let j = 2; j < 2 * steps; j += 2) { const [y, f, v] = at[j], p = e * f + 1; sum += u * v * (x * y + 0.5 * Math.log(((x - y) / (x + y)) ** 2 * (p - x * y) / (p + x * y))); }
                sum -= Math.LN2 * u * u;
            }
            return 4.80320471e-10 ** 2 / lambda ** 4 * sum * h * h / (2 * Math.PI ** 3);
        };
        const mismatch = [[2, 7.2], [2, 6.5], [3, 6.8], [4, 7.5], [5, 8], [5.7, 7.9], [6.2, 7], [8, 8]].map(([r, t]) => { // log ρ/μe and log T, from the Sun and the skin of white dwarfs to flashes and cores
            const n = 10 ** r / amu, T = 10 ** t, e = 0.01, F = pairs(n, T), fromN = (pairs(n * Math.exp(e), T) - pairs(n * Math.exp(-e), T)) / (2 * e), fromT = (pairs(n, T * Math.exp(e)) - pairs(n, T * Math.exp(-e))) / (2 * e), part = exchange(n, T), gas = electronGas(n, T);
            return Math.max(Math.abs(part.P - (fromN - F)) / gas.P, Math.abs(part.U - (F - fromT)) / gas.U);
        });
        below('the exchange energy against its integral over all pairs of electrons, P and U off by, of those of the electrons', Math.max(...mismatch), 1e-3);
        const physics = createPhysics({ X: 0.7, Z: 0.02 }), there = states.filter((s, i) => i % 7 === 0).map(([rho, T, X, C, O]) => Math.abs(physics.density(gas.pressure(rho, T, X, C, O), T, X, C, O) / rho - 1));
        below('ρ found back from P and T', Math.max(...there), 1e-9);
        const thin = gas.state(1e-6, 3e6, 0.7);
        near('a hot thin gas: P over ρkT/μm + aT⁴/3', thin.P / (1e-6 * k * 3e6 / (thin.mu * amu) + 7.5657e-15 * 3e6 ** 4 / 3), 1, 1e-4);
    },

    // The opacities, the burning and the atmosphere
    physics: ({ near, below }) => {
        const physics = createPhysics({ X: 0.7, Z: 0.02 }), { cycle } = physics, kappa = (logT, logR) => Math.log10(physics.opacity(10 ** (logR + 3 * (logT - 6)), 10 ** logT, 0.7));
        for (const [logT, logR, published, set] of [[5.3, -3, 1.540, 'OPAL'], [6, -3, 0.585, 'OPAL'], [7, -1, 0.493, 'OPAL'], [3.5, -3, -3.956, 'Ferguson et al.'], [3.6, -4, -3.872, 'Ferguson et al.']])
            near(`log κ at log T = ${logT}, log R = ${logR}, X = 0.7, Z = 0.02 (${set})`, kappa(logT, logR), published, 1e-6);
        near('κ of a hot thin gas against electron scattering, 0.2(1 + X), at log T = 7.5', 10 ** kappa(7.5, -8), 0.34 / (1 + (10 ** 7.5 / 4.5e8) ** 0.86), 0.03);
        const [thin, rich, between] = [0.01, 0.03, 0.02].map(Z => tableOpacity(opacityTables(Z))), base = [0.155, 2.19e6, 0.7]; // the base of the convective zone of the Sun
        near('κ is linear in Z: that of Z = 0.02 against the mean of 0.01 and 0.03, at 2.2 MK', between(...base), (thin(...base) + rich(...base)) / 2, 0.015);
        near('κ of Z = 0.015 against the mean of the tables of 0.01 and 0.02', tableOpacity(opacityTables(0.015))(...base), (thin(...base) + between(...base)) / 2, 1e-3);
        const slope = (key, rho, T, X, C = 0) => { const e = f => physics.burning(rho, T * Math.exp(f), X, C, 0, cycle.start, physics.state(rho, T * Math.exp(f), X, C, 0))[key]; return Math.log(e(0.01) / e(-0.01)) / 0.02; };
        near('ε_pp ∝ T^ν at 15 MK (Kippenhahn et al.: ν ≈ 4)', slope('pp', 100, 1.5e7, 0.7), 4, 0.1);
        near('ε_CNO at 20 MK (ν ≈ 18)', slope('cno', 100, 2e7, 0.7), 18, 0.05);
        near('ε_3α at 100 MK (ν ≈ 40)', slope('alpha', 1e4, 1e8, 0), 40, 0.05);
        const crossing = (physics, CN) => {
            let lo = 1e7, hi = 3e7;
            while (hi - lo > 1e3) { const T = (lo + hi) / 2, b = physics.burning(100, T, 0.7, 0, 0, CN, physics.state(100, T, 0.7)); if (b.cno > b.pp) hi = T; else lo = T; }
            return lo / 1e6;
        };
        near('the CNO cycle overtakes the pp chain at 100 g/cm³, MK, by the rate of ¹⁴N(p,γ) before 2004 and with all the oxygen in the cycle (textbooks: 17–18)', crossing(createPhysics({ X: 0.7, Z: 0.02, nitrogen: 3.2 }), cycle.all), 17.5, 0.05);
        near('and by the rate of today with carbon and nitrogen alone, as on the zero-age main sequence', crossing(physics, cycle.start), 20.0, 0.01);
        // N_A⟨σv⟩ of ¹²C(α,γ)¹⁶O back from ε in a gas too thin to screen it
        const carbon = [[0.1, 1.20e-20], [0.15, 4.08e-17], [0.2, 6.64e-15], [0.3, 3.73e-12]].map(([T9, rate]) => physics.burning(1e-4, T9 * 1e9, 0, 0.5, 0, 0, physics.state(1e-4, T9 * 1e9, 0, 0.5, 0)).carbon / (1e-4 * 0.5 * 0.48 / (48 * amu) * 7.162 * 1.602176634e-6) / rate);
        below('the rate of ¹²C(α,γ)¹⁶O at 100, 150, 200 and 300 MK against the table of deBoer et al. (2017), off by', Math.max(...carbon.map(x => Math.abs(x - 1))), 0.02);
        // the grey atmosphere again, explicitly (Heun's rule) in 4000 steps of ln τ from 10⁻⁶; on the hot nucleus of a planetary nebula
        // the light could hold more than the whole weight, and holds 95% of it, coming to that from 90% on and from 80 000 to 100 000 K
        for (const [name, M, R, L, bound] of [['the Sun', 1, 1, 1, 4e-3], ['a red giant of 100 R☉', 1, 100, 1200, 4e-3], ['a star of 2 Msun', 2, 1.6, 17, 4e-3], ['a nucleus of 0.84 Msun at 164 000 K', 0.84, 0.16, 16600, 6e-3], ['one of 90 000 K', 0.84, 0.582, 20000, 1e-3]]) {
            const g = G * M * Msun / (R * Rsun) ** 2, Teff = (L * Lsun / (4 * Math.PI * sigma * (R * Rsun) ** 2)) ** 0.25, light = sigma * Teff ** 4 / c, n = 4000, h = Math.log(2 / 3 / 1e-6) / n;
            const push = (tau, P) => { const T = Teff * (0.75 * (tau + 2 / 3)) ** 0.25, rho = physics.density(P + a * T ** 4 / 3, T, 0.7), weight = g / physics.opacity(rho, T, 0.7), could = light / weight, may = could < 0.9 ? could : 0.95 - Math.max(0, 1 - could) ** 2 / 0.2; return tau * weight * (1 - could - hot(Teff) * (may - could)); };
            let P = 1e-6 * g;
            for (let i = 0; i < 50; i++) P = Math.sqrt(P * push(1e-6, P)); // the pressure at its top
            for (let i = 0; i < n; i++) { const now = push(1e-6 * Math.exp(i * h), P); P += h / 2 * (now + push(1e-6 * Math.exp((i + 1) * h), P + h * now)); }
            below(`the pressure of the gas at the photosphere of ${name} against an atmosphere in steps 80 times finer, off by`, Math.abs((physics.photosphere(M * Msun, R * Rsun, L * Lsun, 0.7).P - a * Teff ** 4 / 3) / P - 1), bound);
        }
        const held = (could, hot) => 4 * 0.98 * physics.gradient(could / (4 * 0.98), 1, { P: 1, T: 1e5, rho: 1e-9, kappa: 1, cP: 1e9, delta: 1, beta: 0.02, g: 1e5, hot });
        near('the share of its weight that the light holds of a layer under the photosphere of a hot star, where it could hold 0.95', held(0.95, 1), 0.9375, 1e-12);
        near('of one where it could hold 1.3, on a star of 90 000 K, halfway to a hot one', held(1.3, hot(9e4)), 1.125, 1e-12);
    },

    // Static stars: L and R as when this was written (beside those of Tout et al. 1996), convergence with the mesh, the virial theorem
    star: ({ below, near }) => {
        const physics = createPhysics({ X: 0.7, Z: 0.02 });
        for (const [M, L, R] of [[1, 0.7393, 0.9042], [5, 550.4, 2.540]]) {
            const [coarse, model] = [300, 600].map(cells => zamsStar(M, physics, cells)), { summary, cell } = describe(model), fit = toutZAMS(M), N = model.dm.length;
            near(`${M} Msun: L, L☉, as when this was written (Tout et al.: ${fit.L.toPrecision(3)})`, summary.L, L, 2e-3);
            near(`R, R☉ (Tout et al.: ${fit.R.toPrecision(3)})`, summary.R, R, 2e-3);
            below('L on 300 cells against 600', Math.abs(describe(coarse).summary.L / summary.L - 1), 2e-3);
            // 3 ∫ P/ρ dm = −Ω + 4πR³P at the surface
            const { m } = faceMasses(model.dm, model.M), heat = cell.reduce((sum, x, j) => sum + 3 * x.P / x.rho * model.dm[j], 0);
            const omega = cell.reduce((sum, _, j) => sum + G * m[j + 1] * (j < N - 1 ? (model.dm[j] + model.dm[j + 1]) / 2 : model.dm[j] / 2) / Math.exp(model.lnR[j + 1]), 0);
            near('the virial theorem, 3∫P/ρ dm over ∫Gm/r dm', heat / omega, 1, 1e-4);
        }
    },

    // The mesh that floats: what the matter brings along into new cells, and a star solved on a mesh told to be uneven
    mesh: ({ below }) => {
        let seed = 7;
        const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, cells = n => { const cuts = [0, ...Array.from({ length: n - 1 }, random).sort((a, b) => a - b), 1]; return Float64Array.from({ length: n }, (_, i) => cuts[i + 1] - cuts[i]); };
        for (const smooth of [true, false]) {
            const old = cells(60), now = cells(40), ends = bothEnds(now, 0), V = Array.from({ length: 60 }, random), gather = gatherer(old, 0, 0, smooth);
            const sum = now.reduce((a, mass, k) => a + gather(k, ends, mass, j => V[j]), 0), all = V.reduce((a, v, j) => a + v * old[j], 0);
            below(`matter moved from 60 cells into 40 others, ${smooth ? 'its heat, smooth' : 'its composition, even'} within the old cells: lost on the way`, Math.abs(sum / all - 1), 1e-14);
        }
        const physics = createPhysics({ X: 0.7, Z: 0.02 });
        for (const [M, bound] of [[1, 1e-3], [5, 1e-4]]) {
            const star = zamsStar(M, physics, 600), { summary: before, cell } = describe(star), from = cell.findIndex(c => c.q > 0.5), { model, shares } = regrid(star, 600, from, null);
            solve(model, { float: { from, shares: shares.map(s => s * 0.5 * 4 ** random()) } }); // each cell half to twice as wide in ln P
            const { summary: after } = describe(model);
            below(`${M} Msun, the outer half of its mass on a floating mesh with cells up to 4 times wider than others: L and R off`, Math.max(Math.abs(after.L / before.L - 1), Math.abs(after.R / before.R - 1)), bound);
        }
    },

    // The heat of the shells. Squeezed in one step without any (along its adiabat, in the gas at the base of a giant's envelope):
    // nothing but Δu + ∫P dV may come out of a shell, however much it is squeezed. And its order in the step: a white dwarf cooled
    // over the same time in 4, 8 and 16 steps, short and long ones in turn (a half and one and a half of their mean), the error of
    // the second order falling fourfold as they are halved
    heat: ({ below, near }) => {
        const gas = sahaGas(0.02), rho0 = 1e-8, T0 = 2e5, before = gas.state(rho0, T0, 0.7);
        for (const [squeeze, bound] of [[1.01, 1e-8], [10, 1e-4], [300, 1e-3]]) {
            // T along the adiabat, d ln T = (Γ₁ − χρ)/χT d ln ρ, by the midpoint rule
            const slope = (r, t) => { const s = gas.state(Math.exp(r), Math.exp(t), 0.7); return (s.gamma1 - s.chiRho) / s.chiT; }, n = 400, h = Math.log(squeeze) / n;
            let r = Math.log(rho0), t = Math.log(T0);
            for (let i = 0; i < n; i++) { const half = t + h / 2 * slope(r, t); t += h * slope(r + h / 2, half), r += h; }
            const after = gas.state(Math.exp(r), Math.exp(t), 0.7), done = work(after.P, Math.exp(r), before.P, rho0), gained = after.u - before.u;
            below(`gas of 2·10⁵ K and 10⁻⁸ g/cm³ squeezed ${squeeze} times in a step without heat: the heat that seems to come out, of the work`, Math.abs((gained + done) / done), bound);
        }
        const cool = bench('white-dwarf');
        if (!cool) return;
        const physics = createPhysics(cool.physics), [few, more, most] = [4, 8, 16].map(n => {
            let { state } = cool, L;
            for (let i = 0; i < n; i++) ({ state } = evolve(cool.M, physics, { ...cool.options, start: { ...state, clock: [state.clock[0], (i % 2 ? 1.5 : 0.5) * 2.4e5 / n * year, state.clock[2]] }, maxSteps: 1, remeshEvery: Infinity, onStep: h => L = h.L }));
            return L;
        });
        near('a white dwarf after 240 000 years in 4, 8 and 16 steps: the first change of its light over the second', (few - more) / (more - most), 4, 0.15);
    },

    // Mixing by convection: how far cores mix beyond their edge, by the mass of the star and what it burns; matter mixed in random
    // zones, none of it lost or made; and the thin skin above a zone that comes near the surface
    mixing: ({ below, near, yes }) => {
        for (const [M, Xc, H] of [[1.2, 0.5, 0], [1.6, 0.5, 0.1], [2, 0.5, 0.2], [10, 0.5, 0.2], [1, 0, 0.2]])
            near(`the core of a star of ${M} Msun that burns ${Xc ? 'hydrogen' : 'helium'} mixes on, in pressure scale heights (and 1)`, 1 + overshooting(0.2, M, { Xc }), 1 + H, 1e-12);
        let seed = 5, worst = 0;
        const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, list = (n, f) => Float64Array.from({ length: n }, f);
        for (let t = 0; t < 2000; t++) {
            const n = 5 + Math.floor(30 * random()), edge = Math.floor(n * random()), dm = list(n, () => 10 ** (-3 * random())), M = dm.reduce((a, b) => a + b, 0), X = list(n, (_, k) => k < edge ? 0 : random());
            let q = 0;
            const face = Array.from({ length: n - 1 }, (_, k) => ({ q: q += dm[k] / M, r: (k + 1) / n, hp: 0.3 * random(), gradRad: random(), gradAd: 0.4 })), total = V => V.reduce((sum, x, k) => sum + x * dm[k], 0);
            worst = Math.max(worst, Math.abs(total(mix([X], dm, face, list(n, () => 10 ** (5 + 4 * random())), t % 2 ? 0.5 : 0)[0]) / (total(X) || 1) - (total(X) ? 1 : 0)));
        }
        below('hydrogen lost or made in 2000 stars of random cells and convective zones, half of them overshooting', worst, 1e-14);
        const dm = [0.95, 0.04905, 6.5e-4, 3e-4], face = [0, 1, 0].map((convective, k) => ({ q: [0.95, 0.99905, 0.9997][k], r: k, hp: 0, gradRad: convective, gradAd: 0.4 })), surface = (X, T) => mix([Float64Array.from(X)], dm, face, [1e8, 1e7, T, 1e4])[0][3];
        yes('a convective envelope with X = 0.68 takes in the thin skin of 0.70 above it', surface([0, 0.68, 0.68, 0.7], 1e5) < 0.681);
        yes('the zone of a helium flash that comes near the hydrogen of a white dwarf, or into it, does not', surface([0, 0, 1e-3, 0.7], 1e5) === 0.7 && surface([0, 0, 0.69, 0.7], 4e7) === 0.7);
        // a flash in cells 1 and 2, its top under the hydrogen, and a zone that joins cells 3 and 4 of it
        const above = still => mix([Float64Array.of(0, 0, 0, 0.2, 0.6, 0.7)], [0.9, 0.05, 0.0498, 1e-4, 1e-4, 1e-4], [0, 1, 0, 1, 0].map((convective, k) => ({ q: [0.9, 0.95, 0.9998, 0.9999, 0.99999][k], r: k, hp: 0, gradRad: convective, gradAd: 0.4 })), [1e7, 2e8, 1e8, 2e7, 1e7, 1e5], 0, false, still)[0];
        yes('told to keep the hydrogen still, as over a flash right under it, mixing leaves it alone, and else it mixes it', above(true)[3] === 0.2 && above(true)[4] === 0.6 && Math.abs(above(false)[3] - 0.4) < 1e-12);
    },

    // An evolution: its energy adds up, and a run stopped and carried on repeats the run that went through
    evolution: ({ below, yes }) => {
        const physics = createPhysics({ X: 0.7, Z: 0.02, overshoot: 0.2 }), options = { cells: 400, until: 'dwarf', reimers: 0.1, blocker: 0.1 };
        // the last one in steps far shorter than its surface could fall, in which heat that a layer owes and the code forgets would
        // show as a tenth of the light. Its mesh is that of its bench, as one that is made anew shows in such steps, too
        const shorter = ({ clock: [age, dt], ...state }, f) => ({ ...state, clock: [age, f * dt, 0] }), bright = bench('bright')?.state;
        for (const [name, M, start, steps, bound, cells] of [['1 Msun on the main sequence', 1, null, 40, 3e-6], ['1 Msun as a red giant', 1, bench('red-giant')?.state, 15, 2e-4], ['1 Msun leaving the asymptotic giant branch, on a floating mesh', 1, bench('agb-tip')?.state, 15, 2e-4],
            ['2 Msun as it brightens after a thermal pulse, in steps of days', 2, bright && shorter(bright, 2e-3), 10, 1e-2, 600]]) if (start !== undefined) {
            const { off, light } = budget(physics, M, { ...options, cells: cells ?? options.cells, reimers: 0, blocker: 0, start }, steps);
            below(`${name}: the energy of the star and what its layers owe against what it burns less what it shines, of its light`, off / light, bound);
        }
        for (const [name, M, start, stop, end] of [['5 Msun', 5, null, 17, 40], ['1 Msun on a floating mesh', 1, bench('crossing')?.state, 5, 12]]) if (start !== undefined) {
            const whole = evolve(M, physics, { ...options, start, maxSteps: end }), first = evolve(M, physics, { ...options, start, maxSteps: stop });
            const { state, history } = JSON.parse(JSON.stringify({ state: first.state, history: first.history })), rest = evolve(M, physics, { ...options, maxSteps: end, start: { ...state, history } });
            yes(`${name} stopped after ${stop} steps and carried on to ${end} repeats the run through, digit for digit`, JSON.stringify([whole.history, whole.state]) === JSON.stringify([rest.history, rest.state]));
        }
    },

    // A star that nine codes made with one set of physics (Silva Aguirre et al. 2020, tables C.1 and C.2): 1 Msun of X = 0.70, Z = 0.02 with
    // the rates of NACRE, no overshooting, and α such that with Z = 0.01715 it would have the radius of the Sun at its age. Against
    // the mean of the nine, which themselves differ by 5% in the ages, 5% in L and 0.6% in Teff
    codes: ({ near }) => {
        const { history } = evolve(1, createPhysics({ X: 0.7, Z: 0.02, alpha: 1.983, nitrogen: 3.2 }), { cells: 400, until: 'helium', maxSteps: 130 }), Rs = 6.95508e10 / Rsun, Ls = 3.846e33 / Lsun; // their units
        const when = (value, reached) => { const i = history.findIndex(h => value(h) >= reached), [p, q] = [history[i - 1], history[i]], w = (reached - value(p)) / (value(q) - value(p)); return key => p[key] + w * (q[key] - p[key]); };
        for (const [name, star, age, L, Teff] of [['at 1 R☉', when(h => h.R / Rs, 1), 5.303, 1.114, 5938], ['as its center runs out of hydrogen (X = 10⁻⁵)', when(h => -Math.log(Math.max(h.Xc, 1e-30)), Math.log(1e5)), 9.097, 1.692, 5939]]) {
            near(`${name}: its age, Gyr`, star('age') / 1e9, age, 0.02);
            near('L, L☉', star('L') / Ls, L, 0.03);
            near('Teff, K', star('Teff'), Teff, 0.006);
        }
    },

    // The files of a run: a star killed between two states, in the middle of writing a record, goes on as if nothing had happened
    files: ({ yes }) => {
        const dir = mkdtempSync(join(tmpdir(), 'stellar-checks-')), physics = createPhysics({ X: 0.7, Z: 0.02 }), read = name => readFileSync(join(dir, name), 'utf8');
        const live = (name, maxSteps) => { const { start, onKeep, onProfile, finish } = keeper(dir, name, 5); return { finish, run: evolve(5, physics, { cells: 200, keepEvery: 8, maxSteps, start, onKeep, onProfile }) }; };
        try {
            const through = live('-through', 30), brief = through.finish(through.run);
            live('-killed', 19); // its last state is of step 16, and it never comes to its end
            appendFileSync(join(dir, 'history-killed.jsonl'), `${JSON.stringify(through.run.history[17])}\n{"age":7312`);
            const again = live('-killed', 30);
            again.finish(again.run);
            yes('a star killed after 19 steps goes on from its state of step 16 and leaves the same history, last model and state', ['history*.jsonl', 'end*.json'].every(name =>
                read(name.replace('*', '-through')) === read(name.replace('*', '-killed'))) && JSON.stringify(through.run.state) === JSON.stringify(again.run.state));
            yes('the track in brief tells how it ended', brief.reason === 'maxSteps' && brief.steps === 30 && brief.last.age === through.run.history[30].age);
        } finally { rmSync(dir, { recursive: true, force: true }); }
    },

    // The Sun, by its calibration of 600 cells: today's Sun and its radial oscillations, as the BiSON telescopes heard them
    sun: ({ near, below }) => {
        const ZX = 0.0245, X = (1 - 0.26519) / (1 + ZX), physics = createPhysics({ X, Z: ZX * X, alpha: 1.6569, overshoot: 0.2 });
        const { profiles: [today] } = evolve(1, physics, { cells: 600, maxAge: 4.57e9, profiles: [4.57e9] }), s = today.summary;
        near('L at 4.57 Gyr, L☉', s.L, 1, 2e-3);
        near('R, R☉', s.R, 1, 2e-3);
        near('the center, MK (standard solar models: 15.7; without settling: 15.45)', s.Tc / 1e6, 15.41, 2e-3);
        near('hydrogen in the center (Bahcall et al. 2001, without settling: 0.365)', s.Xc, 0.3684, 0.01);
        near('the base of the convective zone, R☉ (helioseismology: 0.713; no settling of helium here)', s.zones.at(-1).r[0], 0.7307, 2e-3);
        near('nitrogen that oxygen has added in the center, of what there was (Christensen-Dalsgaard 2021: some 12%, in a center 1.7% hotter)', today.cell[0].CN / physics.cycle.start - 1, 0.092, 0.05);
        // radial modes n = 6–24 without n = 7, µHz, for the quiet Sun (Broomhall et al. 2009, table 3)
        const heard = {
            6: 972.613, 8: 1263.162, 9: 1407.481, 10: 1548.333, 11: 1686.597, 12: 1822.196, 13: 1957.421, 14: 2093.518, 15: 2228.749, 16: 2362.788,
            17: 2496.180, 18: 2629.668, 19: 2764.142, 20: 2899.022, 21: 3033.754, 22: 3168.618, 23: 3303.520, 24: 3438.992
        };
        const nu = radialModes(today, physics, 24).map(frequency), off = Object.entries(heard).map(([n, v]) => Math.abs(nu[n - 1] / v - 1));
        below('radial oscillations n = 6–24 against the Sun’s (Broomhall et al. 2009), the largest difference', Math.max(...off), 5.3e-3);
    },

    // How the reports read a track past the asymptotic giant branch, on histories made up for it
    reading: ({ yes, near }) => {
        const star = (age, Teff, R, phase, envelope) => ({ age, Teff, R, phase, envelope, M: 0.6, Xc: 0, Yc: 0, etac: 100, L: 1000 });
        const branch = [star(0, 3500, 200, 'asymptotic giant', 0.02), star(100, 3600, 180, 'post-AGB', 0.0059)], cooled = [star(5e6, 40000, 0.02, 'white dwarf', 1e-4), star(1e9, 9000, 0.013, 'white dwarf', 1e-4)];
        const crossing = [star(1100, 7200, 40, 'post-AGB', 1e-3), star(3000, 30000, 1.5, 'post-AGB', 8e-4), star(6100, 110000, 0.1, 'post-AGB', 3e-4)];
        const plain = leaving({ history: [...branch, ...crossing, ...cooled] });
        yes('a star that just crosses: no loop, though the white dwarf ends far cooler than its hottest', plain.reborn === null && !plain.early);
        near('its time from an envelope of 1% to 7080 K, years', plain.tr, 1000, 1e-9);
        near('and from there to its hottest', plain.cross, 5000, 1e-9);
        const loop = [star(6500, 5000, 90, 'post-AGB', 3e-4), star(30000, 115000, 0.08, 'post-AGB', 2e-4)], late = leaving({ history: [...branch, ...crossing, ...loop, ...cooled] });
        yes('a very late flash: a loop back to 5000 K, its crossing timed to the hottest point before it', late.reborn.Teff === 5000 && !late.early && late.cross === 5000);
        yes('its cooling counted from the hottest point after the loop', coolingStart([...crossing, ...loop, ...cooled]).start.age === 30000);
        const soon = leaving({ history: [...branch, star(1100, 9000, 20, 'post-AGB', 2e-3), star(1400, 4200, 108, 'post-AGB', 1.9e-3), star(70000, 113000, 0.07, 'post-AGB', 3e-4), ...cooled] });
        yes('a flash early in the crossing, before the star is hot: passed over', soon.early && soon.hottest.age === 70000);
        near('main-sequence lifetime of 5 Msun by Hurley et al. (2000), Myr', hurleyMS(5) / 1e6, 104, 5e-3);
    }
};

// The hard moments of a life, a group each: a state kept shortly before one (data/benches/<name>.json.gz) and the steps that
// followed it then. The star must get through as many steps, without failing much more often or Newton's iterations converging
// slower, and be at the end the star it was: L, R and Teff at the same time after the state, within `within` of the bench (more
// where the star changes by the day)
const folder = new URL('../data/benches/', import.meta.url).pathname;
const bench = name => { const file = `${folder}${name}.json.gz`; return existsSync(file) ? JSON.parse(gunzipSync(readFileSync(file)).toString()) : undefined; };
for (const file of existsSync(folder) ? readdirSync(folder).sort() : []) groups[file.replace('.json.gz', '')] = ({ below, yes }) => {
    const { M, what, physics, options, state, after, failures, iterations, within } = bench(file.replace('.json.gz', ''));
    const run = evolve(M, createPhysics(physics), { ...options, start: state, maxSteps: after.length }), then = run.history.slice(1).map(h => [h.dt, h.L, h.R, h.Teff]);
    const passed = list => list.reduce((sum, [dt]) => sum + dt, 0), common = Math.min(passed(then), passed(after));
    // ln L, ln R and ln Teff of a list of steps at a time after the state, linear between its steps
    const at = list => {
        let t = 0, last = list[0];
        for (const now of list) {
            if (t + now[0] >= common * (1 - 1e-12)) { const w = Math.min(1, (common - t) / now[0]); return [1, 2, 3].map(q => (1 - w) * Math.log(last[q]) + w * Math.log(now[q])); }
            t += now[0], last = now;
        }
        return [1, 2, 3].map(q => Math.log(last[q]));
    };
    const [a, b] = [at(then), at(after)];
    yes(`${what}: it takes its ${after.length} steps`, run.reason === 'maxSteps');
    below('steps that failed on the way', run.failures - (state.failures ?? 0), failures + 5);
    below('Newton iterations of the first solve of a step, on average', run.history.slice(1).reduce((sum, h) => sum + h.iterations, 0) / after.length, 1.25 * iterations);
    below(`L, R and Teff ${text(common)} years later against the star it was then, the largest difference`, Math.max(...a.map((v, q) => Math.abs(v - b[q]))), within);
};

// the energy of a star, heat and gravity, with the heat its layers owe, erg
const energy = (physics, { M, dm, lnRho, lnT, lnR, X, C, O, owed }) => {
    const { m } = faceMasses(dm, M), N = dm.length;
    let sum = 0;
    for (let j = 0; j < N; j++) sum += dm[j] * (physics.thermo(Math.exp(lnRho[j]), Math.exp(lnT[j]), X[j], C[j], O[j]).u + owed[j]) - G * m[j + 1] * (j < N - 1 ? (dm[j] + dm[j + 1]) / 2 : dm[j] / 2) / Math.exp(lnR[j + 1]);
    return sum;
};
// over `steps` steps, one at a time: how much the energy of the star went apart from what its layers paid into its light, with how
// much its light went apart from that and what it burnt, and its light. The energy before a step is that of the composition after
// it: cell by cell where they are the same matter, and as it was where the mesh floats, as next to nothing burns there
const budget = (physics, M, options, steps) => {
    let { state } = evolve(M, physics, { ...options, maxSteps: 0 }), off = 0, light = 0;
    for (let i = 0; i < steps; i++) {
        const before = state.model;
        let after, h;
        ({ state } = evolve(M, physics, { ...options, start: { ...state, history: undefined }, maxSteps: 1, onStep: (now, n, { M, ...model }) => { h = now, after = { M, ...Object.fromEntries(Object.keys(before).filter(key => key !== 'M').map(key => [key, model[key].slice()])) }; } }));
        const same = before.dm.findIndex((x, j) => x !== after.dm[j]), burnt = Object.fromEntries(['X', 'C', 'O'].map(key => [key, before[key].map((x, j) => same < 0 || j < same ? after[key][j] : x)]));
        const dt = h.dt * year, gained = energy(physics, after) - energy(physics, { ...before, ...burnt }), { m } = faceMasses(after.dm, after.M);
        let paid = 0, paying = 0; // the mean over the step, and at its end
        after.owed.forEach((owed, j) => {
            const rate = owed / Math.sqrt(Math.exp(3 * after.lnR[j + 1]) / (G * m[j + 1]));
            paying += after.dm[j] * rate, paid += after.dm[j] * (Number.isNaN(after.gave[j]) ? rate : after.gave[j]);
        });
        off += (Math.abs(gained / dt + paid) + Math.abs((h.L - h.nuclear * h.L - h.Lhelium + h.Lneutrino) * Lsun - paying)) * dt, light += h.L * Lsun * dt;
    }
    return { off, light };
};

const text = v => typeof v !== 'number' ? String(v) : v !== 0 && (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e6) ? v.toExponential(1) : String(+v.toPrecision(5));
if (isMainThread) {
    const wanted = process.argv.slice(2), unknown = wanted.filter(name => !groups[name]), names = wanted.length ? wanted : Object.keys(groups), began = performance.now();
    if (unknown.length) { console.error(`no checks named ${unknown.join(', ')}; there are ${Object.keys(groups).join(', ')}`); process.exit(1); }
    let failed = 0, passed = 0, next = 0;
    await Promise.all(Array.from({ length: Math.min(names.length, Math.max(1, availableParallelism() >> 1)) }, async () => {
        while (next < names.length) {
            const name = names[next++], { results, seconds, error } = await new Promise(resolve => {
                const worker = new Worker(new URL(import.meta.url), { workerData: name, resourceLimits: { maxYoungGenerationSizeMb: 16 } });
                worker.on('message', resolve), worker.on('error', error => resolve({ results: [], seconds: 0, error }));
            });
            console.log(`\n${name} (${seconds.toFixed(0)} s)`);
            for (const [ok, what, result] of results) console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${what}: ${result}`), ok ? passed++ : failed++;
            if (error) console.log(`  FAIL  ${error.stack ?? error}`), failed++;
        }
    }));
    console.log(`\n${passed} passed, ${failed} failed, ${((performance.now() - began) / 1000).toFixed(0)} s`);
    process.exitCode = failed ? 1 : 0;
} else {
    const results = [], began = performance.now();
    const tools = {
        below: (what, value, bound) => results.push([value <= bound, what, `${text(value)} (at most ${text(bound)})`]),
        near: (what, value, reference, within) => results.push([Math.abs(value / reference - 1) <= within, what, `${text(value)} (${text(reference)} ± ${text(100 * within)}%)`]),
        yes: (what, truth) => results.push([!!truth, what, truth ? 'yes' : 'no'])
    };
    try { groups[workerData](tools); } catch (error) { results.push([false, 'it ran to its end', error.stack]); }
    parentPort.postMessage({ results, seconds: (performance.now() - began) / 1000 });
}
