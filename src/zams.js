import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createPhysics } from './physics.js';
import { report, zoneText } from './report.js';
import { describe, toutZAMS, zams } from './star.js';

// Stage 1: a zero-age main sequence, stars of uniform composition in hydrostatic and thermal equilibrium, over a range of masses.
// The star nearest 1 Msun starts from a polytrope, every next one from its neighbor by homology.

const config = JSON.parse(readFileSync(process.argv[2] ?? 'config.json', 'utf8'));
const { cells = 800, profiles = [], runsPath = './runs/' } = config, { from = 0.3, to = 30, count = 41 } = config.masses ?? {};
const physics = createPhysics(config), { X, Z, eos, opacity, convection, alpha } = physics.settings;

const grid = Array.from({ length: count }, (_, i) => +(from * (to / from) ** (i / (count - 1))).toPrecision(4));
const masses = [...new Set([...grid, ...profiles])].sort((x, y) => x - y);
const start = masses.reduce((best, M) => Math.abs(Math.log(M)) < Math.abs(Math.log(best)) ? M : best);

const stamp = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-');
const dir = join(runsPath, stamp);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'config.json'), JSON.stringify(config, null, 4));

const results = new Map(), shown = new Map(), started = performance.now();
const run = (M, neighbor) => {
    const time = performance.now(), { model, iterations } = zams(M, physics, { cells, from: neighbor });
    const { summary, cell, face } = describe(model);
    Object.assign(summary, { M, iterations, milliseconds: Math.round(performance.now() - time) });
    results.set(M, { model, summary });
    if (profiles.includes(M)) {
        shown.set(M, { summary, cell, face });
        writeFileSync(join(dir, `profile-${M}.json`), JSON.stringify({ summary, cell, face }));
    }
    return model;
};
let model = run(start, null);
for (const M of masses.filter(M => M > start)) model = run(M, model);
model = results.get(start).model;
for (const M of masses.filter(M => M < start).reverse()) model = run(M, model);

const seconds = (performance.now() - started) / 1000, summaries = masses.map(M => ({ ...results.get(M).summary, tout: toutZAMS(M) }));
writeFileSync(join(dir, 'zams.json'), JSON.stringify(summaries, null, 1));
writeFileSync(join(dir, 'report.html'), report({ config, settings: physics.settings, summaries, profiles: shown, seconds }));

const pad = (x, n) => String(x).padStart(n);
console.log(`ZAMS, X = ${X}, Z = ${Z}, eos ${eos}, opacity ${opacity}, convection ${convection}${convection === 'mlt' ? ` α = ${alpha}` : ''}, ${cells} cells → ${dir}`);
console.log('  M/Msun  R/Rsun (Tout)     L/Lsun   (Tout)    Teff   Tc,MK     ρc     βc   CNO  iter   ms  convective zones');
for (const s of summaries) console.log(pad(s.M, 8), pad(s.R.toPrecision(3), 7), pad(`(${s.tout.R.toPrecision(3)})`, 7), pad(s.L.toPrecision(3), 10),
    pad(`(${s.tout.L.toPrecision(3)})`, 9), pad(Math.round(s.Teff), 7), pad((s.Tc / 1e6).toFixed(2), 7), pad(s.rhoc.toPrecision(3), 6),
    pad(s.betac.toFixed(3), 6), pad(s.cno.toFixed(2), 5), pad(s.iterations, 5), pad(s.milliseconds, 4), ' ' + zoneText(s));
