import { readSun, readTracks } from './runs.js';
import { timeText } from './report.js';
import { ageText, dwarf, leaving, lifetime, remnant, threw } from './tracks-report.js';

// Runs side by side, `npm run compare -- runs/<a> runs/<b> ...`, of tracks (every mass that more than one of them has) or of the Sun:
// how and when each star ended, its time on the main sequence, the mass it left (its core, if it stopped on the way), how it left the
// asymptotic giant branch — the time from an envelope of 1% to 7080 K, from there to its hottest point, and the late helium flash —
// and how long its white dwarf took to cool to 10⁻² and 10⁻³ L☉; the steps it took, those that failed, and its time. For what the
// numbers mean, and against what they are held, see the report of each run

const dirs = process.argv.slice(2);
if (dirs.length < 2) { console.error('npm run compare -- runs/<a> runs/<b> ...'); process.exit(1); }
const digits = (x, n = 3) => x == null || !Number.isFinite(x) ? '–' : String(+x.toPrecision(n)), kelvin = T => `${(T / 1000).toFixed(1)} kK`;

const brief = t => {
    if (t.error) return [t.error.slice(0, 40)];
    const end = t.history.at(-1), out = leaving(t), white = dwarf(t), at = L => { const h = white?.find(h => h.L <= L); return h ? ageText(h.cooling) : '–'; };
    const late = t.history.findLast(h => h.phase === 'asymptotic giant');
    return [threw(t) ? `${t.reason}, ${digits(threw(t))} Msun thrown off` : t.reason, ageText(end.age), lifetime(t) ? ageText(lifetime(t)) : '–', digits(end.L), Math.round(end.Teff).toLocaleString('en-US'), digits(remnant(t) ?? (late ? late.M - late.envelope : null), 4),
        out ? ageText(out.tr) : '–', out ? ageText(out.cross) : '–', out ? kelvin(out.hottest.Teff) : '–', out?.reborn ? `back to ${kelvin(out.reborn.Teff)}${out.early ? ', early' : ''}` : '–',
        at(1e-2), at(1e-3), t.steps ?? t.history.length - 1, t.failures ?? '–', t.seconds ? timeText(t.seconds) : '–'].map(String);
};
const head = ['Msun', 'run', 'end', 'at', 'main seq.', 'L, L☉', 'Teff, K', 'left, Msun', 'to 7080 K', 'to hottest', 'hottest', 'late flash', '→ 10⁻² L☉', '→ 10⁻³ L☉', 'steps', 'failed', 'time'];

const runs = dirs.map(dir => {
    const tracks = dir.replace(/\/+$/, '').endsWith('-sun') ? [{ ...readSun(dir), M: 'Sun' }] : readTracks(dir);
    return new Map(tracks.map(t => [String(t.M), t]));
});
dirs.forEach((dir, i) => console.log(`${String.fromCharCode(97 + i)}: ${dir}`));
const masses = [...new Set(runs.flatMap(run => [...run.keys()]))].filter(M => runs.filter(run => run.has(M)).length > 1).sort((a, b) => a - b);
const rows = [head, ...masses.flatMap(M => runs.flatMap((run, i) => run.has(M) ? [[M, String.fromCharCode(97 + i), ...brief(run.get(M))]] : []))];
const widths = head.map((_, n) => Math.max(...rows.map(row => (row[n] ?? '').length)));
rows.forEach((row, n) => console.log(`${n && row[0] !== rows[n - 1][0] ? '\n' : ''}${row.map((cell, i) => i < 3 ? cell.padEnd(widths[i]) : cell.padStart(widths[i])).join('  ')}`));
