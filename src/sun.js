import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runAll } from './pool.js';
import { sunReport } from './sun-report.js';

// The solar model: a 1 Msun star must reach L☉ and R☉ at the age of the Sun. Its initial helium Y₀ and its mixing length α are
// not known otherwise, so they are found by Newton's method: each iteration evolves three stars side by side, at (Y₀, α) and
// at each one nudged, for the derivatives of ln L and ln R. Metals follow Z/X of the surface of the Sun (Grevesse & Noels 1993,
// the mixture of the opacity tables), which without diffusion keeps its initial value.

const config = JSON.parse(readFileSync(process.argv[2] ?? 'config.json', 'utf8'));
const { eos = 'saha', opacity = 'tables', overshoot = 0, runsPath = './runs/' } = config;
const { reimers = 0, blocker = 0 } = config.wind ?? {};
const { age = 4.57e9, ZX = 0.0245, cells = 600, Y0: Ystart = 0.27, alpha: alphaStart = 2, tolerance = 1e-4, maxIterations = 8,
    profiles = [0, 2e9, 4.57e9, 6e9, 8e9], until = 'agb' } = config.sun ?? {};

const stamp = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-');
const dir = join(runsPath, `${stamp}-sun`);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'config.json'), JSON.stringify(config, null, 4));

const settings = (Y0, alpha) => {
    const X = (1 - Y0) / (1 + ZX);
    return { X, Z: ZX * X, eos, opacity, convection: 'mlt', alpha, overshoot };
};
// ln L and ln R of the star at the age of the Sun, for each (Y₀, α)
const misfits = async points => (await runAll(points.map(([Y0, alpha]) => ({ M: 1, physics: settings(Y0, alpha), options: { cells, maxAge: age / 1, profiles: [age] } })), 3))
    .map(run => {
        if (run.error || !run.profiles.length) throw new Error(`the star did not reach ${age / 1e9} Gyr: ${run.error ?? run.reason}`);
        const { L, R } = run.profiles[0].summary;
        return [Math.log(L), Math.log(R)];
    });

const started = performance.now(), iterations = [];
let Y0 = Ystart, alpha = alphaStart;
console.log(`solar calibration: L☉ and R☉ at ${age / 1e9} Gyr, Z/X = ${ZX}, ${cells} cells → ${dir}`);
for (let i = 1; i <= maxIterations; i++) {
    const dY = 0.005, dA = 0.05, [f, fY, fA] = await misfits([[Y0, alpha], [Y0 + dY, alpha], [Y0, alpha + dA]]);
    iterations.push({ Y0, alpha, L: Math.exp(f[0]), R: Math.exp(f[1]) });
    console.log(`${i}: Y0 = ${Y0.toFixed(5)}, α = ${alpha.toFixed(4)} → L = ${Math.exp(f[0]).toFixed(5)} L☉, R = ${Math.exp(f[1]).toFixed(5)} R☉`);
    if (Math.abs(f[0]) < tolerance && Math.abs(f[1]) < tolerance) break;
    // the Jacobian of (ln L, ln R) by (Y₀, α), and the step that zeroes both
    const a = (fY[0] - f[0]) / dY, b = (fA[0] - f[0]) / dA, c = (fY[1] - f[1]) / dY, d = (fA[1] - f[1]) / dA, det = a * d - b * c;
    const stepY = (-f[0] * d + f[1] * b) / det, stepA = (-a * f[1] + c * f[0]) / det;
    Y0 += Math.max(-0.03, Math.min(0.03, stepY)), alpha += Math.max(-0.5, Math.min(0.5, stepA));
}

// the calibrated Sun from its zero-age main sequence on, by default to the tip of its asymptotic giant branch
const physics = settings(Y0, alpha);
const [sun] = await runAll([{ M: 1, physics, options: { cells, maxAge: 2e10, profiles, until, reimers, blocker } }], 1);
if (sun.error) throw new Error(sun.error);
const seconds = (performance.now() - started) / 1000;
writeFileSync(join(dir, 'sun.json'), JSON.stringify({ Y0, alpha, physics, iterations, history: sun.history, reason: sun.reason }));
for (const p of sun.profiles) writeFileSync(join(dir, `profile-${p.last ? 'end' : +(p.age / 1e9).toFixed(3)}.json`), JSON.stringify(p));
writeFileSync(join(dir, 'report.html'), sunReport({ Y0, alpha, physics, ZX, age, iterations, sun, seconds }));

const now = sun.profiles.find(p => Math.abs(p.age - age) < 1e3)?.summary;
console.log(`done in ${seconds.toFixed(0)} s: Y0 = ${Y0.toFixed(4)}, Z0 = ${physics.Z.toFixed(5)}, α = ${alpha.toFixed(3)}`);
if (now) console.log(`at ${age / 1e9} Gyr: L = ${now.L.toFixed(4)}, R = ${now.R.toFixed(4)}, Teff = ${now.Teff.toFixed(0)} K, Tc = ${(now.Tc / 1e6).toFixed(2)} MK, ρc = ${now.rhoc.toFixed(1)}, Xc = ${now.Xc.toFixed(3)}, base of the convective zone ${now.zones.at(-1).r[0].toFixed(4)} R`);
const tams = sun.history.find(h => h.Xc < 1e-4), end = sun.history.at(-1);
if (tams) console.log(`main sequence: ${(tams.age / 1e9).toFixed(2)} Gyr`);
console.log(`end: ${sun.reason} at ${(end.age / 1e9).toFixed(3)} Gyr, L = ${end.L.toFixed(0)} L☉, R = ${end.R.toFixed(0)} R☉ (${(end.R / 215.03).toFixed(2)} AU), Teff = ${end.Teff.toFixed(0)} K, M = ${end.M.toFixed(3)} M☉ of which the core ${(end.M - end.envelope).toFixed(3)} M☉`);
