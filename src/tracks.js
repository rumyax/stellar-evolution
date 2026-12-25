import { existsSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { runAll } from './pool.js';
import { newRun, oldRun } from './runs.js';
import { ageText, hurleyMS, threw, writeReport } from './tracks-report.js';

// Tracks for a set of masses, each from its zero-age main sequence as far as `until` (see evolution.evolve: the end of hydrogen
// burning, the helium flash or the end of helium burning, the tip of the asymptotic giant branch, a white dwarf), evolved side by
// side on worker threads; then isochrones, lifetimes, Kippenhahn diagrams and the masses left. `npm run tracks [-- config.json]`.
// Every star writes its files as it goes (runs.js): a run stopped by whatever cause goes on where it was with
// `npm run tracks -- --resume runs/<start>-tracks`, and one stopped by a limit with a higher one (--max-steps, --max-hours; also
// --threads for this time). `node src/tracks-report.js runs/<start>-tracks` draws the page at any time

const { values: flags, positionals } = parseArgs({ allowPositionals: true, options: Object.fromEntries(['resume', 'max-steps', 'max-hours', 'threads'].map(name => [name, { type: 'string' }])) });
const config = JSON.parse(readFileSync(flags.resume ? join(flags.resume, 'config.json') : positionals[0] ?? 'config.json', 'utf8'));
const { X = 0.7, Z = 0.02, eos = 'saha', opacity = 'tables', convection = 'mlt', alpha = 1.66, overshoot = 0, nitrogen, runsPath = './runs/' } = config;
const { reimers = 0, blocker = 0 } = config.wind ?? {}, { masses = [0.6, 0.8, 1, 1.5, 2, 3, 5, 10, 20, 30], cells = 600, maxAge = 2e10, until = 'helium', profiles = [] } = config.tracks ?? {};
const threads = +(flags.threads ?? config.tracks?.threads ?? availableParallelism());
const maxSteps = +(flags['max-steps'] ?? config.tracks?.maxSteps ?? 50000), maxHours = +(flags['max-hours'] ?? config.tracks?.maxHours ?? Infinity);

// carried on, a run leaves the tracks that have ended as they are, but for those that failed with an error or at a limit now higher
const dir = flags.resume ? oldRun(flags.resume) : newRun(runsPath, 'tracks', config);
const ended = M => {
    const file = join(dir, `track-${M}.json`);
    if (!existsSync(file)) return false;
    const { reason, error, steps } = JSON.parse(readFileSync(file, 'utf8'));
    return !(error || reason === 'maxHours' || reason === 'maxSteps' && steps < maxSteps);
};
const left = masses.filter(M => !ended(M)), started = performance.now();
console.log(`${left.length}${flags.resume ? ` of ${masses.length}` : ''} tracks, X = ${X}, Z = ${Z}, ${cells} cells, ${threads} threads → ${dir}`);
const physics = { X, Z, eos, opacity, convection, alpha, overshoot, nitrogen }, options = { cells, maxAge, maxSteps, maxHours, until, reimers, blocker, profiles };
await runAll(left.map(M => ({ M, physics, options, save: { dir, name: `-${M}` } })), threads, ({ M, reason, error, steps, thrown, seconds, last }, done, total) => {
    const end = error ? `failed, ${error}`
        : `${reason} at ${ageText(last.age)}, ${steps} steps, L ${last.L.toPrecision(3)}, M ${last.M.toFixed(3)} Msun, helium core ${(last.heliumCore * last.M).toFixed(3)} Msun${threw({ thrown, history: [last] }) ? `, its last ${thrown.envelope.toPrecision(2)} Msun of envelope thrown off` : ''}`;
    console.log(`${String(done).padStart(3)}/${total} ${String(M).padStart(5)} Msun: ${end}, ${seconds.toFixed(1)} s`);
});

const tracks = writeReport(dir);
console.log(`done in ${((performance.now() - started) / 1000).toFixed(0)} s`);
console.log('  M/Msun   main sequence   Hurley et al.   ratio');
for (const t of tracks.filter(t => !t.error && t.history.some(h => h.Xc < 1e-4)).sort((a, b) => a.M - b.M)) {
    const ours = t.history.find(h => h.Xc < 1e-4).age, theirs = Math.abs(Z - 0.02) < 1e-9 ? hurleyMS(t.M) : NaN;
    console.log(String(t.M).padStart(8), ageText(ours).padStart(15), (theirs ? ageText(theirs) : '–').padStart(15), (ours / theirs).toFixed(2).padStart(7));
}
