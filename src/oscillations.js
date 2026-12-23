import { G, Msun, Rsun } from './constants.js';

// Radial oscillations of a star: its mass shells moving in and out about their places in equilibrium, each cell adiabatic. The motion
// of a face, linearized, is δr̈ = 4Gm δr / r³ − 4πr² ∂δP/∂m with δP = −Γ₁P δV / V, and in δr √dm̄ (dm̄ the mass a face moves, half of
// each cell beside it) it is a symmetric tridiagonal eigenvalue problem for σ², the squares of the angular frequencies. Outside the
// photosphere δP = 0. The lowest mode is the fundamental, the one in which giants pulsate; σ² < 0 would be a star that collapses.
// `star` is a model as `describe` gives it or a saved profile, `physics` the one it was made with; returns the lowest `count` σ², s⁻²
export const radialModes = ({ summary, cell, face }, physics, count) => {
    const M = summary.M * Msun, R = summary.R * Rsun, N = cell.length;
    const m = [0, ...face.map(f => f.q * M)], r = [0, ...face.map(f => f.r * R)], dm = cell.map((_, k) => m[k + 1] - m[k]);
    const moved = k => k < N ? (dm[k - 1] + dm[k]) / 2 : dm[N - 1] / 2, area = k => 4 * Math.PI * r[k] ** 2;
    const stiffness = cell.map((c, k) => { const s = physics.state(c.rho, c.T, c.X, c.C, c.O); return s.gamma1 * s.P * c.rho / dm[k]; }); // Γ₁P / V
    // the matrix: the diagonal of face k, and what couples it to face k + 1
    const diagonal = new Float64Array(N + 1), off = new Float64Array(N + 1);
    for (let k = 1; k <= N; k++) {
        diagonal[k] = area(k) ** 2 / moved(k) * (stiffness[k - 1] + (k < N ? stiffness[k] : 0)) - 4 * G * m[k] / r[k] ** 3;
        if (k < N) off[k] = -area(k) * area(k + 1) * stiffness[k] / Math.sqrt(moved(k) * moved(k + 1));
    }
    // the eigenvalues below x are as many as the negative pivots of the matrix less x (Sturm); each found by bisection
    const below = x => {
        let n = 0, pivot = 1;
        for (let k = 1; k <= N; k++) {
            pivot = diagonal[k] - x - (k > 1 ? off[k - 1] ** 2 / pivot : 0);
            if (pivot === 0) pivot = 1e-300;
            if (pivot < 0) n++;
        }
        return n;
    };
    const free = G * M / R ** 3; // the scale of σ²: the inverse square of the free-fall time
    return Array.from({ length: count }, (_, i) => {
        let lo = -1e6 * free, hi = 1e6 * free;
        while (hi - lo > 1e-13 * (Math.abs(lo) + Math.abs(hi))) { const x = (lo + hi) / 2; if (x === lo || x === hi) break; if (below(x) > i) hi = x; else lo = x; }
        return (lo + hi) / 2;
    });
};

// the frequency of a mode in µHz and its period in days
export const frequency = square => Math.sqrt(square) / (2 * Math.PI) * 1e6;
export const period = square => 2 * Math.PI / Math.sqrt(square) / 86400;
