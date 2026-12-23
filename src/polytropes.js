import { pathToFileURL } from 'node:url';
import { G, Msun, Rsun } from './constants.js';
import { laneEmden } from './polytrope.js';
import { newton } from './solver.js';

// Stage 0: checks of the two solvers on polytropes, whose structure is known (`npm run polytropes`; `npm run checks` holds them). First the Lane–Emden integrator against the exact
// solutions n = 0, 1, 5 and the tabulated constants of n = 1.5, 3; then the Henyey solver of the stellar models, the same mesh,
// equations and Newton iterations, on a polytrope of given K and M that it must find from a uniform sphere.

// exact solutions and tabulated ξ₁, −ξ₁²θ'(ξ₁) (Horedt 1986); ρc/ρ̄ = ξ₁³ / 3(−ξ₁²θ'(ξ₁))
export const exact = [
    [0, { theta: x => 1 - x * x / 6, xi1: Math.sqrt(6), mass: 2 * Math.sqrt(6) }],
    [1, { theta: x => Math.sin(x) / x, xi1: Math.PI, mass: Math.PI }],
    [1.5, { xi1: 3.65375374, mass: 2.71405512 }],
    [3, { xi1: 6.89684862, mass: 2.01823595 }],
    [5, { theta: x => 1 / Math.sqrt(1 + x * x / 3) }]
];

const relative = (value, reference) => Math.abs(value / reference - 1).toExponential(1);

// a polytrope of mass M whose K makes its radius R, solved on a mesh of `cells` from a uniform sphere 1.3 R wide
export const henyey = (n, cells, M = Msun, R = Rsun) => {
    const le = laneEmden(n), rhoc = le.densityContrast * 3 * M / (4 * Math.PI * R ** 3);
    const K = 4 * Math.PI * G * (R / le.surface.xi) ** 2 * rhoc ** (1 - 1 / n) / (n + 1);
    // the faces at q = u³ / (u³ + (1 − u)⁴) of a uniform u: r ∝ u at the center, the mass above ∝ (1 − u)⁴ at the surface
    const q = [], p = [];
    for (let j = 0; j <= cells; j++) {
        const u = j / cells, A = u ** 3, B = (1 - u) ** 4;
        q.push(A / (A + B)), p.push(B / (A + B));
    }
    const dm = new Float64Array(cells), mFace = new Float64Array(cells + 1);
    for (let k = 0; k < cells; k++) dm[k] = M * (q[k + 1] <= 0.5 ? q[k + 1] - q[k] : q[k] >= 0.5 ? p[k] - p[k + 1] : 1 - q[k] - p[k + 1]);
    for (let k = 0; k <= cells; k++) mFace[k] = q[k] <= 0.5 ? M * q[k] : M - M * p[k];
    // unknowns of block k: ln ρ of cell k, ln r of its outer face
    const y = new Float64Array(2 * cells), R0 = 1.3 * R;
    for (let k = 0; k < cells; k++) y[2 * k] = Math.log(3 * M / (4 * Math.PI * R0 ** 3)), y[2 * k + 1] = Math.log(R0 * Math.cbrt(mFace[k + 1] / M));
    const P = new Float64Array(cells);
    const residual = (y, F) => {
        for (let k = 0; k < cells; k++) P[k] = K * Math.exp((1 + 1 / n) * y[2 * k]);
        for (let k = 0; k < cells; k++) {
            const inner = k > 0 ? Math.exp(3 * y[2 * k - 1]) : 0, r = Math.exp(y[2 * k + 1]);
            F[2 * k] = 3 * y[2 * k + 1] - Math.log(inner + 3 * dm[k] / (4 * Math.PI * Math.exp(y[2 * k])));
            // hydrostatic equilibrium between the cells k and k + 1, or over the outer half of the last cell up to P = 0
            const above = k < cells - 1 ? P[k + 1] + G * mFace[k + 1] * (dm[k] + dm[k + 1]) / 2 / (4 * Math.PI * r ** 4) : G * M * dm[k] / (8 * Math.PI * r ** 4);
            F[2 * k + 1] = Math.log(P[k]) - Math.log(above);
        }
    };
    const { iterations } = newton({ y, nb: cells, nv: 2, residual, step: () => 1e-7, scale: () => 1, tolerance: 1e-11 });
    return { iterations, R: Math.exp(y[2 * cells - 1]), rhoc: Math.exp(y[0]), rhocExact: rhoc, Rexact: R };
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    console.log('Lane–Emden by RK4, step 0.001: computed (relative error)');
    for (const [n, reference] of exact) {
        const solution = laneEmden(n), cells = [`n = ${n}`.padEnd(8)];
        if (reference.theta) {
            let worst = 0;
            for (let i = 1; i < solution.xi.length; i++) worst = Math.max(worst, Math.abs(solution.theta[i] - reference.theta(solution.xi[i])));
            cells.push(`max |θ − θexact| = ${worst.toExponential(1)} up to ξ = ${solution.xi.at(-1).toFixed(2)}`);
        }
        if (solution.surface) cells.push(
            `ξ₁ = ${solution.surface.xi.toFixed(6)} (${relative(solution.surface.xi, reference.xi1)})`,
            `−ξ₁²θ'(ξ₁) = ${solution.mass.toFixed(6)} (${relative(solution.mass, reference.mass)})`,
            `ρc/ρ̄ = ${solution.densityContrast.toFixed(4)} (${relative(solution.densityContrast, reference.xi1 ** 3 / (3 * reference.mass))})`);
        console.log(cells.join('   '));
    }

    console.log('\nHenyey solver from a uniform sphere: relative errors of R and ρc, and their order of convergence');
    for (const n of [1, 1.5]) for (const cells of [100, 200, 400, 800]) {
        const run = henyey(n, cells), last = henyey.last?.[n];
        const eR = Math.abs(run.R / run.Rexact - 1), eRho = Math.abs(run.rhoc / run.rhocExact - 1);
        const order = last ? `   order ${Math.log2(last.eR / eR).toFixed(2)}, ${Math.log2(last.eRho / eRho).toFixed(2)}` : '';
        console.log(`n = ${n}`.padEnd(8) + `${cells} cells: ${run.iterations} iterations, R ${eR.toExponential(2)}, ρc ${eRho.toExponential(2)}${order}`);
        (henyey.last ??= {})[n] = { eR, eRho };
    }
}
