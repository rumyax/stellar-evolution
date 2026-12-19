import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { runAll } from './pool.js';
import { ageText, hurleyMS, isochrone, tracksReport } from './tracks-report.js';

// Tracks for a set of masses, each from its zero-age main sequence as far as `until` (see evolution.evolve: the tip of the
// asymptotic giant branch, the helium flash or the end of helium burning, the end of hydrogen burning), evolved side by side on
// worker threads; then isochrones, lifetimes, Kippenhahn diagrams and the masses left

const config = JSON.parse(readFileSync(process.argv[2] ?? 'config.json', 'utf8'));
const { X = 0.7, Z = 0.02, eos = 'saha', opacity = 'tables', convection = 'mlt', alpha = 2, overshoot = 0, runsPath = './runs/' } = config;
const { reimers = 0, blocker = 0 } = config.wind ?? {};
const {
    masses = [0.6, 0.8, 1, 1.5, 2, 3, 5, 10, 20, 30], cells = 600, maxAge = 2e10, until = 'helium', threads = availableParallelism(),
    isochrones = [1e7, 1e8, 1e9, 4.57e9, 1e10], kippenhahn = [1, 1.5, 5, 20]
} = config.tracks ?? {};
const settings = { X, Z, eos, opacity, convection, alpha, overshoot };

const stamp = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-');
const dir = join(runsPath, `${stamp}-tracks`);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'config.json'), JSON.stringify(config, null, 4));

console.log(`${masses.length} tracks, X = ${X}, Z = ${Z}, ${cells} cells, ${threads} threads → ${dir}`);
const started = performance.now();
const tracks = await runAll(masses.map(M => ({ M, physics: settings, options: { cells, maxAge, until, reimers, blocker } })), threads, (t, done, total) => console.log(
    `${String(done).padStart(3)}/${total} ${String(t.M).padStart(5)} Msun: ${t.error ? `failed, ${t.error}` : `${t.reason} at ${ageText(t.history.at(-1).age)}, ${t.steps} steps, L ${t.history.at(-1).L.toPrecision(3)}, M ${t.history.at(-1).M.toFixed(3)} Msun, helium core ${(t.history.at(-1).heliumCore * t.history.at(-1).M).toFixed(3)} Msun`}, ${t.seconds.toFixed(1)} s`));
const seconds = (performance.now() - started) / 1000;

writeFileSync(join(dir, 'tracks.json'), JSON.stringify(tracks.map(({ M, reason, steps, failures, seconds, error, history }) => ({ M, reason, steps, failures, seconds, error, history }))));
for (const t of tracks.filter(t => !t.error)) writeFileSync(join(dir, `end-${t.M}.json`), JSON.stringify(t.profiles.at(-1)));
writeFileSync(join(dir, 'isochrones.json'), JSON.stringify(isochrones.map(age => ({ age, stars: isochrone(tracks.filter(t => !t.error), age) })), null, 1));
writeFileSync(join(dir, 'report.html'), tracksReport({ settings, wind: { reimers, blocker }, tracks, ages: isochrones, kippenhahn, seconds, threads, until }));

console.log(`done in ${seconds.toFixed(0)} s`);
console.log('  M/Msun   main sequence   Hurley et al.   ratio');
for (const t of tracks.filter(t => !t.error && t.history.some(h => h.Xc < 1e-4)).sort((a, b) => a.M - b.M)) {
    const ours = t.history.find(h => h.Xc < 1e-4).age, theirs = Math.abs(Z - 0.02) < 1e-9 ? hurleyMS(t.M) : NaN;
    console.log(String(t.M).padStart(8), ageText(ours).padStart(15), (theirs ? ageText(theirs) : '–').padStart(15), (ours / theirs).toFixed(2).padStart(7));
}
