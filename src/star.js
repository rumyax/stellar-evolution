import { G, Lsun, Msun, Rsun, a, c } from './constants.js';
import { cellMasses, faceMasses, remesh } from './mesh.js';
import { atMassFraction, laneEmden } from './polytrope.js';
import { newton } from './solver.js';

// A static star, in hydrostatic and thermal equilibrium, by the Henyey method. Unknowns of block k: ln ρ (or ln P, see solve)
// and ln T of cell k, ln r and L of its outer face k + 1. The equations of block k:
//   mass       r³(k+1) − r³(k) = 3 dm(k) / 4πρ(k)
//   energy     L(k+1) − L(k) = dm(k) ε(k)
//   pressure   P(k) − P(k+1) = G m(k+1) dm̄ / 4πr⁴(k+1), dm̄ the mass between the two cell centers
//   transport  ln T(k) − ln T(k+1) = ∇ (ln P(k) − ln P(k+1)), where ∇ = ∇rad = 3κLP / 16πacGmT⁴, the gradient radiative
//              diffusion alone would need, unless ∇rad > ∇ad: then the gas convects (Schwarzschild) and ∇ comes from the
//              mixing length theory, or is ∇ad (see physics.gradient)
// The last two of the last block span the outer half of the last cell up to the photosphere instead. A model carries its
// physics (physics.js); the state of a face mixes those of its two cells by mass.

// zero-age main sequence of Tout et al. (1996) for Z = 0.02, fitted to the models of Pols et al. (1998): R and L in solar units
export const toutZAMS = M => ({
    R: (1.71535900 * M ** 2.5 + 6.59778800 * M ** 6.5 + 10.08855000 * M ** 11 + 1.01249500 * M ** 19 + 0.07490166 * M ** 19.5)
        / (0.01077422 + 3.08223400 * M ** 2 + 17.84778000 * M ** 8.5 + M ** 18.5 + 0.00022582 * M ** 19.5),
    L: (0.39704170 * M ** 5.5 + 8.52762600 * M ** 11)
        / (0.00025546 + M ** 3 + 5.43288900 * M ** 5 + 5.56357900 * M ** 7 + 0.78866060 * M ** 8 + 0.00586685 * M ** 9.5)
});

const nv = 4;

// the state of a cell: what the equations need of the equation of state, κ, and ε, the burning less the neutrinos; the rest of the
// state of the gas (state) and the burning by its parts (burn) for describe
const cellState = (physics, rho, T, X, C, O) => {
    const state = physics.state(rho, T, X, C, O), burn = physics.burning(rho, T, X, C, O, state), { P, u, beta, gradAd, cP, delta, chiRho } = state;
    return { rho, T, P, u, beta, gradAd, cP, delta, chiRho, kappa: physics.opacity(rho, T, X, C, O, state), eps: burn.pp + burn.cno + burn.alpha + burn.carbon - burn.neutrino, state, burn };
};

// the state on face k + 1 between cells k and k + 1, linear by the mass of the cells
const faceState = (cells, dm, k) => {
    const p = cells[k], q = cells[k + 1], w = dm[k + 1] / (dm[k] + dm[k + 1]), v = 1 - w;
    return {
        P: w * p.P + v * q.P, T: w * p.T + v * q.T, rho: w * p.rho + v * q.rho, kappa: w * p.kappa + v * q.kappa,
        gradAd: w * p.gradAd + v * q.gradAd, cP: w * p.cP + v * q.cP, delta: w * p.delta + v * q.delta, beta: w * p.beta + v * q.beta
    };
};

// The work ∫P dV a gram does as it goes from the state P₀, ρ₀ to P, ρ along a power law of P and V = 1/ρ: ln(V/V₀) times the
// logarithmic mean of PV and P₀V₀. For small changes it is the mean pressure times ΔV; but a shell of a thin envelope that settles
// onto the burning shells may be squeezed a hundredfold in one step, and the mean of the two pressures would then make tens of times
// the work, heat out of nothing (it once gave more than half of the light of stars leaving the AGB, and swelled their envelopes)
export const work = (P, rho, P0, rho0) => {
    const a = P / rho, b = P0 / rho0, x = Math.log(a / b);
    return Math.log(rho0 / rho) * (Math.abs(x) < 0.01 ? Math.sqrt(a * b) * (1 + x * x / 24 * (1 + x * x / 80)) : (a - b) / x);
};

// Newton iterations on the model (changed in place) until it satisfies its equations. In a time step from a previous model dt
// earlier (ρ, P and u of its cells, the same mass shells, at their new composition) the shells also release the heat they lose,
// by the first law: ε_grav = −(Δu + ∫P d(1/ρ)) / dt. Taking u from the equation of state at both ends, and the work along a path
// between them, keeps the heat right however far a shell moves in a step, as when it sinks from a red giant's envelope into its
// degenerate core. A cell is computed again only when its ln P or ln T change: of the 12 perturbed points of the Jacobian,
// those of ln r and L leave all cells as they were.
// With `unknown: 'auto'`, the unknown of a cell where radiation gives more than half of the pressure (β = Pgas/P < 0.5 at the
// start) is ln P instead of ln ρ: at the base of the thin envelope of a luminous giant (β down to 0.1) the equations fix P,
// which ρ hardly moves there, and Newton's corrections of ln ρ would be ten times those of ln P. ρ comes from P and T by the
// secant method, from the cell's last ρ; where P falls below the pressure of the radiation alone there is none, and the
// correction is halved. 'pressure' puts every cell on ln P (which fails from the crude first guess of a zero-age star);
// 'density', the default, every cell on ln ρ. Tried on 2–2.5 Msun leaving the AGB, 'auto' sped a stalled model up for a
// while but did not get it through (see docs/numerics.md).
export const solve = (model, { previous = null, dt = 0, unknown = 'density', ...options } = {}) => {
    const { M, physics, dm, X, C, O } = model, N = dm.length, { m } = faceMasses(dm, M), Lscale = model.L[N];
    const y = new Float64Array(N * nv), lnRho = Float64Array.from(model.lnRho), chi = new Float64Array(N).fill(1), byPressure = new Uint8Array(N);
    for (let k = 0; k < N; k++) {
        const gas = unknown === 'density' ? null : physics.thermo(Math.exp(lnRho[k]), Math.exp(model.lnT[k]), X[k], C[k], O[k]);
        byPressure[k] = unknown === 'pressure' || unknown === 'auto' && gas.beta < 0.5 ? 1 : 0;
        y[nv * k] = byPressure[k] ? Math.log(gas.P) : lnRho[k];
        y[nv * k + 1] = model.lnT[k], y[nv * k + 2] = model.lnR[k + 1], y[nv * k + 3] = model.L[k + 1] / Lscale;
    }
    // ln ρ of cell k at ln P and T: secant steps from its last ln ρ, the first along its last χρ = ∂ln P/∂ln ρ; failing that, the
    // bracketing search of physics.density
    const densityAt = (k, lnP, T) => {
        const f = x => Math.log(physics.pressure(Math.exp(x), T, X[k], C[k], O[k])) - lnP;
        let x0 = lnRho[k], f0 = f(x0);
        if (Math.abs(f0) < 1e-13) return x0;
        let x1 = x0 - f0 / chi[k];
        for (let i = 0; i < 12; i++) {
            const f1 = f(x1);
            if (Math.abs(f1) < 1e-13) return x1;
            if (!Number.isFinite(f1) || f1 === f0) break;
            [x0, f0, x1] = [x1, f1, x1 - f1 * (x1 - x0) / (f1 - f0)];
        }
        return Math.log(physics.density(Math.exp(lnP), T, X[k], C[k], O[k], lnRho[k]));
    };
    const states = new Array(N), known = new Float64Array(2 * N).fill(NaN);
    let photosphere = null, photosphereAt = [NaN, NaN];
    const residual = (y, F, base) => {
        const cells = base ? states : states.slice();
        for (let k = 0; k < N; k++) if (y[nv * k] !== known[2 * k] || y[nv * k + 1] !== known[2 * k + 1]) {
            const T = Math.exp(y[nv * k + 1]), x = byPressure[k] ? densityAt(k, y[nv * k], T) : y[nv * k];
            const state = cellState(physics, Math.exp(x), T, X[k], C[k], O[k]);
            if (base) {
                states[k] = state, known[2 * k] = y[nv * k], known[2 * k + 1] = y[nv * k + 1];
                if (Number.isFinite(x) && Number.isFinite(state.chiRho)) lnRho[k] = x, chi[k] = state.chiRho;
            } else cells[k] = state;
        }
        for (let k = 0; k < N; k++) {
            const o = nv * k, r = Math.exp(y[o + 2]), L = y[o + 3] * Lscale, cell = cells[k], lnP = Math.log(cell.P);
            const grav = !previous ? 0 : previous.lnT ? -cell.cP * cell.T * (y[o + 1] - previous.lnT[k] - cell.gradAd * (lnP - previous.lnP[k])) / dt
                : -(cell.u - previous.u[k] + work(cell.P, cell.rho, previous.P[k], previous.rho[k])) / dt;
            F[o] = 3 * y[o + 2] - Math.log((k > 0 ? Math.exp(3 * y[o - 2]) : 0) + 3 * dm[k] / (4 * Math.PI * cell.rho));
            F[o + 1] = (L - (k > 0 ? y[o - 1] * Lscale : 0) - dm[k] * (cell.eps + grav)) / Lscale;
            if (k < N - 1) {
                const face = faceState(cells, dm, k), mass = m[k + 1], next = cells[k + 1];
                F[o + 2] = lnP - Math.log(next.P + G * mass * (dm[k] + dm[k + 1]) / (8 * Math.PI * r ** 4));
                const gradRad = 3 * face.kappa * L * face.P / (16 * Math.PI * a * c * G * mass * face.T ** 4);
                const grad = physics.gradient(gradRad, face.gradAd, { ...face, g: G * mass / (r * r) });
                F[o + 3] = y[o + 1] - y[o + 5] - grad * (lnP - Math.log(next.P));
            } else {
                let ph = photosphere;
                if (r !== photosphereAt[0] || L !== photosphereAt[1]) {
                    ph = physics.photosphere(M, r, L, X[k]);
                    if (base) photosphere = ph, photosphereAt = [r, L];
                }
                const gradRad = 3 * cell.kappa * L * cell.P / (16 * Math.PI * a * c * G * M * cell.T ** 4);
                const grad = physics.gradient(gradRad, cell.gradAd, { ...cell, g: G * M / (r * r) });
                F[o + 2] = lnP - Math.log(ph.P + G * M * dm[k] / (8 * Math.PI * r ** 4));
                F[o + 3] = y[o + 1] - Math.log(ph.T) - grad * (lnP - Math.log(ph.P));
            }
        }
    };
    const result = newton({
        y, nb: N, nv, residual, ...options,
        step: (i, y) => i % nv === 3 ? 1e-7 * Math.max(Math.abs(y[i]), 1e-10) : 1e-7,
        // L to 10⁻⁴ of itself or of a tenth of the surface's (a degenerate core has hardly any): in steps of hours, the heat of a
        // shell, a difference of internal energies over dt, carries the last digits of the equation of state up to a millionth of L
        scale: (i, y) => i % nv === 3 ? 1e4 * Math.max(Math.abs(y[i]), 0.1) : 1,
        damped: i => i % nv !== 3 // only the logs: L enters the equations linearly, and moves by much where a burning shell passes
    });
    for (let k = 0; k < N; k++) {
        model.lnRho[k] = byPressure[k] ? Math.log(states[k].rho) : y[nv * k], model.lnT[k] = y[nv * k + 1];
        model.lnR[k + 1] = y[nv * k + 2], model.L[k + 1] = y[nv * k + 3] * Lscale;
    }
    return result;
};

// A first guess for a star of mass M (Msun): the polytrope n = 3 of the radius of Tout's fit, under an atmosphere up to the
// photosphere of Tout's luminosity, with L(m) shaped by the burning of the guess; built on 3000 cells even in s, then remeshed
export const guess = (Mstar, physics, cells) => {
    const M = Mstar * Msun, fit = toutZAMS(Mstar), R = fit.R * Rsun, Ls = fit.L * Lsun, N = 3000, X0 = physics.settings.X;
    const le = laneEmden(3), ph = physics.photosphere(M, R, Ls, X0);
    const rhoc = le.densityContrast * 3 * M / (4 * Math.PI * R ** 3), Pc = le.pressureFactor * G * M * M / R ** 4;
    const inside = new Float64Array(N + 1), above = new Float64Array(N + 1);
    above[0] = M, inside[N] = M;
    for (let j = 1; j < N; j++) {
        const s = Math.log(1e-10) + (Math.log(1e13) - Math.log(1e-10)) * (j - 1) / (N - 2);
        inside[j] = M / (1 + Math.exp(-s)), above[j] = M / (1 + Math.exp(s));
    }
    const dm = cellMasses(inside, above, M), lnRho = new Float64Array(N), lnT = new Float64Array(N);
    const lnR = Float64Array.from(inside, (x, k) => Math.log(R * atMassFraction(le, x / M, above[k] / M).x)), L = new Float64Array(N + 1);
    for (let k = 0; k < N; k++) {
        const { theta } = atMassFraction(le, (inside[k] + dm[k] / 2) / M, (above[k + 1] + dm[k] / 2) / M);
        const Ppoly = Pc * theta ** 4, rhoPoly = rhoc * theta ** 3, Tpoly = rhoPoly > 0 ? physics.temperature(Ppoly, rhoPoly, X0) : 0;
        const P = Ppoly + ph.P, T = ((Tpoly || 0) ** 4 + ph.T ** 4) ** 0.25;
        lnT[k] = Math.log(T), lnRho[k] = Math.log(physics.density(P, T, X0));
        const rho = Math.exp(lnRho[k]), { pp, cno } = physics.burning(rho, T, X0, 0, 0, physics.state(rho, T, X0));
        L[k + 1] = L[k] + dm[k] * (pp + cno);
    }
    for (let k = 1; k <= N; k++) L[k] *= Ls / L[N];
    return remesh({ M, physics, dm, lnRho, lnT, lnR, L, X: new Float64Array(N).fill(X0), C: new Float64Array(N), O: new Float64Array(N) }, cells);
};

// The model of another mass by homology, as a first guess: q kept, r ∝ R, ρ ∝ M / R³, T ∝ M / R, L ∝ L, with R and L by Tout's fit
export const rescale = (model, Mstar) => {
    const M0 = model.M / Msun, f0 = toutZAMS(M0), f1 = toutZAMS(Mstar), fM = Mstar / M0, fR = f1.R / f0.R, fL = f1.L / f0.L;
    return {
        M: Mstar * Msun, physics: model.physics, dm: model.dm.map(x => x * fM), lnRho: model.lnRho.map(x => x + Math.log(fM / fR ** 3)),
        lnT: model.lnT.map(x => x + Math.log(fM / fR)), lnR: model.lnR.map(x => x + Math.log(fR)), L: model.L.map(x => x * fL), X: model.X.slice(), C: model.C.slice(), O: model.O.slice()
    };
};

// a zero-age main-sequence star of mass M (Msun) on `cells` cells, from a guess or from a model of another mass; solved,
// remeshed by the solution and solved again
export const zams = (Mstar, physics, { cells = 800, from = null, passes = 2 } = {}) => {
    let model = from ? remesh(rescale(from, Mstar), cells) : guess(Mstar, physics, cells), iterations = 0;
    for (let pass = 0; pass <= passes; pass++) {
        if (pass) model = remesh(model, cells);
        iterations += solve(model).iterations;
    }
    return { model, iterations };
};

// value of ys where the increasing xs reach x, linear between the points
const at = (xs, ys, x) => {
    for (let i = 1; i < xs.length; i++) if (xs[i] >= x) return ys[i - 1] + (x - xs[i - 1]) / (xs[i] - xs[i - 1]) * (ys[i] - ys[i - 1]);
    return ys.at(-1);
};

// The physics of a solved model: its global numbers, convective zones and profiles. Cells give the state at their mass centers,
// faces the gradients, faces 1..N−1 between cells, face N over the half cell under the photosphere.
export const describe = model => {
    const { M, physics, dm, lnRho, lnT, lnR, L, X, C, O } = model, N = dm.length, { inside, m } = faceMasses(dm, M), Z = physics.settings.Z;
    const R = Math.exp(lnR[N]), Ls = L[N], ph = physics.photosphere(M, R, Ls, X[N - 1]);
    const states = Array.from(dm, (_, k) => cellState(physics, Math.exp(lnRho[k]), Math.exp(lnT[k]), X[k], C[k], O[k]));
    const cell = states.map((s, k) => ({
        q: (inside[k] + dm[k] / 2) / M, r: Math.cbrt((Math.exp(3 * lnR[k]) + Math.exp(3 * lnR[k + 1])) / 2) / R,
        X: X[k], Y: 1 - X[k] - Z - C[k] - O[k], C: C[k], O: O[k], rho: s.rho, T: s.T, P: s.P, beta: s.beta, mu: s.state.mu, eta: s.state.eta, ne: s.state.ne,
        theta: s.state.theta, ionized: s.state.ionized ?? 1, gradAd: s.gradAd, kappa: s.kappa, ...s.burn
    }));
    const face = [];
    for (let k = 1; k <= N; k++) {
        const state = k < N ? faceState(states, dm, k - 1) : states[N - 1], r = Math.exp(lnR[k]);
        const gradRad = 3 * state.kappa * L[k] * state.P / (16 * Math.PI * a * c * G * m[k] * state.T ** 4);
        const g = G * m[k] / (r * r), grad = physics.gradient(gradRad, state.gradAd, { ...state, g });
        face.push({ q: inside[k] / M, r: r / R, L: L[k] / Ls, gradRad, gradAd: state.gradAd, grad, hp: state.P / (state.rho * g) / R });
    }
    // convective zones, their bounds where ∇rad − ∇ad changes sign between faces; a zone at the first face reaches the center
    const zones = [], excess = face.map(f => f.gradRad - f.gradAd);
    for (let k = 0; k < face.length; k++) if (excess[k] > 0 && (k === 0 || excess[k - 1] <= 0)) {
        let j = k;
        while (j + 1 < face.length && excess[j + 1] > 0) j++;
        const bound = (i0, i1, key) => face[i0][key] + excess[i0] / (excess[i0] - excess[i1]) * (face[i1][key] - face[i0][key]);
        zones.push({
            q: [k ? bound(k - 1, k, 'q') : 0, j + 1 < face.length ? bound(j, j + 1, 'q') : 1],
            r: [k ? bound(k - 1, k, 'r') : 0, j + 1 < face.length ? bound(j, j + 1, 'r') : 1]
        });
        k = j;
    }
    const total = key => cell.reduce((sum, x, k) => sum + dm[k] * x[key], 0), Lpp = total('pp'), Lcno = total('cno');
    const hottest = cell.reduce((best, x) => x.T > best.T ? x : best, cell[0]);
    const boundary = test => { const i = cell.findIndex(test); return i < 0 ? 1 : i === 0 ? 0 : cell[i - 1].q + (cell[i].q - cell[i - 1].q) / 2; };
    const fq = [0, ...face.map(f => f.q)], fr = [0, ...face.map(f => f.r)], fL = [0, ...face.map(f => f.L)], fH = [0];
    for (let k = 0; k < N; k++) fH.push(fH[k] + dm[k] * (cell[k].pp + cell[k].cno));
    const LH = fH[N] || 1;
    for (let k = 0; k <= N; k++) fH[k] /= LH; // the share of the hydrogen burning inside each face
    return {
        summary: {
            M: M / Msun, R: R / Rsun, L: Ls / Lsun, Teff: ph.T, logg: Math.log10(G * M / R ** 2),
            Tc: cell[0].T, rhoc: cell[0].rho, Pc: cell[0].P, betac: cell[0].beta,
            pp: Lpp / Ls, cno: Lcno / Ls, Xc: X[0], Xs: X[N - 1], Yc: cell[0].Y, Cc: C[0], Oc: O[0], etac: cell[0].eta, zones,
            Lhelium: (total('alpha') + total('carbon')) / Lsun, Lneutrino: total('neutrino') / Lsun, Tmax: hottest.T, qTmax: hottest.q,
            heliumCore: boundary(x => x.X > 0.01), carbonCore: boundary(x => x.Y > 0.01),
            shell: [at(fH, fq, 0.05), at(fH, fq, 0.95)], // where 5% and 95% of the hydrogen burns: its shell, once there is one
            burning: { q50: at(fL, fq, 0.5), q90: at(fL, fq, 0.9), r50: at(fL, fr, 0.5), r90: at(fL, fr, 0.9) },
            quarterRadius: at(fr, fq, 0.25), halfRadius: at(fr, fq, 0.5), cells: N
        },
        cell, face
    };
};
