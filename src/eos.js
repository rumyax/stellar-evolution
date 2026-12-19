import { a, amu, k } from './constants.js';
import { electrons } from './electrons.js';

// Equations of state for a metal fraction Z: P and the internal energy u as functions of ρ, T and the mass fractions of hydrogen X,
// and of the carbon C and oxygen O made by burning helium (helium the rest); the thermodynamic derivatives come from central
// differences of ln P and u in ln ρ and ln T, so any P(ρ, T), u(ρ, T) consistent with each other serves:
//   χρ = ∂ln P/∂ln ρ, χT = ∂ln P/∂ln T, cV = ∂u/∂T, Γ₃ − 1 = PχT / ρTcV, Γ₁ = χρ + χT(Γ₃ − 1),
//   ∇ad = (Γ₃ − 1) / Γ₁, cP = cV Γ₁ / χρ, δ = −∂ln ρ/∂ln T at constant P = χT / χρ

const eV = 1.602176634e-12, chiH = 13.598 * eV, chiHe1 = 24.587 * eV, chiHe2 = 54.418 * eV;
const quantum = 2.414672e15; // (2π me k / h²)^(3/2), cm⁻³ K^(−3/2)
const e2 = 4.80320471e-10 ** 2; // squared charge of the electron, erg·cm
const h = 1e-4;

const derived = (basic, rho, T, X, C, O) => {
    const c = basic(rho, T, X, C, O), up = (f, g) => basic(rho * Math.exp(f), T * Math.exp(g), X, C, O);
    const r1 = up(h, 0), r0 = up(-h, 0), t1 = up(0, h), t0 = up(0, -h);
    const chiRho = (Math.log(r1.P) - Math.log(r0.P)) / (2 * h), chiT = (Math.log(t1.P) - Math.log(t0.P)) / (2 * h);
    const cV = (t1.u - t0.u) / (2 * h * T), gamma3 = c.P * chiT / (rho * T * cV), gamma1 = chiRho + chiT * gamma3;
    return { ...c, chiRho, chiT, cV, gamma1, gradAd: gamma3 / gamma1, cP: cV * gamma1 / chiRho, delta: chiT / chiRho };
};

// a fully ionized ideal gas plus radiation
export const idealGas = Z => {
    const basic = (rho, T, X, C = 0, O = 0) => {
        const Y = 1 - X - Z - C - O, ions = X + Y / 4 + C / 12 + O / 16 + Z / 16, ne = rho * (X + Y / 2 + (C + O + Z) / 2) / amu;
        const mu = 1 / (X + Y / 4 + C / 12 + O / 16 + Z / 16 + X + Y / 2 + (C + O + Z) / 2), gas = rho * k * T / (mu * amu), rad = a * T ** 4;
        return { P: gas + rad / 3, u: (1.5 * gas + rad) / rho, beta: gas / (gas + rad / 3), mu, ionized: 1, ne, eta: -Infinity, ions: rho * ions / amu };
    };
    return { pressure: (rho, T, X, C, O) => basic(rho, T, X, C, O).P, thermo: basic, state: (rho, T, X, C, O) => derived(basic, rho, T, X, C, O) };
};

// Hydrogen and helium ionized by the Saha equation, metals, carbon and oxygen counted fully ionized (their electrons hardly
// matter beside those of hydrogen where it is cool, and where carbon and oxygen are made everything is ionized), plus radiation.
// The ionization balance treats the electrons as classical, as they are wherever ionization is partial; their pressure and energy
// come from electrons.js, at any degeneracy. Ionization stores energy, 13.6 eV per H⁺, 24.6 and 79.0 eV per He⁺ and He⁺⁺, which
// lowers ∇ad in the ionization zones and drives convection there. Two effects of a dense plasma:
// - pressure ionization: a bound state needs room of its own size among the other particles, so its weight in the Saha
//   equation carries the occupation probability w = exp(−4πr³n/3) (Hummer & Mihalas 1988), r the radius of the atom or ion
//   and n all particles; without it Saha would leave a fifth of the hydrogen in the center of the Sun neutral. The excluded
//   volume adds kT Σ n_bound 4πr³n/3 to the pressure, and nothing to the energy, as w does not depend on T.
//   n is that of the fully ionized gas, so w depends on ρ only; where it matters the gas is all but fully ionized.
// - Coulomb interaction: in a dilute plasma the charges screen each other within λD (Debye–Hückel), which adds the free energy
//   −kT/12πλD³ per volume (−1.5% of P in the center of the Sun), λD from the charges after ionization, the electrons weighted
//   by θ = ∂ln n/∂η, as degenerate ones screen less. Per ion that is −Γ^(3/2)/√3 in units of kT, which defines the coupling Γ;
//   a dense plasma (a red giant's core, Γ ~ 1) holds its ions apart more stiffly than that, so the free energy per ion follows
//   the fit of Chabrier & Potekhin (1998) to the one-component plasma, Debye–Hückel at small Γ, −0.907Γ at large:
//   f(Γ) = A₁[√(Γ(A₂+Γ)) − A₂ ln(√(Γ/A₂) + √(1+Γ/A₂))] + 2A₃[√Γ − arctan √Γ], and as Γ ∝ n^(1/3)/T, P = nkTΓf′/3, u = nkTΓf′.
const bohr = 0.529177e-8, radii = [bohr, 0.6 * bohr, bohr / 2]; // H, He, He⁺
const A1 = -0.907, A2 = 0.62954, A3 = -Math.sqrt(3) / 2 - A1 / Math.sqrt(A2);
const couplingSlope = G => A1 * Math.sqrt(G / (A2 + G)) + A3 * Math.sqrt(G) / (1 + G); // f′(Γ)

export const sahaGas = Z => {
    const volumes = radii.map(r => 4 * Math.PI * r ** 3 / 3);
    const basic = (rho, T, X, C = 0, O = 0) => {
        const nuH = X / (1.00794 * amu), nuHe = (1 - X - Z - C - O) / (4.002602 * amu), nuC = C / (12 * amu), nuO = O / (15.995 * amu);
        const nuZ = Z / (16 * amu), heavy = 6 * nuC + 8 * nuO + 8 * nuZ, particles = 2 * nuH + 3 * nuHe + 7 * nuC + 9 * nuO + 9 * nuZ; // n / ρ fully ionized
        // the Saha ratios ln(n⁺ne/n⁰) for H, He → He⁺, He⁺ → He⁺⁺, with the occupation probabilities w = e^(−crowd) of the bound states
        const kT = k * T, lnQ = Math.log(quantum * T ** 1.5), crowd = volumes.map(v => v * rho * particles);
        const sH = lnQ - chiH / kT + crowd[0], s1 = Math.log(4) + lnQ - chiHe1 / kT + crowd[1] - crowd[2], s2 = lnQ - chiHe2 / kT + crowd[2];
        const nH = rho * nuH, nHe = rho * nuHe, nZe = rho * heavy, max = nH + 2 * nHe + nZe;
        // at the electron density e^x: the ionized share of hydrogen and the shares of He, He⁺, He⁺⁺, in logs so that neither
        // a vanishing occupation nor a high temperature overflows
        const shares = x => {
            const xH = 1 / (1 + Math.exp(x - sH)), t1 = s1 - x, t2 = t1 + s2 - x, m = Math.max(0, t1, t2);
            const e0 = Math.exp(-m), e1 = Math.exp(t1 - m), e2 = Math.exp(t2 - m), sum = e0 + e1 + e2;
            return [xH, e0 / sum, e1 / sum, e2 / sum];
        };
        // electrons given by all species at e^x, minus e^x: decreasing, its root is the electron density
        const excess = x => {
            const [xH, , y1, y2] = shares(x), mean = y1 + 2 * y2, n = Math.exp(x);
            return [nH * xH + nHe * mean + nZe - n, -nH * xH * (1 - xH) + nHe * (mean * mean - y1 - 4 * y2) - n];
        };
        let lo = Math.log(Math.max(nZe, 1e-30 * max)), hi = Math.log(max), x = hi;
        for (let i = 0; i < 200; i++) {
            const [f, df] = excess(x);
            if (f > 0) lo = x; else hi = x;
            let next = x - f / df;
            if (!(next > lo && next < hi)) next = (lo + hi) / 2;
            if (Math.abs(next - x) < 1e-15 || hi - lo < 1e-15) { x = next; break; }
            x = next;
        }
        const ne = Math.exp(x), [xH, y0, y1, y2] = shares(x);
        const free = electrons(ne, T), ions = nH + nHe + rho * (nuC + nuO + nuZ);
        const charges = free.theta * ne + nH * xH + nHe * (y1 + 4 * y2) + rho * (36 * nuC + 64 * nuO + 64 * nuZ); // Σ z² n, metals as oxygen
        const debye = Math.sqrt(kT / (4 * Math.PI * e2 * charges)), coupling = (Math.sqrt(3) / (12 * Math.PI * ions * debye ** 3)) ** (2 / 3);
        const coulomb = -ions * kT * coupling * couplingSlope(coupling) / 3; // the pressure taken away, P = nkTΓf′/3 with f′ < 0
        const rad = a * T ** 4, excluded = kT * (nH * (1 - xH) * crowd[0] + nHe * (y0 * crowd[1] + y1 * crowd[2]));
        const ionization = nH * xH * chiH + nHe * (y1 * chiHe1 + y2 * (chiHe1 + chiHe2)), gas = ions * kT + free.P + excluded - coulomb;
        return {
            P: gas + rad / 3, u: (1.5 * ions * kT + free.U + ionization - 3 * coulomb + rad) / rho, beta: gas / (gas + rad / 3),
            mu: rho / (amu * (ions + ne)), ionized: xH, heliumPlus: y1, heliumPlusPlus: y2, ne, eta: free.eta, theta: free.theta, ions
        };
    };
    return { pressure: (rho, T, X, C, O) => basic(rho, T, X, C, O).P, thermo: basic, state: (rho, T, X, C, O) => derived(basic, rho, T, X, C, O) };
};

// the root in ln x of an increasing f(ln x) − target: a bracket grown from a guess by steps of 1, then regula falsi with the
// Illinois cut (the end kept twice in a row has its value halved)
export const invert = (f, target, guess) => {
    let x = guess, fx = f(x) - target, lo = null, hi = null;
    for (let i = 0; i < 80 && !(lo && hi); i++) {
        if (fx > 0) hi = [x, fx], x -= 1; else lo = [x, fx], x += 1;
        if (!(lo && hi)) fx = f(x) - target;
    }
    if (!(lo && hi)) return NaN;
    let [x0, f0] = lo, [x1, f1] = hi, kept = 0;
    for (let i = 0; i < 200; i++) {
        const xc = (x0 * f1 - x1 * f0) / (f1 - f0), fc = f(xc) - target;
        if (Math.abs(fc) < 1e-14 || x1 - x0 < 1e-14) return xc;
        if (fc > 0) { x1 = xc, f1 = fc; if (kept === 1) f0 /= 2; kept = 1; }
        else { x0 = xc, f0 = fc; if (kept === -1) f1 /= 2; kept = -1; }
    }
    return (x0 + x1) / 2;
};
