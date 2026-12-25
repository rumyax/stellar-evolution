import { G } from './constants.js';

// The mesh: cells k = 0..N−1 of mass dm[k] between faces k and k + 1, face 0 at the center and face N at the photosphere. It is
// Lagrangian, each cell keeps its matter, except above the burning shells of an asymptotic giant and of what becomes of it, where
// it floats (see regrid). A model keeps ln ρ, ln T and the composition of its cells (X, C, O and CN) and ln r and L of its faces
// (lnR[0] = −∞, L[0] = 0); in an evolution also the heat its cells owe and the rate at which they last paid it (owed and gave, see
// star.solve), which go with the matter. Near the surface the cells hold some 10⁻¹² of the mass, so masses are summed from both ends, and positions are
// told by s = ln(m_inside / m_above), which spreads out the center and the surface alike.

export const faceMasses = (dm, M) => {
    const N = dm.length, inside = new Float64Array(N + 1), above = new Float64Array(N + 1), m = new Float64Array(N + 1);
    for (let k = 0; k < N; k++) inside[k + 1] = inside[k] + dm[k];
    for (let k = N - 1; k >= 0; k--) above[k] = above[k + 1] + dm[k];
    for (let k = 0; k <= N; k++) m[k] = inside[k] <= M / 2 ? inside[k] : M - above[k];
    return { inside, above, m };
};

// masses of the cells between faces given by their mass inside and above
export const cellMasses = (inside, above, M) => Float64Array.from({ length: inside.length - 1 }, (_, j) =>
    inside[j + 1] <= M / 2 ? inside[j + 1] - inside[j] : inside[j] >= M / 2 ? above[j] - above[j + 1] : M / 2 - inside[j] + M / 2 - above[j + 1]);

// s of the cell centers (by mass)
const centers = (dm, inside, above) => Float64Array.from(dm, (d, k) => Math.log((inside[k] + d / 2) / (above[k + 1] + d / 2)));

// index i of a sorted array with xs[i] ≤ x < xs[i + 1], searched from a hint that only grows
const seek = (xs, x, i) => {
    while (i < xs.length - 2 && xs[i + 1] <= x) i++;
    return i;
};

// The model moved onto a new mesh of `cells` cells, which share out equally the variation of ln P, ln T, ln ρ, r / R, m / M,
// L / L_surface, X and C + O, each counted over the whole star as one (the composition only once it varies); the variables are
// interpolated linearly in s, near the center as r³ ∝ m and L ∝ m, near the surface linearly in the mass above, up to the
// photosphere; X, C, O and CN are remapped by mass, so each species is kept
export const remesh = (model, wanted) => {
    let cells = wanted;
    const { M, physics, dm, lnRho, lnT, lnR, L, X, C, O, CN } = model, N = dm.length, { inside, above } = faceMasses(dm, M);
    const R = Math.exp(lnR[N]), Ls = L[N], ph = physics.photosphere(M, R, Ls, X[N - 1]);
    const lnP = Float64Array.from(dm, (_, k) => Math.log(physics.pressure(Math.exp(lnRho[k]), Math.exp(lnT[k]), X[k], C[k], O[k])));
    const metals = Float64Array.from(C, (x, k) => x + O[k]); // carbon and oxygen made by burning helium
    const criteria = [lnP, lnT, lnRho, X, metals].map((v, i) => {
        const f = new Float64Array(N + 1);
        f[0] = v[0], f[N] = i < 3 ? Math.log([ph.P, ph.T, ph.rho][i]) : v[N - 1];
        for (let k = 1; k < N; k++) {
            const w = dm[k] / (dm[k - 1] + dm[k]);
            f[k] = w * v[k - 1] + (1 - w) * v[k];
        }
        return f;
    });
    criteria.push(Float64Array.from(lnR, x => Math.exp(x) / R), Float64Array.from(inside, x => x / M), Float64Array.from(L, x => x / Ls));
    const totals = criteria.map(f => f.reduce((sum, x, k) => k ? sum + Math.abs(x - f[k - 1]) : 0, 0));
    for (const i of [4, 3]) if (totals[i] < 1e-4) criteria.splice(i, 1), totals.splice(i, 1); // composition once it varies
    // the weight of each old cell, capped at 4 new cells, so that a jump in composition (the edge of a convective core) does not
    // draw ever more cells into ever smaller ones from one remesh to the next
    const weights = Float64Array.from(dm, (_, k) => criteria.reduce((sum, f, i) => sum + Math.abs(f[k + 1] - f[k]) / totals[i], 0));
    for (let pass = 0; pass < 3; pass++) {
        const cap = 4 * weights.reduce((a, b) => a + b, 0) / cells;
        for (let k = 0; k < N; k++) weights[k] = Math.min(weights[k], cap);
    }
    const W = new Float64Array(N + 1);
    for (let k = 0; k < N; k++) W[k + 1] = W[k] + weights[k];

    let newInside = new Float64Array(cells + 1), newAbove = new Float64Array(cells + 1);
    newAbove[0] = M, newInside[cells] = M;
    for (let j = 1, k = 0; j < cells; j++) {
        const target = j * W[N] / cells;
        while (W[k + 1] < target) k++;
        const f = (target - W[k]) / (W[k + 1] - W[k]);
        if (k === 0) newInside[j] = f * inside[1], newAbove[j] = M - newInside[j];
        else if (k === N - 1) newAbove[j] = (1 - f) * above[N - 1], newInside[j] = M - newAbove[j];
        else {
            const s = (1 - f) * Math.log(inside[k] / above[k]) + f * Math.log(inside[k + 1] / above[k + 1]);
            newInside[j] = M / (1 + Math.exp(-s)), newAbove[j] = M / (1 + Math.exp(s));
        }
    }
    // faces closer than 10⁻⁵ in s to the one before are dropped: smaller cells would be lost in the rounding of the masses
    const kept = [0];
    for (let j = 1; j < cells; j++) if (Math.log(newInside[j] / newAbove[j]) - (kept.length > 1 ? Math.log(newInside[kept.at(-1)] / newAbove[kept.at(-1)]) : -Infinity) >= 1e-5) kept.push(j);
    kept.push(cells);
    if (kept.length < cells + 1) {
        const a = Float64Array.from(kept, j => newInside[j]), b = Float64Array.from(kept, j => newAbove[j]);
        newInside = a, newAbove = b, cells = kept.length - 1;
    }
    const newDm = cellMasses(newInside, newAbove, M);

    // cells: ln ρ and ln T linear in s, flat inside the first old center, linear in the mass above beyond the last one
    const sOld = centers(dm, inside, above), sNew = centers(newDm, newInside, newAbove);
    const newLnRho = new Float64Array(cells), newLnT = new Float64Array(cells), lastAbove = dm[N - 1] / 2;
    for (let j = 0, i = 0; j < cells; j++) {
        if (sNew[j] <= sOld[0]) newLnRho[j] = lnRho[0], newLnT[j] = lnT[0];
        else if (sNew[j] >= sOld[N - 1]) {
            const f = (newAbove[j + 1] + newDm[j] / 2) / lastAbove;
            newLnRho[j] = Math.log(ph.rho + f * (Math.exp(lnRho[N - 1]) - ph.rho));
            newLnT[j] = Math.log(ph.T + f * (Math.exp(lnT[N - 1]) - ph.T));
        } else {
            i = seek(sOld, sNew[j], i);
            const f = (sNew[j] - sOld[i]) / (sOld[i + 1] - sOld[i]);
            newLnRho[j] = lnRho[i] + f * (lnRho[i + 1] - lnRho[i]);
            newLnT[j] = lnT[i] + f * (lnT[i + 1] - lnT[i]);
        }
    }
    // faces: ln r and L linear in s between the old faces 1..N−1
    const sFaces = Float64Array.from(inside, (x, k) => Math.log(x / above[k]));
    const newLnR = new Float64Array(cells + 1), newL = new Float64Array(cells + 1);
    newLnR[0] = -Infinity, newLnR[cells] = lnR[N], newL[cells] = Ls;
    for (let j = 1, i = 1; j < cells; j++) {
        if (newInside[j] <= inside[1]) {
            const f = newInside[j] / inside[1];
            newLnR[j] = lnR[1] + Math.log(f) / 3, newL[j] = L[1] * f;
        } else if (newAbove[j] <= above[N - 1]) {
            const f = newAbove[j] / above[N - 1];
            newLnR[j] = Math.log(R + f * (Math.exp(lnR[N - 1]) - R)), newL[j] = Ls + f * (L[N - 1] - Ls);
        } else {
            const s = Math.log(newInside[j] / newAbove[j]);
            i = seek(sFaces, s, i);
            const f = (s - sFaces[i]) / (sFaces[i + 1] - sFaces[i]);
            newLnR[j] = lnR[i] + f * (lnR[i + 1] - lnR[i]), newL[j] = L[i] + f * (L[i + 1] - L[i]);
        }
    }
    // the composition: the mass of each species between the new faces, counted from the center in the inner half and from the
    // surface in the outer
    const cellOf = test => { // the last cell i with test(i) true, test true for a prefix of the cells
        let lo = 0, hi = N - 1;
        while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (test(mid)) lo = mid; else hi = mid - 1; }
        return lo;
    };
    const remap = V => {
        const fromCenter = new Float64Array(N + 1), fromSurface = new Float64Array(N + 1);
        for (let k = 0; k < N; k++) fromCenter[k + 1] = fromCenter[k] + V[k] * dm[k];
        for (let k = N - 1; k >= 0; k--) fromSurface[k] = fromSurface[k + 1] + V[k] * dm[k];
        const inner = m => { const i = cellOf(i => inside[i] <= m); return fromCenter[i] + V[i] * (m - inside[i]); };
        const outer = m => { const i = cellOf(i => above[i] >= m); return fromSurface[i + 1] + V[i] * (m - above[i + 1]); };
        return Float64Array.from(newDm, (d, j) => (newInside[j + 1] <= M / 2 ? inner(newInside[j + 1]) - inner(newInside[j])
            : newInside[j] >= M / 2 ? outer(newAbove[j]) - outer(newAbove[j + 1])
                : inner(M / 2) - inner(newInside[j]) + outer(M / 2) - outer(newAbove[j + 1])) / d);
    };
    return {
        M, physics, dm: newDm, lnRho: newLnRho, lnT: newLnT, lnR: newLnR, L: newL, X: remap(X), C: remap(C), O: remap(O), CN: remap(CN),
        ...model.owed ? { owed: remap(model.owed), gave: newDm.map(() => NaN) } : {}
    };
};

// The weight of each cell in the mesh: how much ln P, ln T, ln ρ, X, C + O, r / R, m / M, L / L_surface and ln κ vary across it,
// each counted over the whole star as one (the composition only once it varies). With it come ln P of the cells and the
// photosphere
const weigh = model => {
    const { M, physics, dm, lnRho, lnT, lnR, L, X, C, O } = model, N = dm.length, { inside } = faceMasses(dm, M);
    const R = Math.exp(lnR[N]), Ls = L[N], ph = physics.photosphere(M, R, Ls, X[N - 1]);
    const lnP = Float64Array.from(dm, (_, k) => Math.log(physics.pressure(Math.exp(lnRho[k]), Math.exp(lnT[k]), X[k], C[k], O[k])));
    const metals = Float64Array.from(C, (x, k) => x + O[k]);
    const lnKappa = Float64Array.from(dm, (_, k) => Math.log(physics.opacity(Math.exp(lnRho[k]), Math.exp(lnT[k]), X[k], C[k], O[k])));
    const criteria = [lnP, lnT, lnRho, X, metals].map((v, i) => {
        const f = new Float64Array(N + 1);
        f[0] = v[0], f[N] = i < 3 ? Math.log([ph.P, ph.T, ph.rho][i]) : v[N - 1];
        for (let k = 1; k < N; k++) {
            const w = dm[k] / (dm[k - 1] + dm[k]);
            f[k] = w * v[k - 1] + (1 - w) * v[k];
        }
        return f;
    });
    // and ln κ: the opacity peak of hydrogen ionization in a thin envelope needs its own cells
    criteria.push(Float64Array.from(lnR, x => Math.exp(x) / R), Float64Array.from(inside, x => x / M), Float64Array.from(L, x => x / Ls),
        Float64Array.from({ length: N + 1 }, (_, k) => k === 0 ? lnKappa[0] : k === N ? lnKappa[N - 1] : (dm[k] * lnKappa[k - 1] + dm[k - 1] * lnKappa[k]) / (dm[k - 1] + dm[k])));
    const totals = criteria.map(f => f.reduce((sum, x, k) => k ? sum + Math.abs(x - f[k - 1]) : 0, 0));
    for (const i of [4, 3]) if (totals[i] < 1e-4) criteria.splice(i, 1), totals.splice(i, 1);
    const weights = Float64Array.from(dm, (_, k) => criteria.reduce((sum, f, i) => sum + Math.abs(f[k + 1] - f[k]) / totals[i], 0));
    return { weights, lnP, ph };
};

// The mesh adjusted in place of being drawn anew, as MESA does: a cell whose weight (as in remesh, and by ln κ) exceeds twice its
// share of `cells` is split in up to four of equal mass, and two neighbors that together weigh less than half a share merge, but
// for the cells below the mass `from` (g) and those from cell `upTo` up; `changed` counts the splits and merges, and the trend of
// the model, if given, goes along (see carried). Every other cell keeps its values to the last bit, so the heat a shell gives off
// (ε_grav) sees no change of state where there was none. Split cells keep the composition of their parent, their ρ and T run
// linearly in mass between the neighbors, r³ and L linearly in mass across the parent; a merged cell gets the density of its
// volume, and the mean T, composition and heat owed by mass.
export const refine = (model, cells, { merge = true, from = 0, upTo = Infinity, trend = null } = {}) => {
    const { M, physics, dm, lnRho, lnT, lnR, L } = model, N = dm.length, { inside, above } = faceMasses(dm, M), { weights } = weigh(model);
    const share = weights.reduce((a, b) => a + b, 0) / cells, r3 = Float64Array.from(lnR, x => Math.exp(3 * x));
    const out = { dm: [], lnRho: [], lnT: [], r3: [0], L: [0] }, parents = [];
    let changed = 0;
    for (let k = 0; k < N; k++) {
        const s = Math.log((inside[k] + dm[k] / 2) / (above[k + 1] + dm[k] / 2));
        const held = inside[k] < from || k >= upTo;
        if (merge && !held && k + 1 < Math.min(N, upTo) && weights[k] + weights[k + 1] < 0.5 * share && Math.abs(s) < 30) {
            const mass = dm[k] + dm[k + 1], volume = 4 * Math.PI / 3 * (r3[k + 2] - r3[k]);
            out.dm.push(mass), out.lnRho.push(Math.log(mass / volume)), out.lnT.push(Math.log((Math.exp(lnT[k]) * dm[k] + Math.exp(lnT[k + 1]) * dm[k + 1]) / mass));
            out.r3.push(r3[k + 2]), out.L.push(L[k + 2]), parents.push([k, k + 1, 1]);
            k++, changed++;
            continue;
        }
        // split only cells wider than 4·10⁻⁵ in s, while the mesh stays under 4 times its share of cells (the thermal pulses leave
        // steps of composition that keep cells, and the steep fall of the density above the shells at the tip of the asymptotic
        // giant branch and the ionization zone of a thin envelope need more): a jump in composition sits on a face, so splitting
        // never moves it, and its neighbors would be split again every step
        const wide = !(k > 0 && k < N - 1) || Math.log(inside[k + 1] / above[k + 1]) - Math.log(inside[k] / above[k]) > 4e-5;
        const parts = !held && weights[k] > 2 * share && wide && out.dm.length + (N - k) < 4 * cells ? Math.min(4, Math.ceil(weights[k] / share)) : 1;
        if (parts > 1) changed++;
        for (let j = 0; j < parts; j++) {
            const f1 = (j + 1) / parts, f = (j + 0.5) / parts;
            let rho = lnRho[k], T = lnT[k];
            if (parts > 1) { // linear in mass between the centers of the neighbors around the point, by the masses of the cells (the
                // masses from the center cannot tell apart the cells of 10⁻¹⁸ of the star at the surface of a white dwarf)
                const below = f < 0.5, lo = below ? Math.max(k - 1, 0) : k, hi = below ? k : Math.min(k + 1, N - 1);
                const w = hi > lo ? (below ? dm[lo] / 2 + f * dm[k] : (f - 0.5) * dm[k]) / ((dm[lo] + dm[hi]) / 2) : 0;
                rho = lnRho[lo] + w * (lnRho[hi] - lnRho[lo]), T = lnT[lo] + w * (lnT[hi] - lnT[lo]);
            }
            out.dm.push(dm[k] / parts), out.lnRho.push(rho), out.lnT.push(T), out.r3.push(r3[k] + f1 * (r3[k + 1] - r3[k])), out.L.push(L[k] + f1 * (L[k + 1] - L[k])), parents.push([k, k, f1]);
        }
    }
    const n = out.dm.length, lnRout = Float64Array.from(out.r3, x => Math.log(x) / 3);
    lnRout[n] = lnR[N]; // the photosphere exactly
    if (!changed) return { ...model, changed, trend };
    return {
        M, physics, dm: Float64Array.from(out.dm), lnRho: Float64Array.from(out.lnRho), lnT: Float64Array.from(out.lnT), lnR: lnRout, L: Float64Array.from(out.L),
        ...matterOf(model, parents), trend: carried(trend, parents), changed
    };
};

// What the matter of a model brings along onto a mesh made of its own: its composition, the heat it owes and the rate at which it
// last paid it; a cell made of two takes their mean by mass. `parents` tells of each new cell its first and its last old cell, and how
// far through the last one its outer face lies
const matterOf = (model, parents) => Object.fromEntries(['X', 'C', 'O', 'CN', 'owed', 'gave'].filter(key => model[key]).map(key => {
    const V = model[key], { dm } = model;
    return [key, Float64Array.from(parents, ([a, b]) => a === b ? V[a] : (V[a] * dm[a] + V[b] * dm[b]) / (dm[a] + dm[b]))];
}));

// The trend of a model, what the variables of its cells and faces changed by over its last step, on such a mesh
const carried = (trend, parents) => trend && {
    cells: parents.length, dt: trend.dt,
    ...Object.fromEntries(['lnRho', 'lnT', 'lnDm'].filter(key => trend[key]).map(key => [key, Float64Array.from(parents, ([a, b]) => (trend[key][a] + trend[key][b]) / 2)])),
    ...Object.fromEntries(['lnR', 'L'].map(key => [key, Float64Array.from({ length: parents.length + 1 }, (_, i) => {
        if (i === 0) return trend[key][0];
        const [, b, f] = parents[i - 1];
        return f === 1 ? trend[key][b + 1] : (1 - f) * trend[key][b] + f * trend[key][b + 1];
    })]))
};

// How much ln P falls across cell k: its weight on the area of its faces, over its pressure
export const fallAcross = ({ m, dm, lnR, lnP }, k) => G * m[k + 1] * dm[k] / (4 * Math.PI * Math.exp(2 * (lnR[k] + lnR[k + 1]) + lnP[k]));

// The floating mesh. Between the burning shells of a luminous giant and its swollen envelope lies a cliff: over a millionth of
// the mass of the star, ρ falls by orders of magnitude. It stands still, but the matter goes through it, and Lagrangian cells
// would have to fall down it one after the other, each a hundredfold in ρ, which no Newton iteration follows but in steps of
// days. So past the burning of helium the mesh floats above the shells: its cells there hold not a fixed mass but a fixed share
// of the fall of ln P, in which the cliff is no steeper than the rest; their masses come out of the equations, and the matter
// flows through them (see star.solve). The idea is Eggleton's (1971), whose mesh floats through the whole star; here it does only
// where the flow blurs nothing that matters (see evolution.floatingFrom). This is the start of a step on it: the model with its
// cells from cell `from` up split and merged by their weights, as in refine, but along ln P, their masses by hydrostatic
// equilibrium; the trend that goes with them; and what ln P falls by across each, its share. Nothing here has to be exact: it is
// a first guess, and the heat the matter gives off is told from the model before, on its own mesh. With `keep` the cells stay as
// they are
export const regrid = (model, cells, from, trend, keep = false) => {
    const { M, physics, dm, lnRho, lnT, lnR, X, C, O } = model, N = dm.length, { m } = faceMasses(dm, M), { below, above } = bothEnds(dm, from), { weights, lnP, ph } = weigh(model);
    const share = weights.reduce((a, b) => a + b, 0) / cells, fall = Float64Array.from(dm, (_, k) => k < from - 1 ? 0 : fallAcross({ m, dm, lnR, lnP }, k));
    // the new cells: their parents, as in carried; what ln P falls by across each; and how far beyond the center of the first
    // parent, in that fall, its center lies
    const parents = Array.from({ length: from }, (_, k) => [k, k, 1]), shares = new Array(from).fill(0), beyond = new Array(from).fill(0);
    for (let k = from; k < N; k++) {
        if (!keep && k + 1 < N && weights[k] + weights[k + 1] < 0.5 * share) {
            parents.push([k, k + 1, 1]), shares.push(fall[k] + fall[k + 1]), beyond.push(fall[k + 1] / 2);
            k++;
            continue;
        }
        // no cell below 10⁻⁹ of the mass on either side of it: smaller ones would be lost in the rounding of the masses
        const parts = !keep && weights[k] > 2 * share && dm[k] > 1e-9 * Math.min(below[k + 1], above[k]) && parents.length + (N - k) < 4 * cells ? Math.min(4, Math.ceil(weights[k] / share)) : 1;
        for (let j = 0; j < parts; j++) parents.push([k, k, (j + 1) / parts]), shares.push(fall[k] / parts), beyond.push(((j + 0.5) / parts - 0.5) * fall[k]);
    }
    const whole = parents.map(([a, b, f], i) => a === b && f === 1 && (i === 0 || parents[i - 1][0] !== a)); // an old cell as it was
    if (whole.every(Boolean)) return { model, trend, shares };
    const n = parents.length, out = { M, physics, ...Object.fromEntries(['dm', 'lnRho', 'lnT'].map(key => [key, Float64Array.from(parents, ([a]) => model[key][a])])), ...matterOf(model, parents) };
    for (const key of ['lnR', 'L']) out[key] = Float64Array.from({ length: n + 1 }, (_, i) => {
        if (i === 0) return model[key][0];
        const [, b, f] = parents[i - 1];
        return f === 1 ? model[key][b + 1] : (1 - f) * model[key][b] + f * model[key][b + 1];
    });
    for (let i = from, first = from; i < n; i++) if (!whole[i]) {
        const [a, b, f] = parents[i], x = beyond[i], other = x < 0 ? a - 1 : a + 1; // ln T linear in ln P between the centers of the old cells
        const w = Math.abs(x) / (other === N ? fall[a] / 2 : (fall[a] + fall[other]) / 2), P = lnP[a] + w * ((other === N ? Math.log(ph.P) : lnP[other]) - lnP[a]);
        out.lnT[i] = lnT[a] + w * ((other === N ? Math.log(ph.T) : lnT[other]) - lnT[a]);
        out.lnRho[i] = Math.log(physics.density(Math.exp(P), Math.exp(out.lnT[i]), X[a], C[a], O[a], lnRho[a]));
        if (a !== b) out.dm[i] = dm[a] + dm[b];
        else { // equal falls of ln P take masses ∝ r⁴P, those of a cell together its own
            if (parents[i - 1][0] !== a) first = i;
            out.dm[i] = Math.exp(2 * (out.lnR[i] + out.lnR[i + 1]) + P);
            if (f === 1) {
                const sum = out.dm.subarray(first, i + 1).reduce((x, y) => x + y, 0);
                for (let j = first; j <= i; j++) out.dm[j] *= dm[a] / sum;
            }
        }
    }
    return { model: out, trend: carried(trend, parents), shares };
};

// The masses (g) between the face `from` and every face above it, and above every face, each summed from its own end: at the cliff
// the cells hold 10⁻⁸ of the envelope and less, and as differences of the masses above them they would have no digits left
export const bothEnds = (dm, from) => {
    const N = dm.length, below = new Float64Array(N + 1), above = new Float64Array(N + 1);
    for (let k = from; k < N; k++) below[k + 1] = below[k] + dm[k];
    for (let k = N - 1; k >= from; k--) above[k] = above[k + 1] + dm[k];
    return { below, above };
};

// What the matter now in a cell brings along from the cells it was in before, of the masses dm, from cell `from` up; `lost` went
// from the surface since. The function it returns sums value(j), the mean of a quantity a gram in old cell j, over the matter of
// cell k, of some `mass`, of a mesh with the masses `below` and `above` its faces (see bothEnds), the cell shifted outward by the
// mass `shift`. With `smooth`, the quantity runs within an old cell as the parabola with its mean and, on its faces, the values
// between its own and its neighbors', so that the sum has no kinks as the cell floats over the old ones; without, it is even
export const gatherer = (dm, from, lost, smooth) => {
    const last = dm.length - 1, old = bothEnds(dm, from), fromBelow = old.below.map(x => -x), found = []; // found: the old cell where the bottom of each cell lay
    const between = (j, a, b) => (dm[j + 1] * a + dm[j] * b) / (dm[j] + dm[j + 1]); // on the face of old cells j and j + 1
    return (k, { below, above }, mass, value, shift = 0) => {
        // both ways of counting fall outward
        const deep = below[k + 1] < above[k + 1], faces = deep ? fromBelow : old.above, bottom = (deep ? -below[k] : above[k] + lost) - shift, top = bottom - mass;
        let j = Math.min(found[k] ?? k, last), sum = 0;
        while (j > from && faces[j] < bottom) j--;
        while (j < last && faces[j + 1] >= bottom) j++;
        found[k] = j;
        for (;; j++) {
            const size = dm[j], end = j === last || top >= faces[j + 1], mean = value(j);
            const t0 = Math.max(0, (faces[j] - bottom) / size), t1 = end ? Math.min(1, (faces[j] - top) / size) : 1; // the part of the old cell, from its bottom up
            if (!smooth || t0 === 0 && t1 === 1) sum += (t1 - t0) * size * mean;
            else {
                const left = j > from ? between(j - 1, value(j - 1), mean) : mean, right = j < last ? between(j, mean, value(j + 1)) : mean, bend = 6 * mean - 3 * (left + right);
                const upTo = t => t * (left + t * ((right - left + bend) / 2 - t * bend / 3));
                sum += (upTo(t1) - upTo(t0)) * size;
            }
            if (end) return sum;
        }
    };
};

// The model with the mass dM (g) blown off its envelope, every cell above the mass m0 (g, from the center) losing the same share
// of its mass and keeping its state and composition: the envelope thins as a whole, and whatever lies below it stays as it was
export const shed = (model, dM, m0) => {
    const { M, dm } = model, { inside } = faceMasses(dm, M);
    let envelope = 0;
    for (let k = 0; k < dm.length; k++) if (inside[k] >= m0) envelope += dm[k];
    const keep = 1 - dM / envelope;
    return { ...model, M: M - dM, dm: Float64Array.from(dm, (d, k) => inside[k] >= m0 ? d * keep : d) };
};
