import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { c, k } from './constants.js';

// The free electrons at any degeneracy, relativistic: with η the chemical potential and β = kT / me c², over x = E / kT
//   n = (8π√2 / h³) me³c³ β^(3/2) (F½ + β F3/2),  P = (16π√2 / 3h³) me⁴c⁵ β^(5/2) (F3/2 + β F5/2 / 2),
//   U = (8π√2 / h³) me⁴c⁵ β^(5/2) (F3/2 + β F5/2),  Fk(η, β) = ∫₀^∞ x^k (1 + βx/2)^½ / (e^(x−η) + 1) dx
// (Cox & Giuli 1968). The integrals go by Gauss–Legendre quadrature in pieces: up to η = 30 in √x (which takes out the root at
// 0), split at the Fermi edge x = η; beyond, in doubling spans of x below the edge and in spans 10 and 50 wide across it. For the stars, η comes from n and T, so a
// table over log n (8..34, cm⁻³) and log T (3..10) keeps ln(P / nkT), ln(U / nkT), η and θ = ∂ln n/∂η (1 when not degenerate,
// 3/2η when fully), built once and kept in data/electrons.bin; between its points bicubic (Catmull–Rom).

const me = 9.1093837015e-28, h = 6.62607015e-27, mc2 = me * c * c;
const nUnit = 8 * Math.PI * Math.SQRT2 / h ** 3 * (me * c) ** 3, pUnit = 16 * Math.PI * Math.SQRT2 / (3 * h ** 3) * me ** 4 * c ** 5;

// nodes and weights of Gauss–Legendre on [−1, 1]
const legendre = n => {
    const nodes = new Float64Array(n), weights = new Float64Array(n);
    for (let i = 0; i < n; i++) {
        let x = Math.cos(Math.PI * (i + 0.75) / (n + 0.5)), dp = 0;
        for (let it = 0; it < 100; it++) {
            let p0 = 1, p1 = x;
            for (let j = 2; j <= n; j++) [p0, p1] = [p1, ((2 * j - 1) * x * p1 - (j - 1) * p0) / j];
            dp = n * (x * p1 - p0) / (x * x - 1);
            const dx = p1 / dp;
            x -= dx;
            if (Math.abs(dx) < 1e-16) break;
        }
        nodes[i] = x, weights[i] = 2 / ((1 - x * x) * dp * dp);
    }
    return { nodes, weights };
};
const rules = { 24: legendre(24), 32: legendre(32), 48: legendre(48) };

// F½, F3/2, F5/2 and their η-derivatives
export const fermiDirac = (eta, beta) => {
    const F = new Float64Array(6); // F½, F3/2, F5/2, ∂F½/∂η, ∂F3/2/∂η, ∂F5/2/∂η
    const add = (x, w) => { // w: the quadrature weight times dx
        const y = x - eta, f = y > 0 ? Math.exp(-y) / (1 + Math.exp(-y)) : 1 / (1 + Math.exp(y)), g = w * Math.sqrt(x * (1 + beta * x / 2));
        const df = f * (1 - f);
        F[0] += g * f, F[1] += g * f * x, F[2] += g * f * x * x, F[3] += g * df, F[4] += g * df * x, F[5] += g * df * x * x;
    };
    const inX = (a, b, n) => { const { nodes, weights } = rules[n], m = (a + b) / 2, r = (b - a) / 2; for (let i = 0; i < n; i++) add(m + r * nodes[i], r * weights[i]); };
    const inRoot = (a, b, n) => { // x = t², t from a to b
        const { nodes, weights } = rules[n], m = (a + b) / 2, r = (b - a) / 2;
        for (let i = 0; i < n; i++) { const t = m + r * nodes[i]; add(t * t, 2 * t * r * weights[i]); }
    };
    const edge = Math.max(eta, 0);
    if (edge <= 30) {
        if (edge > 0) inRoot(0, Math.sqrt(edge), 48);
        inRoot(Math.sqrt(edge), Math.sqrt(edge + 50), 48);
    } else {
        inRoot(0, 2, 24);
        for (let a = 4; a < edge - 10; a *= 2) inX(a, Math.min(2 * a, edge - 10), 24);
        inX(edge - 10, edge, 32);
        inX(edge, edge + 50, 48);
    }
    return F;
};

// the electrons of density n at T: η and P, U, ∂n/∂η, by Newton on η
export const electronGas = (n, T) => {
    const beta = k * T / mc2, scale = nUnit * beta ** 1.5;
    const pF = h * Math.cbrt(3 * n / (8 * Math.PI)), fermi = (Math.sqrt((pF * c) ** 2 + mc2 * mc2) - mc2) / (k * T);
    let eta = fermi > 3 ? fermi : Math.log(n / (2 * 2.414672e15 * T ** 1.5)), F;
    for (let i = 0; i < 200; i++) {
        F = fermiDirac(eta, beta);
        const value = scale * (F[0] + beta * F[1]), slope = scale * (F[3] + beta * F[4]);
        const step = Math.max(-5, Math.min(5, (Math.log(value) - Math.log(n)) / (slope / value)));
        eta -= step;
        if (Math.abs(step) < 1e-13 * Math.max(1, Math.abs(eta))) break;
    }
    F = fermiDirac(eta, beta);
    const units = pUnit * beta ** 2.5;
    return {
        eta, P: units * (F[1] + beta * F[2] / 2), U: 1.5 * units * (F[1] + beta * F[2]),
        theta: (F[3] + beta * F[4]) / (F[0] + beta * F[1])
    };
};

// the table: 4 numbers a node, log n by 0.04 across, log T by 0.04 down
const logN0 = 8, logN1 = 34, logT0 = 3, logT1 = 10, step = 0.04;
const columns = Math.round((logN1 - logN0) / step) + 1, rows = Math.round((logT1 - logT0) / step) + 1;
const file = new URL('../data/electrons.bin', import.meta.url).pathname;
let table = null;

const build = () => {
    const data = new Float64Array(rows * columns * 4);
    for (let r = 0; r < rows; r++) for (let j = 0; j < columns; j++) {
        const n = 10 ** (logN0 + j * step), T = 10 ** (logT0 + r * step), e = electronGas(n, T), o = 4 * (r * columns + j);
        data[o] = Math.log(e.P / (n * k * T)), data[o + 1] = Math.log(e.U / (n * k * T)), data[o + 2] = e.eta, data[o + 3] = e.theta;
    }
    return data;
};

export const electronTable = () => {
    if (table) return table;
    if (existsSync(file)) {
        const bytes = readFileSync(file);
        table = new Float64Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 8);
        if (table.length === rows * columns * 4) return table;
    }
    table = build();
    writeFileSync(file, Buffer.from(table.buffer));
    return table;
};

// Catmull–Rom cubic between p1 and p2 at t ∈ [0, 1], and its slope
const spline = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
const slope = (p0, p1, p2, p3, t) => 0.5 * (p2 - p0 + t * (2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) + 3 * t * (3 * (p1 - p2) + p3 - p0)));

// P, U (erg/cm³), η and θ of electrons of density n (cm⁻³) at T, and the derivatives of ln P, ln U and θ by ln n (…N) and ln T (…T);
// below the table they are classical
const rowsAt = new Float64Array(16), rowsSlope = new Float64Array(16); // the four rows around T, interpolated in log n, by number and row
const perLog = 1 / (step * Math.LN10); // steps of the table per unit of the natural log
export const electrons = (n, T) => {
    const data = electronTable(), logN = Math.log10(n), logT = Math.min(logT1, Math.max(logT0, Math.log10(T))), nkT = n * k * T;
    if (logN < logN0) return { P: nkT, U: 1.5 * nkT, eta: Math.log(n / (2 * 2.414672e15 * T ** 1.5)), theta: 1, PN: 1, PT: 1, UN: 1, UT: 1, thetaN: 0, thetaT: 0 };
    const fx = (Math.min(logN, logN1) - logN0) / step, fy = (logT - logT0) / step;
    const ix = Math.min(columns - 2, Math.floor(fx)), iy = Math.min(rows - 2, Math.floor(fy)), tx = fx - ix, ty = fy - iy;
    const j0 = Math.max(0, ix - 1), j3 = Math.min(columns - 1, ix + 2);
    for (let r = 0; r < 4; r++) {
        const row = Math.min(rows - 1, Math.max(0, iy - 1 + r)) * columns, p0 = 4 * (row + j0), p1 = 4 * (row + ix), p3 = 4 * (row + j3);
        for (let q = 0; q < 4; q++) {
            const v0 = data[p0 + q], v1 = data[p1 + q], v2 = data[p1 + 4 + q], v3 = data[p3 + q];
            rowsAt[4 * q + r] = spline(v0, v1, v2, v3, tx), rowsSlope[4 * q + r] = slope(v0, v1, v2, v3, tx);
        }
    }
    const down = (f, at, q) => f(at[4 * q], at[4 * q + 1], at[4 * q + 2], at[4 * q + 3], ty);
    const byN = logN < logN1 ? perLog : 0, byT = logT > logT0 && logT < logT1 ? perLog : 0; // beyond its ends the table is held
    return {
        P: nkT * Math.exp(down(spline, rowsAt, 0)), U: nkT * Math.exp(down(spline, rowsAt, 1)), eta: down(spline, rowsAt, 2), theta: down(spline, rowsAt, 3),
        PN: 1 + byN * down(spline, rowsSlope, 0), PT: 1 + byT * down(slope, rowsAt, 0), UN: 1 + byN * down(spline, rowsSlope, 1), UT: 1 + byT * down(slope, rowsAt, 1),
        thetaN: byN * down(spline, rowsSlope, 3), thetaT: byT * down(slope, rowsAt, 3)
    };
};

// The exchange energy of these electrons. Those of like spin keep apart (Pauli), so a gas of electrons repels itself less than an
// even cloud of its charge would, and its energy and pressure are a little lower: by 0.3% of the whole pressure in the center of
// the Sun, by up to 2.7% in the outer layers of a white dwarf. To first order in e² the free energy of a volume is
//   f = −(3/4π) e² kF n g(t) φ(x), kF = (3π²n)^⅓:
// that of cold electrons (Dirac 1930); g for their heat, t = kT over the Fermi energy ħ²kF²/2me, by the fit of Perrot &
// Dharma-wardana (1984), which falls from 1 to 4/9t; and φ for their speed, x = ħkF/me c, that of cold electrons again (MacDonald &
// Vosko 1979): fast charges also act on each other as currents, so φ falls from 1 through 0 at x = 2.5 to −½. The pressure is within
// 0.1% of that of the electrons from the integral over all pairs of them above 10⁶ K, within 0.03% above 10⁷ K (see checks.js).
// P = n ∂f/∂n − f and U = f − T ∂f/∂T, with their derivatives by ln n (…N) and ln T (…T), not of their logs, as both pass through 0
const lambda = h / (2 * Math.PI * me * c), e2 = 4.80320471e-10 ** 2;
export const exchange = (n, T) => {
    const kF = Math.cbrt(3 * Math.PI * Math.PI * n), x = lambda * kF, t = 2 * k * T / (mc2 * x * x), t2 = t * t, cold = -0.75 / Math.PI * e2 * kF * n;
    // g and its first two derivatives by ln t
    const a2 = 3.04363 * t2, a3 = -0.09227 * t2 * t, a4 = 1.7035 * t2 * t2, A = 0.75 + a2 + a3 + a4, b2 = 8.31051 * t2, b4 = 5.1105 * t2 * t2, B = 1 + b2 + b4;
    const z = 2 / t, q = z / Math.sinh(z), dA = (2 * a2 + 3 * a3 + 4 * a4) / A, dB = (2 * b2 + 4 * b4) / B, slope = dA - dB - q;
    const g = Math.tanh(1 / t) * A / (0.75 * B), g1 = g * slope;
    const g2 = g1 * slope + g * ((4 * a2 + 9 * a3 + 16 * a4) / A - dA * dA - (4 * b2 + 16 * b4) / B + dB * dB - q * (z / Math.tanh(z) - 1));
    // φ = 1 − 3s²/2, s = √(1 + x²) / x − asinh(x) / x², and its by ln x
    const w = Math.sqrt(1 + x * x), arc = Math.asinh(x) / (x * x), s = w / x - arc, s1 = 2 * (arc - 1 / (x * w)), s2 = 2 * (x / (w * w * w) - s1);
    const phi = 1 - 1.5 * s * s, phi1 = -3 * s * s1, phi2 = -3 * (s1 * s1 + s * s2);
    // of G = gφ, as t goes as T n^(−⅔) and x as n^⅓
    const G = g * phi, GT = g1 * phi, GN = (g * phi1 - 2 * GT) / 3, GTT = g2 * phi, GNT = (g1 * phi1 - 2 * GTT) / 3, GNN = (g * phi2 - 4 * g1 * phi1 + 4 * GTT) / 9;
    const P = cold * (G / 3 + GN), U = cold * (G - GT);
    return { P, U, PN: 4 / 3 * P + cold * (GN / 3 + GNN), PT: cold * (GT / 3 + GNT), UN: 4 / 3 * U + cold * (GN - GNT), UT: cold * (GT - GTT) };
};
