import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Rosseland mean opacities from tables: OPAL (Iglesias & Rogers 1996, GN93hz) above log T = 3.75 and Ferguson et al. (2005, with
// molecules and grains) below log T = 4.5, both for the metals of Grevesse & Noels (1993), both in log κ over log T and
// log R = log ρ − 3 log T₆. For a given Z the two are joined into one table per hydrogen fraction X of the grid, on log T
// even by 0.05, blended linearly in between; κ(ρ, T, X) is bicubic in log T and log R, linear in X.

const dir = new URL('../data/opacity/', import.meta.url).pathname;
export const logRs = Array.from({ length: 19 }, (_, i) => -8 + 0.5 * i);
const step = 0.05, logT0 = 2.7, rows = Math.round((8.7 - logT0) / step) + 1;
const blend = [3.9, 4.1]; // Ferguson below, OPAL above

// OPAL tables: { X, Z, logT: [], values: [[log κ by log R]] }, NaN where a row ends early (beyond the table)
const readOpal = () => {
    const lines = readFileSync(join(dir, 'GN93hz'), 'latin1').split('\n'), tables = [];
    for (let i = 240; i < lines.length; i++) {
        const head = lines[i].match(/^TABLE #\s*\d+.*X=([\d.]+) Y=([\d.]+) Z=([\d.]+)/);
        if (!head) continue;
        const table = { X: +head[1], Z: +head[3], logT: [], values: [] };
        for (let j = i + 6; j < i + 76; j++) {
            const numbers = lines[j].trim().split(/\s+/).map(Number);
            table.logT.push(numbers[0]);
            table.values.push(logRs.map((_, c) => c + 1 < numbers.length && numbers[c + 1] < 9.99 ? numbers[c + 1] : NaN));
        }
        tables.push(table);
    }
    return tables;
};

// Ferguson tables, gn93.<X>.<Z>.tron, log T from 4.5 down
const readFerguson = () => readdirSync(join(dir, 'ferguson-gn93')).filter(f => /^gn93\./.test(f)).map(file => {
    const lines = readFileSync(join(dir, 'ferguson-gn93', file), 'latin1').split('\n');
    const head = lines[0].match(/X=\s*([\d.]+)\s+and\s+Z=\s*([\d.]+)/), table = { X: +head[1], Z: +head[2], logT: [], values: [] };
    for (const line of lines.slice(4)) {
        const numbers = line.trim().split(/\s+/).map(Number);
        if (numbers.length < 20) continue;
        table.logT.unshift(numbers[0]), table.values.unshift(numbers.slice(1, 20));
    }
    return table;
});

// both sets as published, read once
let published = null;
const read = () => published ??= { opal: readOpal(), ferguson: readFerguson() };

// a cubic through four points at uneven x (Lagrange), for resampling the tables onto the even grid
const cubic = (xs, ys, x) => {
    let sum = 0;
    for (let i = 0; i < xs.length; i++) {
        let w = 1;
        for (let j = 0; j < xs.length; j++) if (j !== i) w *= (x - xs[j]) / (xs[i] - xs[j]);
        sum += w * ys[i];
    }
    return sum;
};

// a column of a table, its rows with values as points [log T, log κ], at log T: from the four nearest (two only at the ends), NaN
// outside
const column = (points, logT) => {
    if (!points.length || logT < points[0][0] - 1e-9 || logT > points.at(-1)[0] + 1e-9) return NaN;
    let i = points.findIndex(([t]) => t >= logT - 1e-9);
    if (Math.abs(points[i][0] - logT) < 1e-9) return points[i][1];
    const from = Math.max(0, Math.min(points.length - 4, i - 2)), near = points.slice(from, from + 4);
    return cubic(near.map(p => p[0]), near.map(p => p[1]), logT);
};

// the rows of a table resampled on the even grid; missing values at high log R continued linearly from the last two
const resample = table => {
    const columns = logRs.map((_, c) => table.logT.map((t, i) => [t, table.values[i][c]]).filter(([, v]) => Number.isFinite(v)));
    return Array.from({ length: rows }, (_, r) => {
        const row = columns.map(points => column(points, logT0 + r * step));
        for (let c = 2; c < row.length; c++) if (!Number.isFinite(row[c]) && Number.isFinite(row[c - 1])) row[c] = 2 * row[c - 1] - row[c - 2];
        return row;
    });
};

// the joined tables for the metal fraction Z: one per X that both sets have at the two nearest Z of OPAL, κ itself linear between
// those, as the metals add to it in proportion (its logarithm, taken so at first, made κ 3% too low at the base of the convective
// zone of the Sun)
export const opacityTables = Z => {
    const { opal, ferguson } = read(), same = (a, b) => Math.abs(a - b) < 1e-6;
    const Zs = [...new Set(opal.map(t => t.Z))].sort((a, b) => a - b), hi = Zs.findIndex(z => z >= Z - 1e-9);
    if (Z < 0 || hi < 0) throw new Error(`Z = ${Z} beyond the opacity tables (0..${Zs.at(-1)})`);
    const bracket = same(Zs[hi], Z) ? [Zs[hi]] : [Zs[hi - 1], Zs[hi]];
    const find = (set, X, z) => set.find(t => same(t.X, X) && same(t.Z, z));
    const Xs = [...new Set(opal.map(t => t.X))].sort((a, b) => a - b).filter(X => bracket.every(z => find(opal, X, z) && find(ferguson, X, z)));
    const atZ = (set, X) => {
        const [t0, t1] = bracket.map(z => resample(find(set, X, z)));
        if (!t1) return t0;
        const w = (Z - bracket[0]) / (bracket[1] - bracket[0]);
        return t0.map((row, r) => row.map((v, c) => Math.log10((1 - w) * 10 ** v + w * 10 ** t1[r][c])));
    };
    const grids = Xs.map(X => {
        const high = atZ(opal, X), low = atZ(ferguson, X);
        return high.map((row, r) => {
            const logT = logT0 + r * step, w = Math.min(1, Math.max(0, (logT - blend[0]) / (blend[1] - blend[0])));
            return row.map((v, c) => w === 0 ? low[r][c] : w === 1 ? v : (1 - w) * low[r][c] + w * v);
        });
    });
    return { Z, Xs, grids: grids.map(grid => Float64Array.from(grid.flat())), logT0, step, rows };
};

// Catmull–Rom cubic between p1 and p2 at t ∈ [0, 1]: C¹ across the grid lines
const spline = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));

// κ(ρ, T, X) in cm²/g from the tables of opacityTables(Z); beyond the tables log T and log R are held at their edges
export const tableOpacity = ({ Xs, grids, logT0, step, rows }) => (rho, T, X) => {
    const logT = Math.min(8.7, Math.max(logT0, Math.log10(T))), logR = Math.min(1, Math.max(-8, Math.log10(rho) - 3 * (logT - 6)));
    const ft = (logT - logT0) / step, fr = (logR + 8) / 0.5;
    const it = Math.min(rows - 2, Math.floor(ft)), ir = Math.min(17, Math.floor(fr)), t = ft - it, s = fr - ir;
    const j0 = Math.max(0, ir - 1), j3 = Math.min(18, ir + 2);
    const across = (grid, i) => { const r = 19 * Math.min(rows - 1, Math.max(0, i)); return spline(grid[r + j0], grid[r + ir], grid[r + ir + 1], grid[r + j3], s); };
    const value = grid => spline(across(grid, it - 1), across(grid, it), across(grid, it + 1), across(grid, it + 2), t);
    let hi = 1;
    while (hi < Xs.length - 1 && Xs[hi] < X) hi++;
    const w = Math.min(1, Math.max(0, (X - Xs[hi - 1]) / (Xs[hi] - Xs[hi - 1])));
    return 10 ** (w === 1 ? value(grids[hi]) : w === 0 ? value(grids[hi - 1]) : (1 - w) * value(grids[hi - 1]) + w * value(grids[hi]));
};
