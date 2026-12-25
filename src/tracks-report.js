import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chart, escape, format, logTicks, power } from './charts.js';
import { figure, legend, mass, page, physicsText, timeText } from './report.js';
import { readTracks } from './runs.js';

// The page of a run of tracks: the HR diagram of the tracks, isochrones, the main-sequence lifetimes against Hurley et al.
// (2000), the Kippenhahn diagrams of some masses and the table of all

// main-sequence lifetime by the fits of Hurley, Pols & Tout (2000, §5.1) to the models of Pols et al. (1998), which overshoot
// their convective cores a little; Z = 0.02 only, in years
export const hurleyMS = M => {
    const bgb = (1593.890 + 2706.708 * M ** 4 + 146.6143 * M ** 5.5 + M ** 7) / (0.04141960 * M ** 2 + 0.3426349 * M ** 7);
    const hook = Math.max(0.5, 1 - 0.01 * Math.max(19.49814 / M ** 4.903830, 0.05212154 + 1.312179 / M ** 0.8073972));
    return Math.max(hook, 0.95) * bgb * 1e6;
};

// the star of each track at the age t (years): log L and log Teff linear in age between its models, the phase of the earlier one;
// tracks that ended earlier are left out
export const isochrone = (tracks, t) => tracks.flatMap(({ M, history }) => {
    if (history.at(-1).age < t) return [];
    const i = Math.max(0, history.findIndex(h => h.age >= t) - 1), a = history[i], b = history[i + 1] ?? a;
    const w = b.age > a.age ? (t - a.age) / (b.age - a.age) : 0, mix = key => Math.exp((1 - w) * Math.log(a[key]) + w * Math.log(b[key]));
    return [{ M, L: mix('L'), Teff: mix('Teff'), Xc: a.Xc + w * (b.Xc - a.Xc), phase: a.phase }];
});

// the initial–final mass relation of Cummings et al. (2018, eqs. 4–6, from MIST ages): the white dwarfs of open clusters against the
// masses of their progenitors, Msun, for 0.83–7.2 Msun
export const cummings = Mi => Mi < 2.85 ? 0.080 * Mi + 0.489 : Mi < 3.60 ? 0.187 * Mi + 0.184 : 0.107 * Mi + 0.471;

export const ageText = t => t === 0 ? 'ZAMS' : t >= 1e9 ? `${+(t / 1e9).toPrecision(3)} Gyr` : t >= 1e6 ? `${+(t / 1e6).toPrecision(3)} Myr`
    : t >= 1e3 ? `${+(t / 1e3).toPrecision(3)} kyr` : `${+t.toPrecision(3)} yr`;
const temperatureText = T => `${Math.round(T).toLocaleString('en-US')} K`;

// the main sequence of a track: where the center ran out of hydrogen, if it did
export const lifetime = track => track.history.find(h => h.Xc < 1e-4)?.age ?? null;

const ends = { hydrogen: 'hydrogen out', 'helium flash': 'helium flash', helium: 'helium out', 'AGB tip': 'tip of the AGB', 'white dwarf': 'white dwarf', carbon: 'carbon ignites', maxAge: 'age limit', maxSteps: 'step limit', maxHours: 'time limit', stopped: 'stopped', 'under way': 'under way', failed: 'Newton failed' };

// the cooling ages of white dwarfs of 0.525–0.609 Msun from Z = 0.01 progenitors (Renedo et al. 2010, table 2, without phase
// separation), from the hottest point at high luminosity: [log L/L☉, years]
export const renedo = [[-2, 0.17e9], [-3, 0.80e9], [-4, 4.1e9]];

// post-AGB models burning hydrogen, of Miller Bertolami (2016, tables 2 and 3, Z = 0.02): [initial mass, final mass (Msun),
// τ_tr from the end of the AGB (an envelope of 1% of the star) to log Teff = 3.85, τ_cross from there to the hottest point (years)]
export const millerBertolami = [[1, 0.5281, 9.14e3, 24.9e3], [1.25, 0.5615, 4.09e3, 5.97e3], [1.5, 0.5760, 3.39e3, 4.49e3],
    [2, 0.5804, 2.27e3, 1.99e3], [3, 0.6573, 1.21e3, 378], [4, 0.8328, 587, 49.9]];

// the envelope a star threw off (see evolve), Msun, if it did get rid of it
export const threw = ({ thrown, history }) => thrown && history.at(-1).envelope < thrown.envelope / 10 ? thrown.envelope : null;

// the mass a track leaves: as a white dwarf, all of it; at the tip of the asymptotic giant branch or past it, wherever the track ended
// or is now, the core without its envelope, the white dwarf to be; Msun
export const remnant = t => {
    const h = t.history.at(-1), tip = h.Xc < 1e-4 && h.Yc < 1e-4 && h.etac > 3 && h.envelope < 0.1 * (h.M - h.envelope);
    return t.reason === 'white dwarf' ? h.M : tip ? h.M - h.envelope : null;
};

// Where the cooling of a white dwarf starts, among the models past the asymptotic giant branch: at the hottest one; or, if a late
// helium flash swelled the star back to a giant (R > 1 R☉ at less than half the hottest Teff so far: a born-again star), at the
// hottest after that loop. Also the hottest model before the loop (first) and the coolest of the loop (reborn), if there was one.
// A cooling white dwarf, small, and the wiggles of a crossing, not half as cool, are no loop
export const coolingStart = after => {
    const hottest = list => list.reduce((b, h) => h.Teff > b.Teff ? h : b, list[0]);
    let peak = -Infinity, i0 = -1;
    for (let i = 0; i < after.length && i0 < 0; i++) {
        peak = Math.max(peak, after[i].Teff);
        if (after[i].Teff < 0.5 * peak && after[i].R > 1) i0 = i;
    }
    if (i0 < 0) { const top = hottest(after); return { first: top, reborn: null, start: top }; }
    let i1 = i0;
    while (i1 + 1 < after.length && after[i1 + 1].R > 1) i1++;
    const reborn = after.slice(i0, i1 + 1).reduce((b, h) => h.Teff < b.Teff ? h : b), rest = after.slice(i1 + 1);
    return { first: hottest(after.slice(0, i0)), reborn, start: rest.length ? hottest(rest) : reborn };
};

// how a track leaves the asymptotic giant branch, as Miller Bertolami (2016) times it: from an envelope of 1% of the star to
// log Teff = 3.85 (tr), from there to the hottest point (cross: before a late flash once hot, past one early in the crossing,
// `early`), and the coolest model of a loop back to a giant (reborn)
export const leaving = t => {
    const h = t.history, end = h.findIndex(r => r.Xc < 1e-4 && r.Yc < 1e-4 && r.etac > 3 && r.envelope < 0.01 * r.M);
    const warm = end < 0 ? -1 : h.findIndex((r, i) => i >= end && r.Teff >= 10 ** 3.85);
    if (warm < 0) return null;
    const { first, reborn, start } = coolingStart(h.slice(end).filter(r => r.phase === 'post-AGB' || r.phase === 'white dwarf'));
    const hottest = reborn && first.Teff < 3e4 ? start : first; // a loop early in the crossing, before it got hot, is passed over
    return hottest && { tr: h[warm].age - h[end].age, cross: hottest.age - h[warm].age, hottest, reborn, early: reborn && first.Teff < 3e4 };
};

// the white dwarf of a track: its models from the start of its cooling on, with their cooling age
export const dwarf = t => {
    if (t.reason !== 'white dwarf') return null;
    const after = t.history.filter(h => h.phase === 'post-AGB' || h.phase === 'white dwarf'), { start } = coolingStart(after);
    return after.filter(h => h.age >= start.age).map(h => ({ ...h, cooling: h.age - start.age }));
};

export const tracksReport = ({ settings, wind = {}, tracks, ages, kippenhahn, until = 'hydrogen' }) => {
    const ok = tracks.filter(t => !t.error).sort((a, b) => a.M - b.M), all = ok.flatMap(t => t.history);
    const Ts = all.map(h => h.Teff), Ls = all.map(h => h.L);
    const hrAxes = {
        x: { min: Math.min(...Ts) / 1.1, max: Math.max(...Ts) * 1.35, log: true, reverse: true, format: v => v.toLocaleString('en-US'), label: 'Effective temperature, K' },
        y: { min: Math.min(...Ls) / 2, max: Math.max(...Ls) * 2, log: true, format: v => power(Math.round(Math.log10(v))), label: 'Luminosity, L☉' }
    };
    hrAxes.x.ticks = logTicks(hrAxes.x.min, hrAxes.x.max, [1, 2, 3, 5]), hrAxes.y.ticks = logTicks(hrAxes.y.min, hrAxes.y.max);
    const zamsLine = { name: 'ZAMS', slot: 'ref', points: ok.map(t => [t.history[0].Teff, t.history[0].L]) };
    const labeled = ok.filter(t => [0.6, 0.8, 1, 1.5, 2, 3, 5, 10, 20, 30].some(M => Math.abs(M - t.M) < 1e-6));

    const turnoffs = ok.map(t => t.history.find(h => h.Xc < 1e-4)).filter(Boolean), tips = ok.filter(remnant).map(t => t.history.at(-1));
    const hr = chart({
        width: 720, height: 560, label: 'Evolutionary tracks in the Hertzsprung–Russell diagram', ...hrAxes,
        series: [zamsLine, ...ok.map(t => ({ name: mass(t.M), slot: 1, points: t.history.map(h => [h.Teff, h.L]) })),
            { name: 'end of the main sequence', slot: 'ref', dots: true, dotsOnly: true, points: turnoffs.map(h => [h.Teff, h.L]) },
            { name: 'the end: tip of the asymptotic giant branch or past it', slot: 'ref', dots: true, dotsOnly: true, points: tips.map(h => [h.Teff, h.L]) }],
        labels: labeled.map(t => ({ x: t.history[0].Teff, y: t.history[0].L, text: mass(t.M), dx: -10, dy: 14, anchor: 'end' })),
        hover: {
            points: ok.flatMap(t => t.history.filter((_, i) => i % 3 === 0 || i === t.history.length - 1).map(h => ({
                x: h.Teff, y: h.L, rows: [[null, mass(t.M), ageText(h.age)], [null, h.phase ?? '', ''], [1, `${format(h.L)} L☉`, 'L'], [1, temperatureText(h.Teff), 'Teff'], [1, `${format(h.R)} R☉`, 'R'], [1, h.Xc > 1e-4 ? format(h.Xc) : format(h.Yc ?? 0), h.Xc > 1e-4 ? 'central X' : 'central Y']]
            })))
        }
    });

    const steps = ['o1', 'o2', 'o3', 'o4', 'o5'], lines = ages.map((t, i) => ({ t, points: isochrone(ok, t), slot: steps[Math.round(i * (steps.length - 1) / Math.max(1, ages.length - 1))] }));
    // the stars that shine as they burn are joined; those that have left the giants are dots: whole giant branches lie between
    const gone = p => p.phase === 'post-AGB' || p.phase === 'white dwarf', joined = lines.map(l => ({ ...l, points: l.points.filter(p => !gone(p)) })).filter(l => l.points.length > 1);
    const iso = chart({
        width: 720, height: 520, label: 'Isochrones', ...hrAxes,
        series: [zamsLine, ...joined.map(l => ({ name: ageText(l.t), slot: l.slot, points: l.points.map(p => [p.Teff, p.L]) })),
            ...lines.map(l => ({ name: `${ageText(l.t)}, past the giants`, slot: l.slot, dots: true, dotsOnly: true, points: l.points.filter(gone).map(p => [p.Teff, p.L]) }))],
        labels: joined.map(l => ({ x: l.points.at(-1).Teff, y: l.points.at(-1).L, text: ageText(l.t), dx: 10, dy: -6 })),
        hover: { points: lines.flatMap(l => l.points.map(p => ({ x: p.Teff, y: p.L, rows: [[l.slot, ageText(l.t), ''], [null, mass(p.M), p.phase ?? ''], [null, `${format(p.L)} L☉`, 'L'], [null, temperatureText(p.Teff), 'Teff'], [null, format(p.Xc), 'central X']] }))) }
    });

    // lifetimes against Hurley et al.
    const done = ok.filter(lifetime), Ms = ok.map(t => t.M), lifetimes = done.map(lifetime);
    const fine = Array.from({ length: 120 }, (_, i) => Ms[0] * (Ms.at(-1) / Ms[0]) ** (i / 119)), solar = Math.abs(settings.Z - 0.02) < 1e-9;
    const tAll = [...lifetimes, ...(solar ? fine.map(hurleyMS) : [])];
    const life = chart({
        width: 720, height: 440, left: 86, label: 'Main-sequence lifetime by mass',
        x: { min: Ms[0] / 1.15, max: Ms.at(-1) * 1.15, log: true, ticks: logTicks(Ms[0], Ms.at(-1), [1, 2, 5]), format: v => String(v), label: 'Mass, M☉' },
        y: { min: Math.min(...tAll) / 2, max: Math.max(...tAll) * 2, log: true, ticks: logTicks(Math.min(...tAll) / 2, Math.max(...tAll) * 2), format: v => ageText(v), label: 'Main-sequence lifetime' },
        series: [...(solar ? [{ name: 'Hurley et al. 2000', slot: 'ref', points: fine.map(M => [M, hurleyMS(M)]) }] : []), { name: 'this model', slot: 1, dots: true, points: done.map(t => [t.M, lifetime(t)]) }],
        hover: { columns: done.map(t => ({ x: t.M, rows: [[null, mass(t.M), ''], [1, ageText(lifetime(t)), 'this model'], ...(solar ? [['ref', ageText(hurleyMS(t.M)), 'Hurley et al.']] : [])] })) }
    });

    // Kippenhahn diagrams: convective zones (gray) by the time left until the end of the track, on a log scale, so that the short
    // late phases get room beside the long main sequence; a track that goes on past the asymptotic giant branch is drawn until it
    // leaves it, as the billion years of its white dwarf would squeeze all the giants into a sliver
    const kipp = kippenhahn.map(M => ok.find(t => Math.abs(t.M - M) < 1e-6)).filter(Boolean).map(t => {
        const full = t.history, lastGiant = full.findLastIndex(a => a.phase === 'asymptotic giant'), cut = lastGiant > 0 && lastGiant < full.length - 1;
        const h = cut ? full.slice(0, lastGiant + 1) : full, end = h.at(-1).age, last = Math.max(h.at(-1).dt, 1), left = a => Math.log10(end - a.age + last);
        const x0 = left(h[0]), x1 = left(h.at(-1)), ticks = [];
        for (let e = Math.ceil(x1); e <= Math.floor(x0); e++) ticks.push(e);
        // a column of bands about a pixel wide from each model on: thousands of steps of a red giant would draw bands too thin to show
        const columns = [];
        for (let i = 0, j; i < h.length - 1; i = j) {
            for (j = i + 1; j < h.length - 1 && left(h[i]) - left(h[j]) < (x0 - x1) / 300; j++);
            columns.push([h[i], h[j]]);
        }
        const Ma = a => a.M ?? t.M; // the mass of the star at each model, which its wind takes away, Msun
        const bands = columns.flatMap(([a, b]) => a.zones.map(([q0, q1]) => ({ x0: left(a), x1: left(b), y0: q0 * Ma(a), y1: Math.max(q1, q0 + 2e-3) * Ma(a), kind: 'zone' })));
        const svg = chart({
            width: 380, height: 280, label: `Kippenhahn diagram of a ${mass(t.M)} star`,
            x: { min: x1, max: x0, reverse: true, ticks, format: v => power(v), label: 'Time left, years' },
            y: { min: 0, max: t.M, ticks: niceTicks(t.M), format: v => String(v), label: 'Mass coordinate m, M☉' },
            bands, series: [
                { name: 'mass of the star', slot: 'ref', points: h.map(a => [left(a), Ma(a)]) },
                { name: 'helium core', slot: 2, points: h.map(a => [left(a), (a.heliumCore ?? a.burntCore) * Ma(a)]) },
                { name: 'carbon-oxygen core', slot: 4, points: h.map(a => [left(a), (a.carbonCore ?? 0) * Ma(a)]) },
                { name: '90% of L', slot: 3, points: h.map(a => [left(a), a.burning[1] * Ma(a)]) }],
            hover: { columns: columns.map(([a]) => ({ x: left(a), rows: [[null, ageText(a.age), a.phase ?? ''], ['ref', `${format(Ma(a))} M☉`, 'mass'], [null, `${format(a.L)} L☉`, 'L'], [2, format((a.heliumCore ?? a.burntCore) * Ma(a)), 'helium core, M☉'], [4, format((a.carbonCore ?? 0) * Ma(a)), 'carbon-oxygen core, M☉'], [3, format(a.burning[1] * Ma(a)), '90% of L inside, M☉'], ['zone', a.zones.map(z => z.map(q => format(q * Ma(a))).join('–')).join(', ') || 'none', 'convective, M☉']] })) }
        });
        return `<div class="panel"><h3>${mass(t.M)}</h3><p>${ageText(end)} until ${cut ? 'it leaves the asymptotic giant branch' : ends[t.reason] ?? t.reason}</p>${svg}</div>`;
    });

    // the masses left at the tip of the asymptotic giant branch against the white dwarfs of open clusters
    const finals = ok.filter(remnant), hi = Math.max(7.2, ...finals.map(t => t.M));
    const ifmr = finals.length ? chart({
        width: 720, height: 380, label: 'Initial–final mass relation',
        x: { min: 0, max: Math.ceil(hi), ticks: niceTicks(Math.ceil(hi)), format: v => String(v), label: 'Initial mass, M☉' },
        y: { min: 0.4, max: 1.4, ticks: [0.4, 0.6, 0.8, 1, 1.2, 1.4], format: v => String(v), label: 'Final mass, M☉' },
        series: [{ name: 'Cummings et al. 2018', slot: 'ref', points: Array.from({ length: 64 }, (_, i) => 0.83 + i * (7.2 - 0.83) / 63).map(M => [M, cummings(M)]) },
            { name: 'Miller Bertolami 2016', slot: 'ref', dots: true, dotsOnly: true, points: millerBertolami.map(([Mi, Mf]) => [Mi, Mf]) },
            { name: 'this model', slot: 1, dots: true, dotsOnly: true, points: finals.map(t => [t.M, remnant(t)]) }],
        hover: { columns: finals.map(t => ({ x: t.M, rows: [[null, mass(t.M), ''], [1, `${format(remnant(t))} M☉`, t.reason === 'white dwarf' ? 'the white dwarf' : 'the core without its envelope'], ['ref', `${format(cummings(t.M))} M☉`, 'Cummings et al.'],
            ...millerBertolami.filter(([Mi]) => Mi === t.M).map(([, Mf]) => ['ref', `${format(Mf)} M☉`, 'Miller Bertolami'])] })) }
    }) : '';

    // leaving the asymptotic giant branch: the times of the crossing against the models of Miller Bertolami (2016)
    const left = ok.map(t => ({ t, l: leaving(t) })).filter(({ l }) => l), years = v => v == null ? '–' : v > 0 ? ageText(v) : '0';
    const crossing = left.length ? `<div class="scroll"><table><thead><tr><th>M, M☉</th><th>final M, M☉</th><th>MB</th><th>to 7080 K</th><th>MB</th><th>7080 K to the hottest</th><th>MB</th><th>hottest, K</th><th>L there, L☉</th><th class="text">late flash</th></tr></thead><tbody>${left.map(({ t, l }) => {
        const theirs = millerBertolami.find(([Mi]) => Mi === t.M);
        return `<tr><td>${format(t.M)}</td><td>${format(t.history.at(-1).M)}</td><td>${theirs ? format(theirs[1]) : '–'}</td><td>${years(l.tr)}</td><td>${years(theirs?.[2])}</td><td>${years(l.cross)}</td><td>${years(theirs?.[3])}</td><td>${Math.round(l.hottest.Teff).toLocaleString('en-US')}</td><td>${format(l.hottest.L)}</td><td class="text">${l.reborn ? `back to ${Math.round(l.reborn.Teff).toLocaleString('en-US')} K` : 'none'}</td></tr>`;
    }).join('')}</tbody></table></div>` : '';

    // white dwarfs cooling: L by the time from the hottest point after the asymptotic giant branch, against Renedo et al.
    const dwarfs = ok.map(t => ({ t, d: dwarf(t) })).filter(({ d }) => d && d.length > 2);
    const shades = ['o1', 'o2', 'o3', 'o4', 'o5'], shade = i => shades[Math.round(i * (shades.length - 1) / Math.max(1, dwarfs.length - 1))];
    const coolL = dwarfs.flatMap(({ d }) => d.map(h => h.L)), coolT = dwarfs.flatMap(({ d }) => d.map(h => h.cooling)).filter(x => x > 0);
    const cooling = dwarfs.length ? (() => {
        const lMin = Math.min(...coolL) / 2, lMax = Math.max(...coolL) * 2, tMin = Math.max(10, Math.min(...coolT)), tMax = Math.max(...coolT) * 2;
        return chart({
            width: 720, height: 420, label: 'White dwarf cooling',
            x: { min: tMin, max: tMax, log: true, ticks: logTicks(tMin, tMax), format: v => power(Math.round(Math.log10(v))), label: 'Time since the hottest point, years' },
            y: { min: lMin, max: lMax, log: true, ticks: logTicks(lMin, lMax), format: v => power(Math.round(Math.log10(v))), label: 'Luminosity, L☉' },
            series: [...dwarfs.map(({ t, d }, i) => ({ name: mass(t.M), slot: shade(i), points: d.filter(h => h.cooling >= tMin).map(h => [h.cooling, h.L]) })),
                { name: 'Renedo et al. 2010', slot: 'ref', dots: true, dotsOnly: true, points: renedo.filter(([lg, t]) => 10 ** lg >= lMin && t <= tMax).map(([lg, t]) => [t, 10 ** lg]) }],
            hover: { points: dwarfs.flatMap(({ t, d }, i) => d.filter((h, j) => h.cooling >= tMin && (j % 3 === 0 || j === d.length - 1)).map(h => ({
                x: h.cooling, y: h.L, rows: [[shade(i), mass(t.M), ageText(h.cooling)], [null, h.phase, ''], [null, `${format(h.L)} L☉`, 'L'], [null, temperatureText(h.Teff), 'Teff'], [null, `${format(h.R * 6.957e5 / 6371)} R⊕`, 'R']]
            }))) }
        });
    })() : '';

    const rows = ok.map(t => {
        const a = t.history[0], b = t.history.at(-1), life = lifetime(t), hurley = solar ? hurleyMS(t.M) : null;
        return `<tr><td>${format(t.M)}</td><td>${life ? ageText(life) : `> ${ageText(b.age)}`}</td><td class="muted">${hurley ? ageText(hurley) : '–'}</td><td>${life && hurley ? format(life / hurley) : '–'}</td>`
            + `<td class="text">${ends[t.reason] ?? t.reason}${threw(t) ? `; its last ${format(threw(t))} M☉ of envelope thrown off` : ''}</td><td>${ageText(b.age)}</td><td>${format(a.L)} → ${format(b.L)}</td><td>${Math.round(a.Teff).toLocaleString('en-US')} → ${Math.round(b.Teff).toLocaleString('en-US')}</td><td>${format(a.R)} → ${format(b.R)}</td>`
            + `<td>${b.heliumCore !== undefined ? format(b.heliumCore * (b.M ?? t.M)) : '–'}</td><td>${format(b.M ?? t.M)}</td><td>${remnant(t) ? format(remnant(t)) : '–'}</td><td>${t.steps}</td><td>${t.seconds.toFixed(1)}</td></tr>`;
    }).join('');
    const failed = tracks.filter(t => t.error).map(t => `${mass(t.M)}: ${escape(t.error)}`).join('; ');
    const table = `<div class="scroll"><table><thead><tr><th>M, M☉</th><th>main sequence</th><th>Hurley et al.</th><th>ratio</th><th class="text">end</th><th>at</th><th>L, L☉</th><th>T<sub>eff</sub>, K</th><th>R, R☉</th><th>helium core, M☉</th><th>M, M☉</th><th>left, M☉</th><th>steps</th><th>s</th></tr></thead><tbody>${rows}</tbody></table></div>`;

    const body = [
        `<header><h1>Stellar evolution</h1><p>${ok.length} stars of ${mass(ok[0].M)}–${mass(ok.at(-1).M)}, X = ${settings.X}, Z = ${settings.Z}, from the zero-age main sequence ${{ hydrogen: 'until the center runs out of hydrogen', helium: 'until helium ignites in a degenerate core (the helium flash) or the center runs out of helium', agb: 'through the helium flash and the burning of helium to the tip of the asymptotic giant branch, where the wind has left an envelope of a tenth of the core', dwarf: 'through the helium flash, the burning of helium and the asymptotic giant branch, as the star leaves it and burns out, to a white dwarf of 10⁻³ L☉, or to carbon ignition' }[until] ?? `until ${until}`}, or ${ageText(Math.max(...ok.map(t => t.history.at(-1).age)))}; ${timeText(tracks.reduce((sum, t) => sum + (t.seconds ?? 0), 0))} of computing, a thread a star.${wind.reimers || wind.blocker ? ` Cool stars lose mass by winds (Reimers η = ${wind.reimers}, Blöcker η = ${wind.blocker} on the asymptotic giant branch).` : ''} Every step a star burns, convection mixes its convective zones, and its structure adjusts, the shells giving off or taking up heat as they contract or expand.</p><p>Physics: ${escape(physicsText(settings))}.${failed ? ` Failed: ${failed}.` : ''}</p></header>`,
        figure('Tracks', 'Each line is a star from its zero-age main sequence (gray line); gray dots mark where its center runs out of hydrogen and where the track ends, at the tip of the asymptotic giant branch or past it. On the main sequence low-mass stars brighten slowly at about the same temperature; massive ones swell and cool, and make a hook to the left at its end, as the whole star contracts once the convective core runs low on hydrogen. Then hydrogen burns in a shell around a helium core, the envelope swells into a red giant, until helium ignites in the core: in a flash below about 2 M☉, after which the star shrinks to the red clump. When the core runs out of helium, helium burns in a shell as well, and the star climbs the asymptotic giant branch, its zigzags the thermal pulses of that shell, until its wind has blown the envelope away. Then it crosses to the hot side at a nearly constant luminosity, the nucleus of a planetary nebula, and turns down to cool as a white dwarf; a last flash of its helium shell may swell it back to a giant on the way (a born-again loop).', hr),
        figure('Isochrones', 'Stars of one age along the tracks: the main sequence of a cluster, its turnoff at the stars just running out of hydrogen, the giants of the masses just above and, as dots, the white dwarfs of those above them. From the turnoff, the age of a cluster is read.', legend(joined.map(l => [`line ${l.slot}`, ageText(l.t)])) + iso),
        figure('Lifetime', `Time on the main sequence. ${solar ? 'The gray curve is the fit of Hurley et al. (2000) to the models of Pols et al. (1998), whose convective cores overshoot as well (δov = 0.12 in their prescription).' : ''}`, legend([['line s1', 'this model'], ...(solar ? [['line ref', 'Hurley et al. 2000']] : [])]) + life),
        figure('Kippenhahn diagrams', 'Inside each star by the time left until the end of its track (or until it leaves the asymptotic giant branch), on a log scale: gray where it convects, by the mass coordinate. The gray line is the mass of the star, which its wind takes away; orange bounds the core without hydrogen, yellow the core without helium, green encloses 90% of the luminosity. On the main sequence a low-mass star burns hydrogen in a radiative core, a massive one in a convective core that shrinks as it burns; then the burning moves to a shell, and the envelope of a red giant convects down to it. A helium flash drives a convective zone off center; on the asymptotic giant branch each thermal pulse does so in the thin layer between the two shells.',
            legend([['zone', 'convective'], ['line ref', 'mass of the star'], ['line s2', 'helium core'], ['line s4', 'carbon-oxygen core'], ['line s3', '90% of L produced inside']]) + `<div class="panels">${kipp.join('')}</div>`),
        ...(ifmr ? [figure('Masses left', 'What the stars leave: their white dwarfs, or, where a track ends at the tip of the asymptotic giant branch or soon after, the core without its envelope, the white dwarf to be; against those of open clusters, whose progenitors are dated by the ages of their clusters (Cummings et al. 2018, with the ages of MIST models), and against the models of Miller Bertolami (2016) of Z = 0.02 (gray dots). The mass a star leaves depends on how long its wind lets its core grow on the asymptotic giant branch.', legend([['line s1', 'this model'], ['line ref', 'Cummings et al. 2018'], ['dot', 'Miller Bertolami 2016']]) + ifmr)] : []),
        ...(crossing ? [figure('Leaving the AGB', 'Once the wind has left an envelope of 1% of the star, it leaves the asymptotic giant branch: it heats at a nearly constant luminosity as its hydrogen shell eats the envelope from below, and above some 30 000 K it lights up the gas it blew away, a planetary nebula, until its burning dies out at the hottest point. The times from the end of the branch to 7080 K (log Teff = 3.85) and from there to the hottest point (before a late flash), against the models of Miller Bertolami (2016, Z = 0.02; MB) of the same initial mass; the less massive the core, the slower.', crossing)] : []),
        ...(cooling ? [figure('White dwarfs', 'Once its burning shells die out, the star cools as a white dwarf: first fast, through the neutrinos of its hot core, then by its light alone, its electrons degenerate and its ions a liquid. L by the time from the hottest point after the asymptotic giant branch (after a late helium flash, from the hottest point once the star is back from the giant it became again), against the cooling ages of Renedo et al. (2010, table 2: 0.525–0.609 M☉ from progenitors of Z = 0.01, gray dots).', legend([...dwarfs.map(({ t }, i) => [`line ${shade(i)}`, `${mass(t.M)} → ${mass(remnant(t))}`]), ['dot', 'Renedo et al. 2010']]) + cooling)] : []),
        figure('All tracks', 'Main-sequence lifetime against the fits of Hurley et al. (2000); how and when the track ends; values at the zero-age main sequence → at the end; the mass of the helium core, of the star, and of what is left without the envelope at the tip of the asymptotic giant branch.', table)
    ].join('');
    return page('Evolutionary tracks', body);
};

// about five round ticks from 0 to max
const niceTicks = max => {
    const raw = max / 5, unit = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(s => s * unit).find(s => s >= raw);
    return Array.from({ length: Math.floor(max / step + 1e-9) + 1 }, (_, i) => +(i * step).toPrecision(6));
};

// the page (report.html) and the isochrones (isochrones.json) of a run from its files, ended or under way; returns its tracks
export const writeReport = dir => {
    const config = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')), { X = 0.7, Z = 0.02, eos = 'saha', opacity = 'tables', convection = 'mlt', alpha = 1.66, overshoot = 0, nitrogen } = config;
    const { isochrones: ages = [1e7, 1e8, 1e9, 4.57e9, 1e10], kippenhahn = [1, 1.5, 5, 20], until = 'helium' } = config.tracks ?? {}, tracks = readTracks(dir);
    if (!tracks.some(t => !t.error)) return console.log(`${dir}: no star has written its history yet`), tracks;
    writeFileSync(join(dir, 'isochrones.json'), JSON.stringify(ages.map(age => ({ age, stars: isochrone(tracks.filter(t => !t.error), age) })), null, 1));
    writeFileSync(join(dir, 'report.html'), tracksReport({ settings: { X, Z, eos, opacity, convection, alpha, overshoot, nitrogen }, wind: config.wind ?? {}, tracks, ages, kippenhahn, until }));
    return tracks;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) writeReport(process.argv[2]);
