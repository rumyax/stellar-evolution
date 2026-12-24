import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TeffSun } from './constants.js';
import { chart, escape, format, logTicks, power } from './charts.js';
import { figure, legend, page, physicsText, thin, timeText } from './report.js';
import { readSun } from './runs.js';
import { ageText, coolingStart, leaving, millerBertolami, renedo } from './tracks-report.js';

// The page of the solar model: the calibration, the model at the age of the Sun against the Sun itself (helioseismology) and
// the standard solar models, its evolution, its hydrogen profile by age and its structure today

export const sunReport = ({ Y0, alpha, physics, ZX, age, iterations, sun, seconds }) => {
    const profiles = sun.profiles.filter(p => !p.last), now = profiles.find(p => Math.abs(p.age - age) < 1e3) ?? profiles.at(-1), s = now.summary;
    const zams = sun.history[0], envelope = s.zones.find(z => z.r[1] > 0.999), end = sun.history.at(-1), tams = sun.history.find(h => h.Xc < 1e-4);
    const AU = 215.032; // R☉ in an astronomical unit
    const rows = [
        ['Luminosity', `${format(s.L, 5)} L☉`, '1 L☉', 'fitted'],
        ['Radius', `${format(s.R, 5)} R☉`, '1 R☉', 'fitted'],
        ['Effective temperature', `${Math.round(s.Teff)} K`, `${TeffSun} K`, ''],
        ['Base of the convective zone', envelope ? `${format(envelope.r[0], 4)} R☉` : 'none', '0.713 ± 0.001 R☉', 'helioseismology'],
        ['Helium at the surface', format(1 - s.Xs - physics.Z, 4), '0.2485 ± 0.0035', 'helioseismology'],
        ['Initial helium Y₀', format(Y0, 4), '≈ 0.27', 'standard solar models'],
        ['Central temperature', `${format(s.Tc / 1e6, 4)} MK`, '≈ 15.7 MK', 'standard solar models'],
        ['Central density', `${format(s.rhoc, 4)} g/cm³`, '≈ 150 g/cm³', 'standard solar models'],
        ['Central hydrogen', format(s.Xc, 3), '≈ 0.34', 'standard solar models'],
        ['Luminosity at the zero-age main sequence', `${format(zams.L / s.L, 3)} of today`, '≈ 0.70', 'standard solar models'],
        ['Main sequence', tams ? ageText(tams.age) : `> ${ageText(end.age)}`, '≈ 10 Gyr', '']
    ];
    const table = `<table><thead><tr><th class="text">at ${ageText(age)}</th><th>this model</th><th>the Sun</th><th class="text"></th></tr></thead><tbody>${rows.map(([name, ours, theirs, note]) =>
        `<tr><td class="text">${escape(name)}</td><td>${escape(ours)}</td><td>${escape(theirs)}</td><td class="text muted">${escape(note)}</td></tr>`).join('')}</tbody></table>`;

    // the evolution of L, R and Teff against their values today, on the main sequence
    const h = sun.history.filter(a => a.Xc > 1e-4 || a === tams), ends = h.at(-1).age / 1e9, today = { L: s.L, R: s.R, Teff: s.Teff };
    const ratios = h.flatMap(a => [a.L / today.L, a.R / today.R, a.Teff / today.Teff]);
    const evolution = chart({
        width: 720, height: 400, label: 'The Sun on the main sequence',
        x: { min: 0, max: ends, ticks: Array.from({ length: Math.floor(ends) + 1 }, (_, i) => i), format: v => String(v), label: 'Age, Gyr' },
        y: { min: Math.min(...ratios) * 0.95, max: Math.max(...ratios) * 1.05, ticks: [0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2].filter(v => v >= Math.min(...ratios) * 0.95 && v <= Math.max(...ratios) * 1.05), format: v => String(v), label: 'value / value today' },
        bands: [{ x0: age / 1e9 - 0.02, x1: age / 1e9 + 0.02, kind: 'zone' }],
        series: [['L', 1, 'L'], ['R', 2, 'R'], ['Teff', 3, 'Teff']].map(([key, slot]) => ({ name: key, slot, points: h.map(a => [a.age / 1e9, a[key] / today[key]]) })),
        labels: [{ x: age / 1e9, y: Math.min(...ratios) * 0.95, text: 'today', dx: 6, dy: -8 }],
        hover: { columns: h.map(a => ({ x: a.age / 1e9, rows: [[null, ageText(a.age), ''], [1, `${format(a.L)} L☉`, 'L'], [2, `${format(a.R)} R☉`, 'R'], [3, `${Math.round(a.Teff)} K`, 'Teff'], [null, format(a.Xc), 'central X']] })) }
    });

    // hydrogen by mass at some of the saved ages
    const picks = profiles.length <= 5 ? profiles // the first, today, the last, and those nearest the middles between them
        : [...new Set([profiles[0], profiles[Math.round(profiles.indexOf(now) / 2)], now, profiles[Math.round((profiles.indexOf(now) + profiles.length - 1) / 2)], profiles.at(-1)])];
    const hydrogen = chart({
        width: 720, height: 380, label: 'Hydrogen inside the Sun by age',
        x: { min: 0, max: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], format: v => String(v), label: 'Mass coordinate m/M' },
        y: { min: 0, max: 0.8, ticks: [0, 0.2, 0.4, 0.6, 0.8], format: v => String(v), label: 'Hydrogen mass fraction X' },
        series: picks.map((p, i) => ({ name: ageText(p.age), slot: `o${i + 1}`, points: p.cell.map(c => [c.q, c.X]) })),
        labels: picks.map(p => ({ x: 0, y: p.cell[0].X, text: ageText(p.age), dx: 8, dy: 4 })),
        hover: { columns: thin(picks.at(-1).cell.map(c => ({ ...c, r: c.q })), 120).map(c => ({ x: c.q, rows: [[null, `m/M ${format(c.q)}`, ''], ...picks.map((p, i) => [`o${i + 1}`, format((p.cell.find(x => x.q >= c.q) ?? p.cell.at(-1)).X), ageText(p.age)])] })) }
    });

    // the structure today, as in the report of the zero-age main sequence
    const pts = thin(now.cell), face = now.face, names = ['T / Tc', 'ρ / ρc', 'P / Pc', 'm / M', 'L / L'];
    const atR = (key, r) => { const i = face.findIndex(f => f.r >= r); return i <= 0 ? (i ? 1 : 0) : face[i - 1][key] + (r - face[i - 1].r) / (face[i].r - face[i - 1].r) * (face[i][key] - face[i - 1][key]); };
    const values = p => [p.T / s.Tc, p.rho / s.rhoc, p.P / s.Pc, atR('q', p.r), atR('L', p.r)];
    const structure = chart({
        width: 720, height: 420, label: 'The structure of the Sun today',
        x: { min: 0, max: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], format: v => String(v), label: 'Radius r/R' },
        y: { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: v => String(v), label: 'fraction of the central or total value' },
        bands: s.zones.map(z => ({ x0: z.r[0], x1: z.r[1], kind: 'zone' })),
        series: names.slice(0, 5).map((name, i) => ({ name, slot: i + 1, points: [[0, [1, 1, 1, 0, 0][i]], ...pts.map(p => [p.r, values(p)[i]]), [1, i < 3 ? 0 : 1]] })),
        hover: { columns: pts.map(p => ({ x: p.r, rows: [[null, `r/R ${format(p.r)}`, ''], ...values(p).map((v, i) => [i + 1, format(v), names[i]]), [null, format(p.X), 'X'], [null, `${format(p.T / 1e6)} MK`, 'T'], [null, `${format(p.rho)} g/cm³`, 'ρ']] })) }
    });

    // the future up to the end of the asymptotic giant branch, by the time left until then on a log scale (as the Kippenhahn
    // diagrams of the tracks), so that the late phases get room: L and R in solar units, and the milestones; then the white dwarf
    const all = sun.history, lastGiant = all.findLastIndex(a => a.phase === 'asymptotic giant');
    const giants = sun.reason === 'white dwarf' && lastGiant > 0 ? all.slice(0, lastGiant + 1) : all, giantEnd = giants.at(-1);
    const after = all.slice(giants.length), { first = null, reborn = null, start = null } = after.length ? coolingStart(after) : {};
    // a loop back to a giant early in the crossing (a thermal pulse as it leaves the branch) or once hot (a very late one)
    const early = reborn && first.Teff < 3e4, hottest = early ? start : first;
    const lastDt = Math.max(giantEnd.dt, 1), left = a => Math.log10(giantEnd.age - a.age + lastDt), crossed = leaving({ history: all });
    const flash = all.find(a => a.phase === 'helium flash'), burning = all.filter(a => a.phase === 'helium burning');
    const clump = burning.find(a => a.Yc < 0.5) ?? burning.at(-1), agb = all.find(a => a.phase === 'asymptotic giant');
    const milestones = [['end of the main sequence', tams], ['tip of the red giant branch, helium flash', flash], ['red clump, helium burning', clump],
        [agb ? 'tip of the asymptotic giant branch' : 'the last model', giantEnd], ...(early ? [['a giant again, after a late helium flash', reborn]] : []),
        ['nucleus of a planetary nebula at its hottest', hottest], ...(reborn && !early ? [['born again, after a late helium flash', reborn], ['hottest again, past the loop', start]] : []),
        ['white dwarf', sun.reason === 'white dwarf' ? end : null]].filter(([, a]) => a).sort((a, b) => a[1].age - b[1].age);
    const extent = giants.flatMap(a => [a.L, a.R]), futureLow = Math.min(...extent) / 1.5, futureHigh = Math.max(...extent) * 1.5;
    const x0 = left(giants[0]), x1 = left(giantEnd), ticks = [];
    for (let e = Math.ceil(x1); e <= Math.floor(x0); e++) ticks.push(e);
    const columns = [];
    for (let i = 0, j; i < giants.length - 1; i = j) {
        for (j = i + 1; j < giants.length - 1 && left(giants[i]) - left(giants[j]) < (x0 - x1) / 400; j++);
        columns.push(giants[i]);
    }
    const future = chart({
        width: 720, height: 420, label: 'The future of the Sun',
        x: { min: x1, max: x0, reverse: true, ticks, format: v => power(v), label: 'Time left, years' },
        y: { min: futureLow, max: futureHigh, log: true, ticks: [0.1, 1, 10, 100, 1000, 1e4].filter(v => v >= futureLow && v <= futureHigh), format: v => v >= 1e4 ? '10⁴' : String(v), label: 'L / L☉ and R / R☉' },
        series: [{ name: 'L', slot: 1, points: giants.map(a => [left(a), a.L]) }, { name: 'R', slot: 2, points: giants.map(a => [left(a), a.R]) },
            { name: 'milestones', slot: 'ref', dots: true, dotsOnly: true, points: milestones.filter(([, a]) => a.age <= giantEnd.age).map(([, a]) => [left(a), a.L]) }],
        hover: { columns: columns.map(a => ({ x: left(a), rows: [[null, ageText(a.age), a.phase ?? ''], [1, `${format(a.L)} L☉`, 'L'], [2, `${format(a.R)} R☉`, 'R'], [null, `${Math.round(a.Teff)} K`, 'Teff'], [null, `${format(a.M ?? 1)} M☉`, 'mass'], [null, `${format((a.heliumCore ?? 0) * (a.M ?? 1))} M☉`, 'core without hydrogen']] })) }
    });
    // the whole track in the HR diagram
    const Ts = all.map(a => a.Teff), Ls = all.map(a => a.L), hrX = { min: Math.min(...Ts) / 1.1, max: Math.max(...Ts) * 1.15, log: true, reverse: true, format: v => v.toLocaleString('en-US'), label: 'Effective temperature, K' };
    hrX.ticks = logTicks(hrX.min, hrX.max, [1, 2, 3, 5]);
    const hr = chart({
        width: 720, height: 460, label: 'The track of the Sun in the Hertzsprung–Russell diagram', x: hrX,
        y: { min: Math.min(...Ls) / 2, max: Math.max(...Ls) * 2, log: true, ticks: logTicks(Math.min(...Ls) / 2, Math.max(...Ls) * 2), format: v => power(Math.round(Math.log10(v))), label: 'Luminosity, L☉' },
        series: [{ name: 'the Sun', slot: 1, points: all.map(a => [a.Teff, a.L]) },
            { name: 'milestones', slot: 'ref', dots: true, dotsOnly: true, points: [[now ? s.Teff : 0, now ? s.L : 0], ...milestones.map(([, a]) => [a.Teff, a.L])] }],
        labels: [{ x: s.Teff, y: s.L, text: 'today', dx: 10, dy: 4 }],
        hover: { points: [...columns, ...after.filter((_, i) => i % 3 === 0)].map(a => ({ x: a.Teff, y: a.L, rows: [[null, ageText(a.age), a.phase ?? ''], [1, `${format(a.L)} L☉`, 'L'], [1, `${Math.round(a.Teff)} K`, 'Teff'], [null, `${format(a.R)} R☉`, 'R'], [null, `${format(a.M ?? 1)} M☉`, 'mass']] })) }
    });
    // the white dwarf: L by the time from the start of its cooling (see coolingStart), against Renedo et al.
    const cooled = start ? after.filter(a => a.age > start.age).map(a => ({ ...a, cooling: a.age - start.age })) : [];
    const coolingChart = cooled.length > 2 ? (() => {
        const tMin = Math.max(10, cooled[0].cooling), tMax = cooled.at(-1).cooling * 2, lMin = Math.min(...cooled.map(a => a.L)) / 2, lMax = Math.max(...cooled.map(a => a.L)) * 2;
        return chart({
            width: 720, height: 380, label: 'The Sun as a white dwarf',
            x: { min: tMin, max: tMax, log: true, ticks: logTicks(tMin, tMax), format: v => power(Math.round(Math.log10(v))), label: 'Time since the hottest point, years' },
            y: { min: lMin, max: lMax, log: true, ticks: logTicks(lMin, lMax), format: v => power(Math.round(Math.log10(v))), label: 'Luminosity, L☉' },
            series: [{ name: 'the Sun', slot: 1, points: cooled.filter(a => a.cooling >= tMin).map(a => [a.cooling, a.L]) },
                { name: 'Renedo et al. 2010', slot: 'ref', dots: true, dotsOnly: true, points: renedo.filter(([lg, t]) => 10 ** lg >= lMin && t <= tMax).map(([lg, t]) => [t, 10 ** lg]) }],
            hover: { points: cooled.filter((a, i) => a.cooling >= tMin && (i % 2 === 0 || i === cooled.length - 1)).map(a => ({ x: a.cooling, y: a.L, rows: [[null, ageText(a.cooling), a.phase], [1, `${format(a.L)} L☉`, 'L'], [null, `${Math.round(a.Teff).toLocaleString('en-US')} K`, 'Teff'], [null, `${format(a.R * 6.957e5 / 6371)} R⊕`, 'R'], [null, `${format(a.Tc / 1e6)} MK`, 'center']] })) }
        });
    })() : '';
    const coolingAt = lg => { const i = cooled.findIndex(a => a.L <= 10 ** lg); return i < 0 ? null : cooled[i].cooling; };
    const tip = `<table><thead><tr><th class="text"></th>${milestones.map(([name]) => `<th>${escape(name)}</th>`).join('')}</tr></thead><tbody>${[
        ['Age', a => ageText(a.age)],
        ['Luminosity', a => `${format(a.L)} L☉`],
        ['Radius', a => `${format(a.R)} R☉${a.R > 20 ? ` = ${format(a.R / AU)} AU` : a.R < 0.1 ? ` = ${format(a.R * 6.957e5 / 6371)} R⊕` : ''}`],
        ['Effective temperature', a => `${Math.round(a.Teff)} K`],
        ['Mass', a => `${format(a.M ?? 1)} M☉`],
        ['Core without hydrogen', a => `${format((a.heliumCore ?? 0) * (a.M ?? 1))} M☉`],
        ['Surface hydrogen X', a => format(a.Xs)],
        ['Center', a => `${format(a.Tc / 1e6)} MK, ${format(a.rhoc)} g/cm³`]
    ].map(([name, f]) => `<tr><td class="text">${escape(name)}</td>${milestones.map(([, a]) => `<td>${escape(f(a))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

    const calibration = `<table><thead><tr><th>iteration</th><th>Y₀</th><th>α</th><th>L, L☉</th><th>R, R☉</th></tr></thead><tbody>${iterations.map((it, i) =>
        `<tr><td>${i + 1}</td><td>${it.Y0.toFixed(5)}</td><td>${it.alpha.toFixed(4)}</td><td>${it.L.toFixed(5)}</td><td>${it.R.toFixed(5)}</td></tr>`).join('')}</tbody></table>`;

    const body = [
        `<header><h1>The Sun</h1><p>A 1 M☉ star evolved from its zero-age main sequence, its initial helium and mixing length fitted so that it has L☉ and R☉ at ${ageText(age)}: Y₀ = ${Y0.toFixed(4)}, α = ${alpha.toFixed(3)}, with Z = ${physics.Z.toFixed(5)} for Z/X = ${ZX}; ${iterations.length} iterations${seconds ? `; ${timeText(seconds)} in all` : ''}.</p><p>Physics: ${escape(physicsText(physics))}; no diffusion of the elements.</p></header>`,
        figure('Today', 'The model at the age of the Sun against the Sun: the depth of its convective zone and its surface helium measured by helioseismology, the rest from standard solar models (Bahcall et al. 2005). Those let helium and metals sink slowly below the convective zone; this model does not, which leaves its surface helium at the initial value and its convective zone a little shallower.', `<div class="scroll">${table}</div>`),
        figure('Evolution', `L, R and Teff against their values today, from the zero-age main sequence until the center runs out of hydrogen. The young Sun was ${Math.round(100 * (1 - zams.L / s.L))}% fainter than today: the faint young Sun.`, legend([['line s1', 'luminosity'], ['line s2', 'radius'], ['line s3', 'effective temperature']]) + evolution),
        figure('Hydrogen', 'The hydrogen profile by age: the core burns from the center out, as the burning is fastest where it is hottest; the convective envelope stays mixed.', legend(picks.map((p, i) => [`line o${i + 1}`, ageText(p.age)])) + hydrogen),
        figure('The future', `After the main sequence hydrogen burns in a shell around a helium core that grows and contracts, while the envelope swells: the Sun becomes a subgiant, then a red giant. ${flash ? `At ${ageText(flash.age)}, its core of ${format(flash.heliumCore * (flash.M ?? 1))} M☉ degenerate and cooled at the center by neutrinos, helium ignites off center in a runaway, the helium flash, and in the flashes that follow it, ever deeper, for ${burning.length ? ageText(burning[0].age - flash.age) : 'a while'}; the Sun is then ${format(flash.L)} times brighter than today and ${format(flash.R / AU)} AU in radius (Venus orbits at 0.72 AU, the Earth at 1), and its wind has taken ${format(1 - (flash.M ?? 1))} M☉ of it. ` : ''}${clump ? `Once helium burns in its center, it shrinks to the red clump, ${format(clump.L)} L☉, and burns it there for ${ageText((agb ?? end).age - burning[0].age)}. ` : ''}${sun.reason === 'AGB tip' ? `With the center out of helium too, it climbs the asymptotic giant branch, burning hydrogen and helium in two shells, the helium shell going off in flashes now and then (thermal pulses), until at ${ageText(end.age)} its wind has left ${format(end.envelope)} M☉ of envelope on a core of ${format(end.M - end.envelope)} M☉: the white dwarf it will become, once the superwind takes the rest within some thousand years.` : ''}${hottest ? `With the center out of helium too, it climbs the asymptotic giant branch, burning hydrogen and helium in two shells until the helium shell goes off in flashes (thermal pulses), and its superwind takes the envelope: at ${ageText(giantEnd.age)}, ${format(giantEnd.L)} L☉ and ${format(giantEnd.R / AU)} AU, it leaves the branch with ${format(giantEnd.envelope)} M☉ of envelope.` : ''}`,
            legend([['line s1', 'luminosity'], ['line s2', 'radius'], ['dot', 'milestones']]) + future + hr + `<div class="scroll">${tip}</div>`),
        ...(hottest ? [figure('The white dwarf', `${early ? `As its wind takes the rest of the envelope, the Sun begins to shrink and heat, but its helium shell flashes once more (a late thermal pulse, the hydrogen shell out): having reached ${Math.round(first.Teff).toLocaleString('en-US')} K, it swells back to ${format(reborn.R)} R☉ at ${Math.round(reborn.Teff).toLocaleString('en-US')} K, ${ageText(reborn.age - giantEnd.age)} after leaving the asymptotic giant branch, a giant again; then it crosses to the hot side, burning helium, its hydrogen shell alight again only later.` : 'As its wind takes the rest of the envelope, the Sun shrinks and heats at a nearly constant luminosity, its hydrogen shell burning what is left.'} ${ageText(hottest.age - giantEnd.age)} after leaving the asymptotic giant branch it is at its hottest, ${Math.round(hottest.Teff).toLocaleString('en-US')} K and ${format(hottest.R * 6.957e5 / 6371)} Earth radii at ${format(hottest.L)} L☉; above some 30 000 K its light ionizes the envelope it blew away, a planetary nebula. ${crossed ? `From an envelope of 1% of its mass it takes ${ageText(crossed.tr)} to reach 7080 K and ${ageText(crossed.cross)} more to its hottest point; the models of Miller Bertolami (2016) of Z = 0.02 take ${ageText(millerBertolami[0][2])} and ${ageText(millerBertolami[0][3])} from 1 M☉ to a white dwarf of ${format(millerBertolami[0][1])} M☉, ${ageText(millerBertolami[1][2])} and ${ageText(millerBertolami[1][3])} from 1.25 M☉ to ${format(millerBertolami[1][1])} M☉. ` : ''}${reborn && !early ? `As its hydrogen burning dies out, its helium shell flashes once more (a very late thermal pulse) and the Sun swells back to ${format(reborn.R)} R☉ at ${Math.round(reborn.Teff).toLocaleString('en-US')} K, a born-again giant ${ageText(reborn.age - hottest.age)} after its hottest point, then shrinks and heats again; ${ageText(start.age - reborn.age)} later it is at ${Math.round(start.Teff).toLocaleString('en-US')} K, with hydrogen down to X = ${format(start.Xs)} at its surface, mixed with the helium below. ` : ''}Then its burning dies out, and the white dwarf of ${format(end.M)} M☉ cools${coolingAt(-2) ? `: 10⁻² L☉ ${ageText(coolingAt(-2))} after the hottest point${reborn && !early ? ' past the loop' : ''}` : ''}${coolingAt(-3) ? `, 10⁻³ L☉ after ${ageText(coolingAt(-3))}` : ''} (Renedo et al. 2010, for white dwarfs of 0.525–0.609 M☉: 0.17 and 0.80 Gyr).`,
            legend([['line s1', 'luminosity'], ['dot', 'Renedo et al. 2010']]) + coolingChart)] : []),
        figure('Structure today', 'Profiles by radius as fractions of the central or total values; the gray band is the convective envelope. Half the mass lies within a quarter of the radius, and 90% of the luminosity is made within the inner fifth.', legend([...names.slice(0, 5).map((n, i) => [`line s${i + 1}`, n]), ['zone', 'convective']]) + structure),
        figure('Calibration', 'Newton iterations on Y₀ and α; each evaluates three stars at once.', calibration)
    ].join('');
    return page('The Sun', body);
};

// the page (report.html) of a run from its files, ended or under way; returns the run
export const writeReport = dir => {
    const { ZX = 0.0245, age = 4.57e9 } = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')).sun ?? {}, sun = readSun(dir);
    writeFileSync(join(dir, 'report.html'), sunReport({ ...sun, ZX, age, sun }));
    return sun;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) writeReport(process.argv[2]);
