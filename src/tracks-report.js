import { chart, escape, format, logTicks, power } from './charts.js';
import { figure, legend, mass, page, physicsText } from './report.js';

// The page of a run of tracks: the HR diagram of the tracks, isochrones, the main-sequence lifetimes against Hurley et al.
// (2000), the Kippenhahn diagrams of some masses and the table of all

// main-sequence lifetime by the fits of Hurley, Pols & Tout (2000, §5.1) to the models of Pols et al. (1998), which overshoot
// their convective cores a little; Z = 0.02 only, in years
export const hurleyMS = M => {
    const bgb = (1593.890 + 2706.708 * M ** 4 + 146.6143 * M ** 5.5 + M ** 7) / (0.04141960 * M ** 2 + 0.3426349 * M ** 7);
    const hook = Math.max(0.5, 1 - 0.01 * Math.max(19.49814 / M ** 4.903830, 0.05212154 + 1.312179 / M ** 0.8073972));
    return Math.max(hook, 0.95) * bgb * 1e6;
};

// the star of each track at the age t (years): log L and log Teff linear in age between its models; tracks that ended earlier
// are left out
export const isochrone = (tracks, t) => tracks.flatMap(({ M, history }) => {
    if (history.at(-1).age < t) return [];
    const i = Math.max(0, history.findIndex(h => h.age >= t) - 1), a = history[i], b = history[i + 1] ?? a;
    const w = b.age > a.age ? (t - a.age) / (b.age - a.age) : 0, mix = key => Math.exp((1 - w) * Math.log(a[key]) + w * Math.log(b[key]));
    return [{ M, L: mix('L'), Teff: mix('Teff'), Xc: a.Xc + w * (b.Xc - a.Xc) }];
});

// the initial–final mass relation of Cummings et al. (2018, eqs. 4–6, from MIST ages): the white dwarfs of open clusters against the
// masses of their progenitors, Msun, for 0.83–7.2 Msun
export const cummings = Mi => Mi < 2.85 ? 0.080 * Mi + 0.489 : Mi < 3.60 ? 0.187 * Mi + 0.184 : 0.107 * Mi + 0.471;

export const ageText = t => t === 0 ? 'ZAMS' : t >= 1e9 ? `${+(t / 1e9).toPrecision(3)} Gyr` : `${+(t / 1e6).toPrecision(3)} Myr`;
const temperatureText = T => `${Math.round(T).toLocaleString('en-US')} K`;

// the main sequence of a track: where the center ran out of hydrogen, if it did
const lifetime = track => track.history.find(h => h.Xc < 1e-4)?.age ?? null;

const ends = { hydrogen: 'hydrogen out', 'helium flash': 'helium flash', helium: 'helium out', 'AGB tip': 'tip of the AGB', maxAge: 'age limit', maxSteps: 'step limit', failed: 'Newton failed' };

// the mass a track leaves at the tip of the asymptotic giant branch, without its envelope: the white dwarf to be, Msun
const remnant = t => t.reason === 'AGB tip' ? t.history.at(-1).M - t.history.at(-1).envelope : null;

export const tracksReport = ({ settings, wind = {}, tracks, ages, kippenhahn, seconds, threads, until = 'hydrogen' }) => {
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
            { name: 'tip of the asymptotic giant branch', slot: 'ref', dots: true, dotsOnly: true, points: tips.map(h => [h.Teff, h.L]) }],
        labels: labeled.map(t => ({ x: t.history[0].Teff, y: t.history[0].L, text: mass(t.M), dx: -10, dy: 14, anchor: 'end' })),
        hover: {
            points: ok.flatMap(t => t.history.filter((_, i) => i % 3 === 0 || i === t.history.length - 1).map(h => ({
                x: h.Teff, y: h.L, rows: [[null, mass(t.M), ageText(h.age)], [null, h.phase ?? '', ''], [1, `${format(h.L)} L☉`, 'L'], [1, temperatureText(h.Teff), 'Teff'], [1, `${format(h.R)} R☉`, 'R'], [1, h.Xc > 1e-4 ? format(h.Xc) : format(h.Yc ?? 0), h.Xc > 1e-4 ? 'central X' : 'central Y']]
            })))
        }
    });

    const steps = ['o1', 'o2', 'o3', 'o4', 'o5'], lines = ages.map((t, i) => ({ t, points: isochrone(ok, t), slot: steps[Math.round(i * (steps.length - 1) / Math.max(1, ages.length - 1))] }));
    const iso = chart({
        width: 720, height: 520, label: 'Isochrones', ...hrAxes,
        series: [zamsLine, ...lines.filter(l => l.points.length > 1).map(l => ({ name: ageText(l.t), slot: l.slot, points: l.points.map(p => [p.Teff, p.L]) }))],
        labels: lines.filter(l => l.points.length > 1).map(l => ({ x: l.points.at(-1).Teff, y: l.points.at(-1).L, text: ageText(l.t), dx: 10, dy: -6 })),
        hover: { points: lines.flatMap(l => l.points.map(p => ({ x: p.Teff, y: p.L, rows: [[l.slot, ageText(l.t), ''], [null, mass(p.M), ''], [null, `${format(p.L)} L☉`, 'L'], [null, temperatureText(p.Teff), 'Teff'], [null, format(p.Xc), 'central X']] }))) }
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
    // late phases get room beside the long main sequence
    const kipp = kippenhahn.map(M => ok.find(t => Math.abs(t.M - M) < 1e-6)).filter(Boolean).map(t => {
        const h = t.history, end = h.at(-1).age, last = Math.max(h.at(-1).dt, 1), left = a => Math.log10(end - a.age + last);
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
        return `<div class="panel"><h3>${mass(t.M)}</h3><p>${ageText(end)} until ${ends[t.reason] ?? t.reason}</p>${svg}</div>`;
    });

    // the masses left at the tip of the asymptotic giant branch against the white dwarfs of open clusters
    const finals = ok.filter(remnant), hi = Math.max(7.2, ...finals.map(t => t.M));
    const ifmr = finals.length ? chart({
        width: 720, height: 380, label: 'Initial–final mass relation',
        x: { min: 0, max: Math.ceil(hi), ticks: niceTicks(Math.ceil(hi)), format: v => String(v), label: 'Initial mass, M☉' },
        y: { min: 0.4, max: 1.4, ticks: [0.4, 0.6, 0.8, 1, 1.2, 1.4], format: v => String(v), label: 'Final mass, M☉' },
        series: [{ name: 'Cummings et al. 2018', slot: 'ref', points: Array.from({ length: 64 }, (_, i) => 0.83 + i * (7.2 - 0.83) / 63).map(M => [M, cummings(M)]) },
            { name: 'this model', slot: 1, dots: true, dotsOnly: true, points: finals.map(t => [t.M, remnant(t)]) }],
        hover: { columns: finals.map(t => ({ x: t.M, rows: [[null, mass(t.M), ''], [1, `${format(remnant(t))} M☉`, 'left at the tip of the AGB'], ['ref', `${format(cummings(t.M))} M☉`, 'Cummings et al.']] })) }
    }) : '';

    const rows = ok.map(t => {
        const a = t.history[0], b = t.history.at(-1), life = lifetime(t), hurley = solar ? hurleyMS(t.M) : null;
        return `<tr><td>${format(t.M)}</td><td>${life ? ageText(life) : `> ${ageText(b.age)}`}</td><td class="muted">${hurley ? ageText(hurley) : '–'}</td><td>${life && hurley ? format(life / hurley) : '–'}</td>`
            + `<td class="text">${ends[t.reason] ?? t.reason}</td><td>${ageText(b.age)}</td><td>${format(a.L)} → ${format(b.L)}</td><td>${Math.round(a.Teff).toLocaleString('en-US')} → ${Math.round(b.Teff).toLocaleString('en-US')}</td><td>${format(a.R)} → ${format(b.R)}</td>`
            + `<td>${b.heliumCore !== undefined ? format(b.heliumCore * (b.M ?? t.M)) : '–'}</td><td>${format(b.M ?? t.M)}</td><td>${remnant(t) ? format(remnant(t)) : '–'}</td><td>${t.steps}</td><td>${t.seconds.toFixed(1)}</td></tr>`;
    }).join('');
    const failed = tracks.filter(t => t.error).map(t => `${mass(t.M)}: ${escape(t.error)}`).join('; ');
    const table = `<div class="scroll"><table><thead><tr><th>M, M☉</th><th>main sequence</th><th>Hurley et al.</th><th>ratio</th><th class="text">end</th><th>at</th><th>L, L☉</th><th>T<sub>eff</sub>, K</th><th>R, R☉</th><th>helium core, M☉</th><th>M, M☉</th><th>left, M☉</th><th>steps</th><th>s</th></tr></thead><tbody>${rows}</tbody></table></div>`;

    const body = [
        `<header><h1>Stellar evolution</h1><p>${ok.length} stars of ${mass(ok[0].M)}–${mass(ok.at(-1).M)}, X = ${settings.X}, Z = ${settings.Z}, from the zero-age main sequence ${{ hydrogen: 'until the center runs out of hydrogen', helium: 'until helium ignites in a degenerate core (the helium flash) or the center runs out of helium', agb: 'through the helium flash and the burning of helium to the tip of the asymptotic giant branch, where the wind has left an envelope of a tenth of the core' }[until] ?? `until ${until}`}, or ${ageText(Math.max(...ok.map(t => t.history.at(-1).age)))}; ${seconds.toFixed(0)} s on ${threads} threads.${wind.reimers || wind.blocker ? ` Cool stars lose mass by winds (Reimers η = ${wind.reimers}, Blöcker η = ${wind.blocker} on the asymptotic giant branch).` : ''} Every step a star burns, convection mixes its convective zones, and its structure adjusts, the shells giving off or taking up heat as they contract or expand.</p><p>Physics: ${escape(physicsText(settings))}.${failed ? ` Failed: ${failed}.` : ''}</p></header>`,
        figure('Tracks', 'Each line is a star from its zero-age main sequence (gray line); gray dots mark where its center runs out of hydrogen and, for the stars followed so far, the tip of the asymptotic giant branch. On the main sequence low-mass stars brighten slowly at about the same temperature; massive ones swell and cool, and make a hook to the left at its end, as the whole star contracts once the convective core runs low on hydrogen. Then hydrogen burns in a shell around a helium core, the envelope swells into a red giant, until helium ignites in the core: in a flash below about 2 M☉, after which the star shrinks to the red clump. When the core runs out of helium, helium burns in a shell as well, and the star climbs the asymptotic giant branch, its zigzags the thermal pulses of that shell, until its wind has blown the envelope away.', hr),
        figure('Isochrones', 'Stars of one age along the tracks: the main sequence of a cluster, its turnoff at the stars just running out of hydrogen, and the giants of the masses just above. From the turnoff, the age of a cluster is read.', legend(lines.filter(l => l.points.length > 1).map(l => [`line ${l.slot}`, ageText(l.t)])) + iso),
        figure('Lifetime', `Time on the main sequence. ${solar ? 'The gray curve is the fit of Hurley et al. (2000) to the models of Pols et al. (1998), whose convective cores overshoot as well (δov = 0.12 in their prescription).' : ''}`, legend([['line s1', 'this model'], ...(solar ? [['line ref', 'Hurley et al. 2000']] : [])]) + life),
        figure('Kippenhahn diagrams', 'Inside each star by the time left until the end of its track, on a log scale: gray where it convects, by the mass coordinate. The gray line is the mass of the star, which its wind takes away; orange bounds the core without hydrogen, yellow the core without helium, green encloses 90% of the luminosity. On the main sequence a low-mass star burns hydrogen in a radiative core, a massive one in a convective core that shrinks as it burns; then the burning moves to a shell, and the envelope of a red giant convects down to it. A helium flash drives a convective zone off center; on the asymptotic giant branch each thermal pulse does so in the thin layer between the two shells.',
            legend([['zone', 'convective'], ['line ref', 'mass of the star'], ['line s2', 'helium core'], ['line s4', 'carbon-oxygen core'], ['line s3', '90% of L produced inside']]) + `<div class="panels">${kipp.join('')}</div>`),
        ...(ifmr ? [figure('Masses left', 'What the stars leave at the tip of the asymptotic giant branch, their cores without the envelope: the white dwarfs to be, against those of open clusters, whose progenitors are dated by the ages of their clusters (Cummings et al. 2018, with the ages of MIST models). The mass a star leaves depends on how long its wind lets its core grow on the asymptotic giant branch.', legend([['line s1', 'this model'], ['line ref', 'Cummings et al. 2018']]) + ifmr)] : []),
        figure('All tracks', 'Main-sequence lifetime against the fits of Hurley et al. (2000); how and when the track ends; values at the zero-age main sequence → at the end; the mass of the helium core, of the star, and of what is left without the envelope at the tip of the asymptotic giant branch.', table)
    ].join('');
    return page('Evolutionary tracks', body);
};

// about five round ticks from 0 to max
const niceTicks = max => {
    const raw = max / 5, unit = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(s => s * unit).find(s => s >= raw);
    return Array.from({ length: Math.floor(max / step + 1e-9) + 1 }, (_, i) => +(i * step).toPrecision(6));
};
