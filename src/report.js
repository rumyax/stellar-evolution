import { TeffSun } from './constants.js';
import { chart, escape, format, logTicks, power } from './charts.js';

// The page of a ZAMS run: the HR diagram and the mass–luminosity relation against Tout et al. (1996), the convective zones across
// the masses, the profiles of some stars, and the table of all; one self-contained HTML file, light and dark

const toutTeff = t => TeffSun * (t.L / t.R ** 2) ** 0.25;
export const fixed = digits => v => (+v.toFixed(digits)).toString();
export const mass = M => `${+M.toPrecision(3)} M☉`;
export const timeText = s => s < 120 ? `${s.toFixed(0)} s` : s < 7200 ? `${(s / 60).toFixed(0)} min` : `${(s / 3600).toFixed(1)} h`;

export const legend = items => `<div class="legend">${items.map(([kind, name]) =>
    `<span><i class="key ${kind}"></i>${escape(name)}</span>`).join('')}</div>`;

export const figure = (title, subtitle, body, table = '') => `<figure class="card"><figcaption><h2>${escape(title)}</h2><p>${subtitle}</p></figcaption>${body}${table}</figure>`;

// the convective zones in words; those within the outer 5% of the radius, the thin layers of the ionization zones of H and He
// and of the opacity bump of iron, are only counted
export const zoneText = s => {
    const deep = s.zones.filter(z => z.r[0] <= 0.95), thin = s.zones.length - deep.length;
    const parts = deep.map(z => z.q[0] === 0 && z.r[1] > 0.999 ? 'whole star' : z.q[0] === 0 ? `core m/M < ${format(z.q[1])}`
        : z.r[1] > 0.999 ? `envelope r/R > ${format(z.r[0])}` : `shell r/R ${format(z.r[0])}–${format(z.r[1])}`);
    if (thin) parts.push(`${thin === 1 ? 'a thin layer' : `${thin} thin layers`} under the surface`);
    return parts.join(', ') || 'none';
};

export const physicsText = ({ eos, opacity, convection, alpha, overshoot = 0, neutrinos = true, nitrogen = 1.68, mltpp = true }) => [
    eos === 'saha' ? 'equation of state with the ionization of H and He (Saha), degenerate relativistic electrons, pressure ionization and the Coulomb energy of the ions' : 'fully ionized ideal gas plus radiation',
    opacity === 'tables' ? 'OPAL and Ferguson et al. (2005) opacity tables with electron conduction' : 'opacities by Kramers-like formulas',
    convection === 'mlt' ? `mixing-length convection, α = ${+alpha.toPrecision(4)}${mltpp ? ', its gradient held under the Eddington limit' : ''}` : 'adiabatic convection',
    ...overshoot > 0 ? [`convective cores overshooting by ${overshoot} H_P when they burn helium, and when they burn hydrogen in stars from 2 M☉ on, less below and not at all up to 1.2 M☉`] : [],
    `burning of hydrogen (the pp chain by its branches, the CNO cycle${nitrogen === 1.68 ? '' : ` with S(0) = ${nitrogen} keV b for ¹⁴N + p`}) and helium (3α, ¹²C + α)${neutrinos ? ', plasma neutrinos' : ''}`
].join('; ');

// profile points spread evenly in r / R, at most n, for the curves and the hover columns
export const thin = (points, n = 240) => {
    const out = [];
    let last = -1;
    for (const p of points) if (p.r - last >= 1 / n || p === points.at(-1)) out.push(p), last = p.r;
    return out;
};

export const report = ({ config, settings, summaries, profiles, seconds }) => {
    const ours = summaries.map(s => ({ ...s, teffTout: toutTeff(s.tout) }));
    const masses = ours.map(s => s.M), Mmin = masses[0], Mmax = masses.at(-1), labeled = new Set(config.profiles ?? []);
    const massAxis = { min: Mmin / 1.15, max: Mmax * 1.15, log: true, ticks: logTicks(Mmin, Mmax, [1, 3]), format: v => String(v), label: 'Mass, M☉' };
    const allL = ours.flatMap(s => [s.L, s.tout.L]), allT = ours.flatMap(s => [s.Teff, s.teffTout]);
    const Laxis = { min: Math.min(...allL) / 3, max: Math.max(...allL) * 3, log: true, format: v => power(Math.round(Math.log10(v))), label: 'Luminosity, L☉' };
    Laxis.ticks = logTicks(Laxis.min, Laxis.max);

    // HR diagram
    const hr = chart({
        width: 720, height: 460, label: 'Hertzsprung–Russell diagram of the zero-age main sequence',
        x: { min: Math.min(...allT) / 1.2, max: Math.max(...allT) * 1.2, log: true, reverse: true, ticks: logTicks(Math.min(...allT) / 1.2, Math.max(...allT) * 1.2, [1, 2, 3, 5]), format: v => v.toLocaleString('en-US'), label: 'Effective temperature, K' },
        y: Laxis,
        series: [
            { name: 'Tout et al. 1996', slot: 'ref', points: ours.map(s => [s.teffTout, s.tout.L]) },
            { name: 'this model', slot: 1, dots: true, dotsOnly: true, points: ours.map(s => [s.Teff, s.L]) }
        ],
        labels: [
            ...ours.filter(s => labeled.has(s.M)).map(s => ({ x: s.Teff, y: s.L, text: mass(s.M), dx: -12, dy: 16, anchor: 'end' })),
            { x: ours[0].teffTout, y: ours[0].tout.L, text: 'Tout et al. 1996', dx: -10, dy: 4, anchor: 'end', kind: 'direct muted' },
            { x: ours[5].Teff, y: ours[5].L, text: 'this model', dx: 12, dy: -12 }
        ],
        hover: {
            points: ours.map(s => ({
                x: s.Teff, y: s.L, rows: [[null, mass(s.M), ''], [1, `${format(s.L)} L☉`, `L (Tout ${format(s.tout.L)})`],
                    [1, `${Math.round(s.Teff).toLocaleString('en-US')} K`, `Teff (Tout ${Math.round(s.teffTout).toLocaleString('en-US')})`],
                    [1, `${format(s.R)} R☉`, `R (Tout ${format(s.tout.R)})`]]
            }))
        }
    });

    // mass–luminosity and the ratios to Tout's fits
    const ml = chart({
        width: 520, height: 380, label: 'Mass–luminosity relation', x: massAxis, y: Laxis,
        series: [{ name: 'Tout et al. 1996', slot: 'ref', points: ours.map(s => [s.M, s.tout.L]) }, { name: 'this model', slot: 1, points: ours.map(s => [s.M, s.L]) }],
        labels: [{ x: Mmin, y: ours[0].tout.L, text: 'Tout et al.', dx: 8, dy: -14, kind: 'direct muted' }, { x: Mmin, y: ours[0].L, text: 'this model', dx: 14, dy: 4 }],
        hover: { columns: ours.map(s => ({ x: s.M, rows: [[null, mass(s.M), ''], [1, `${format(s.L)} L☉`, 'this model'], ['ref', `${format(s.tout.L)} L☉`, 'Tout et al.']] })) }
    });
    const ratios = ours.flatMap(s => [s.L / s.tout.L, s.R / s.tout.R]);
    const ratio = chart({
        width: 520, height: 380, label: 'Ratio of this model to the fits of Tout et al.',
        x: massAxis, y: { min: Math.min(0.5, ...ratios) / 1.3, max: Math.max(2, ...ratios) * 1.1, log: true, ticks: logTicks(Math.min(0.5, ...ratios) / 1.3, Math.max(2, ...ratios) * 1.1, [1, 2, 5]), format: v => String(v), label: 'this model / Tout et al.' },
        series: [{ name: 'one', slot: 'ref', points: [[massAxis.min, 1], [massAxis.max, 1]] },
            { name: 'L', slot: 1, points: ours.map(s => [s.M, s.L / s.tout.L]) }, { name: 'R', slot: 2, points: ours.map(s => [s.M, s.R / s.tout.R]) }],
        labels: [{ x: ours[4].M, y: ours[4].L / ours[4].tout.L, text: 'luminosity', dx: 10, dy: 12 },
            { x: ours[4].M, y: ours[4].R / ours[4].tout.R, text: 'radius', dx: 4, dy: -10 }],
        hover: { columns: ours.map(s => ({ x: s.M, rows: [[null, mass(s.M), ''], [1, format(s.L / s.tout.L), 'L / L Tout'], [2, format(s.R / s.tout.R), 'R / R Tout']] })) }
    });

    // convective zones across the masses (Kippenhahn & Weigert, fig. 22.7), each star a column between its neighbors
    const edges = masses.map((M, i) => [i ? Math.sqrt(masses[i - 1] * M) : massAxis.min, i < masses.length - 1 ? Math.sqrt(M * masses[i + 1]) : massAxis.max]);
    const zones = chart({
        width: 720, height: 440, label: 'Convective zones of zero-age main-sequence stars by mass',
        x: { ...massAxis, min: Mmin, max: Mmax },
        y: { min: 0, max: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1], format: fixed(1), label: 'Mass coordinate m/M' },
        bands: ours.flatMap((s, i) => s.zones.map(z => ({ x0: edges[i][0], x1: edges[i][1], y0: z.q[0], y1: z.q[1], kind: 'zone' }))),
        series: [
            { name: 'r = R/4', slot: 'ref', points: ours.map(s => [s.M, s.quarterRadius]) }, { name: 'r = R/2', slot: 'ref', points: ours.map(s => [s.M, s.halfRadius]) },
            { name: '50% of L', slot: 2, points: ours.map(s => [s.M, s.burning.q50]) }, { name: '90% of L', slot: 3, points: ours.map(s => [s.M, s.burning.q90]) }
        ],
        labels: [['quarterRadius', 'r = R/4'], ['halfRadius', 'r = R/2'], ['q50', '50% of L'], ['q90', '90% of L']].map(([key, text]) => ({
            x: Mmax, y: ours.at(-1)[key] ?? ours.at(-1).burning[key], text, dx: -6, dy: -8, anchor: 'end', kind: key.endsWith('Radius') ? 'direct muted' : 'direct'
        })),
        hover: { columns: ours.map(s => ({ x: s.M, rows: [[null, mass(s.M), ''], ['zone', zoneText(s), 'convective'], [2, `m/M ${format(s.burning.q50)}`, '50% of L inside'], [3, `m/M ${format(s.burning.q90)}`, '90% of L inside']] })) }
    });

    // profiles of the chosen stars
    const panels = [...profiles].sort(([a], [b]) => a - b), names = ['T / Tc', 'ρ / ρc', 'P / Pc', 'm / M', 'L / L'];
    const structure = panels.map(([M, { summary: s, cell, face }]) => {
        const pts = thin(cell), faces = thin(face), bands = s.zones.map(z => ({ x0: z.r[0], x1: z.r[1], kind: 'zone' }));
        const L = r => { let i = face.findIndex(f => f.r >= r); return i <= 0 ? (i ? 1 : 0) : face[i - 1].L + (r - face[i - 1].r) / (face[i].r - face[i - 1].r) * (face[i].L - face[i - 1].L); };
        const m = r => { let i = face.findIndex(f => f.r >= r); return i <= 0 ? (i ? 1 : 0) : face[i - 1].q + (r - face[i - 1].r) / (face[i].r - face[i - 1].r) * (face[i].q - face[i - 1].q); };
        const values = p => [p.T / s.Tc, p.rho / s.rhoc, p.P / s.Pc, m(p.r), L(p.r)];
        const profile = chart({
            width: 380, height: 280, label: `Structure of a ${mass(M)} star`,
            x: { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: v => String(v), label: 'Radius r/R' },
            y: { min: 0, max: 1, ticks: [0, 0.5, 1], format: v => String(v), label: 'fraction of the central or total value' },
            bands, series: names.map((name, i) => ({ name, slot: i + 1, points: [[0, [1, 1, 1, 0, 0][i]], ...pts.map(p => [p.r, values(p)[i]]), [1, values({ ...cell.at(-1), r: 1 })[i]]] })),
            hover: { columns: pts.map(p => ({ x: p.r, rows: [[null, `r/R ${format(p.r)}`, ''], ...values(p).map((v, i) => [i + 1, format(v), names[i]])] })) }
        });
        const gradients = chart({
            width: 380, height: 280, label: `Temperature gradients in a ${mass(M)} star`,
            x: { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: v => String(v), label: 'Radius r/R' },
            y: { min: 0.05, max: 30, log: true, ticks: [0.1, 0.4, 1, 10], format: v => String(v), label: '∇ = d ln T / d ln P' },
            bands, series: [{ name: '∇', slot: 3, points: faces.map(f => [f.r, Math.max(f.grad, 1e-3)]) },
                { name: '∇rad', slot: 1, points: faces.map(f => [f.r, Math.max(f.gradRad, 1e-3)]) }, { name: '∇ad', slot: 2, points: faces.map(f => [f.r, f.gradAd]) }],
            hover: { columns: faces.map(f => ({ x: f.r, rows: [[null, `r/R ${format(f.r)}`, ''], [1, format(f.gradRad), '∇rad'], [2, format(f.gradAd), '∇ad'], [3, format(f.grad), '∇ of the gas'], ['zone', f.gradRad > f.gradAd ? 'convective' : 'radiative', '']] })) }
        });
        const head = `<h3>${mass(M)}</h3><p>R ${format(s.R)} R☉ · L ${format(s.L)} L☉ · T<sub>c</sub> ${format(s.Tc / 1e6)} MK · ρ<sub>c</sub> ${format(s.rhoc)} g/cm³</p>`;
        const rows = Array.from({ length: 11 }, (_, i) => i / 10).map(r => {
            const p = cell.find(c => c.r >= r) ?? cell.at(-1);
            return `<tr><td>${format(p.r)}</td><td>${format(p.q)}</td><td>${format(p.T)}</td><td>${format(p.rho)}</td><td>${format(p.P)}</td><td>${format(L(p.r))}</td><td>${format(p.kappa)}</td></tr>`;
        }).join('');
        const table = `<details><summary>Table view</summary><table><thead><tr><th>r/R</th><th>m/M</th><th>T, K</th><th>ρ, g/cm³</th><th>P, dyn/cm²</th><th>L/L</th><th>κ, cm²/g</th></tr></thead><tbody>${rows}</tbody></table></details>`;
        return { profile: `<div class="panel">${head}${profile}${table}</div>`, gradients: `<div class="panel"><h3>${mass(M)}</h3>${gradients}</div>` };
    });

    const grid = `<table><thead><tr><th>M, M☉</th><th>R, R☉</th><th>Tout</th><th>L, L☉</th><th>Tout</th><th>T<sub>eff</sub>, K</th><th>T<sub>c</sub>, MK</th><th>ρ<sub>c</sub>, g/cm³</th><th>β<sub>c</sub></th><th>CNO share</th><th>convective zones</th></tr></thead><tbody>${ours.map(s =>
        `<tr><td>${format(s.M)}</td><td>${format(s.R)}</td><td class="muted">${format(s.tout.R)}</td><td>${format(s.L)}</td><td class="muted">${format(s.tout.L)}</td><td>${Math.round(s.Teff).toLocaleString('en-US')}</td><td>${format(s.Tc / 1e6)}</td><td>${format(s.rhoc)}</td><td>${s.betac.toFixed(3)}</td><td>${s.cno.toFixed(2)}</td><td class="text">${escape(zoneText(s))}</td></tr>`).join('')}</tbody></table>`;

    const body = [
        `<header><h1>Zero-age main sequence</h1><p>${ours.length} stars of ${mass(Mmin)}–${mass(Mmax)}, uniform composition X = ${settings.X}, Z = ${settings.Z}, ${config.cells ?? 800} cells each, solved in ${seconds.toFixed(1)} s. Every star is in hydrostatic and thermal equilibrium: gravity balanced by the pressure gradient, the energy of hydrogen burning carried out by radiative diffusion or convection.</p><p>Physics: ${escape(physicsText(settings))}.</p></header>`,
        figure('Hertzsprung–Russell diagram', 'Each dot is a star; the gray curve is the fit of Tout et al. (1996) to detailed models with tabulated opacities.',
            legend([['line s1', 'this model'], ['line ref', 'Tout et al. 1996']]) + hr),
        figure('Mass and luminosity', 'Left: the luminosity grows roughly as M<sup>3.5</sup>. Right: this model over the fits of Tout et al.',
            `<div class="pair"><div>${legend([['line s1', 'this model'], ['line ref', 'Tout et al. 1996']])}${ml}</div><div>${legend([['line s1', 'luminosity'], ['line s2', 'radius']])}${ratio}</div></div>`),
        figure('Convective zones by mass', 'Gray: convective regions in the mass coordinate. Massive stars burn by the CNO cycle, so steeply concentrated that radiation cannot carry the flux out of the core; low-mass stars have convective envelopes where the opacity is high.',
            legend([['zone', 'convective'], ['line s2', '50% of L produced inside'], ['line s3', '90% of L produced inside'], ['line ref', 'r = R/4 and R/2']]) + zones),
        figure('Structure', 'Profiles by radius, as fractions of the central (T, ρ, P) or total (m, L) values; gray bands are convective.',
            legend([...names.map((n, i) => [`line s${i + 1}`, n]), ['zone', 'convective']]) + `<div class="panels">${structure.map(s => s.profile).join('')}</div>`),
        figure('Radiative and adiabatic gradients', 'Radiative diffusion would need the gradient ∇rad; where it exceeds ∇ad the gas turns over (Schwarzschild) and convection carries the flux: deep inside at ∇ ≈ ∇ad, near the surface, where it is inefficient, with ∇ between the two (green, drawn under the others, so it shows only there).',
            legend([['line s1', '∇rad'], ['line s2', '∇ad'], ['line s3', '∇ of the gas'], ['zone', 'convective']]) + `<div class="panels">${structure.map(s => s.gradients).join('')}</div>`),
        figure('All stars', 'The table view of the charts above; Tout columns are the fits of Tout et al. (1996).', `<div class="scroll">${grid}</div>`)
    ].join('');

    return page('ZAMS models', body);
};

// a whole page around the body: light and dark colors, the hover script of the charts
export const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title><style>${style}</style></head><body><main>${body}</main><div class="tooltip" role="status" hidden></div><script>${script}</script></body></html>`;

const style = `
:root { color-scheme: light; --page: #f9f9f7; --surface: #fcfcfb; --text: #0b0b0b; --text2: #52514e; --muted: #898781; --grid: #e1e0d9; --axis: #c3c2b7;
  --zone: #e6e5df; --border: rgba(11,11,11,0.10); --s1: #2a78d6; --s2: #eb6834; --s3: #1baf7a; --s4: #eda100; --s5: #e87ba4;
  --o1: #86b6ef; --o2: #5598e7; --o3: #2a78d6; --o4: #1c5cab; --o5: #104281; }
@media (prefers-color-scheme: dark) { :root:where(:not([data-theme="light"])) { color-scheme: dark; --page: #0d0d0d; --surface: #1a1a19; --text: #ffffff; --text2: #c3c2b7;
  --muted: #898781; --grid: #2c2c2a; --axis: #383835; --zone: #30302d; --border: rgba(255,255,255,0.10); --s1: #3987e5; --s2: #d95926; --s3: #199e70; --s4: #c98500; --s5: #d55181;
  --o1: #184f95; --o2: #256abf; --o3: #3987e5; --o4: #6da7ec; --o5: #9ec5f4; } }
:root[data-theme="dark"] { color-scheme: dark; --page: #0d0d0d; --surface: #1a1a19; --text: #ffffff; --text2: #c3c2b7; --muted: #898781; --grid: #2c2c2a; --axis: #383835;
  --zone: #30302d; --border: rgba(255,255,255,0.10); --s1: #3987e5; --s2: #d95926; --s3: #199e70; --s4: #c98500; --s5: #d55181;
  --o1: #184f95; --o2: #256abf; --o3: #3987e5; --o4: #6da7ec; --o5: #9ec5f4; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--page); color: var(--text); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 1240px; margin: 0 auto; padding: 24px 16px 48px; }
header h1 { font-size: 26px; margin: 0 0 6px; } header p { color: var(--text2); max-width: 900px; margin: 0 0 20px; }
.card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; margin: 0 0 20px; padding: 18px 20px; }
figcaption h2 { font-size: 18px; margin: 0 0 2px; } figcaption p { color: var(--text2); margin: 0 0 10px; max-width: 900px; }
h3 { font-size: 15px; margin: 4px 0 0; } .panel p { color: var(--text2); font-size: 13px; margin: 0; }
svg { width: 100%; height: auto; display: block; touch-action: none; } svg:focus { outline: 2px solid var(--s1); outline-offset: 2px; border-radius: 4px; }
.pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; }
.panels { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px 20px; }
.legend { display: flex; flex-wrap: wrap; gap: 4px 18px; color: var(--text2); font-size: 13px; margin: 0 0 6px; }
.legend span { display: inline-flex; align-items: center; gap: 6px; }
.key { display: inline-block; width: 16px; } .key.line { height: 0; border-top: 2px solid var(--muted); border-radius: 1px; } .key.zone { height: 10px; background: var(--zone); border-radius: 2px; }
.key.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); margin: 0 4px; }
.key.s1 { border-color: var(--s1); } .key.s2 { border-color: var(--s2); } .key.s3 { border-color: var(--s3); } .key.s4 { border-color: var(--s4); } .key.s5 { border-color: var(--s5); }
.key.o1 { border-color: var(--o1); } .key.o2 { border-color: var(--o2); } .key.o3 { border-color: var(--o3); } .key.o4 { border-color: var(--o4); } .key.o5 { border-color: var(--o5); }
.grid { stroke: var(--grid); stroke-width: 1; } .axis { stroke: var(--axis); stroke-width: 1; }
.tick { fill: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; } .axis-label { fill: var(--text2); font-size: 13px; }
.direct { fill: var(--text); font-size: 13px; } .direct.muted { fill: var(--text2); }
.zone { fill: var(--zone); } .line { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.line.ref { stroke: var(--muted); } .line.s1 { stroke: var(--s1); } .line.s2 { stroke: var(--s2); } .line.s3 { stroke: var(--s3); } .line.s4 { stroke: var(--s4); } .line.s5 { stroke: var(--s5); }
.line.o1 { stroke: var(--o1); } .line.o2 { stroke: var(--o2); } .line.o3 { stroke: var(--o3); } .line.o4 { stroke: var(--o4); } .line.o5 { stroke: var(--o5); } .line.thin { stroke-width: 1.5; }
.dot { stroke: var(--surface); stroke-width: 2; } .dot.s1 { fill: var(--s1); } .dot.ref { fill: var(--muted); }
.dot.o1 { fill: var(--o1); } .dot.o2 { fill: var(--o2); } .dot.o3 { fill: var(--o3); } .dot.o4 { fill: var(--o4); } .dot.o5 { fill: var(--o5); }
.crosshair { stroke: var(--text2); stroke-width: 1; } .focus { fill: none; stroke: var(--text); stroke-width: 2; }
details { margin-top: 6px; color: var(--text2); font-size: 13px; } summary { cursor: pointer; }
table { border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; } .scroll { overflow-x: auto; }
th, td { padding: 4px 10px; text-align: right; border-bottom: 1px solid var(--grid); white-space: nowrap; } th { color: var(--text2); font-weight: 600; }
td.muted { color: var(--muted); } td.text, th.text { text-align: left; }
.tooltip { position: fixed; z-index: 10; pointer-events: none; background: var(--surface); border: 1px solid var(--border); border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.12); padding: 8px 10px; font-size: 13px; min-width: 140px; }
.tooltip .row { display: flex; align-items: center; gap: 8px; white-space: nowrap; } .tooltip strong { font-weight: 600; } .tooltip span.name { color: var(--text2); }
.tooltip .key { width: 12px; }`;

// hover and keyboard focus over the charts: the nearest column or point, its rows in a tooltip built by textContent
const script = `
const tip = document.querySelector('.tooltip');
const row = ([slot, value, name]) => {
  const div = document.createElement('div'), strong = document.createElement('strong'), span = document.createElement('span');
  div.className = 'row';
  if (slot !== null) { const key = document.createElement('i'); key.className = slot === 'zone' ? 'key zone' : 'key line ' + (typeof slot === 'number' ? 's' + slot : slot); div.append(key); }
  strong.textContent = value; span.textContent = name; span.className = 'name'; div.append(strong, span);
  return div;
};
for (const svg of document.querySelectorAll('svg[data-hover]')) {
  const data = JSON.parse(svg.dataset.hover), cross = svg.querySelector('.crosshair'), focus = svg.querySelector('.focus');
  let current = -1;
  const show = (i, clientX, clientY) => {
    current = i;
    const item = data.items[i];
    if (data.mode === 'columns') { cross.setAttribute('x1', item.x); cross.setAttribute('x2', item.x); cross.setAttribute('visibility', 'visible'); }
    else { focus.setAttribute('cx', item.x); focus.setAttribute('cy', item.y); focus.setAttribute('visibility', 'visible'); }
    tip.replaceChildren(...item.rows.map(row));
    tip.hidden = false;
    if (clientX === undefined) {
      const p = new DOMPoint(item.x, item.y ?? data.plot[1]).matrixTransform(svg.getScreenCTM());
      clientX = p.x, clientY = p.y;
    }
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, clientX + 16 + w > innerWidth ? clientX - 16 - w : clientX + 16) + 'px';
    tip.style.top = Math.max(8, Math.min(innerHeight - h - 8, clientY + 16)) + 'px';
  };
  const hide = () => { current = -1; tip.hidden = true; cross.setAttribute('visibility', 'hidden'); focus.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', event => {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse()), [x0, y0, x1, y1] = data.plot;
    if (p.x < x0 - 12 || p.x > x1 + 12 || p.y < y0 - 12 || p.y > y1 + 12) return hide();
    let best = -1, bestDistance = Infinity;
    data.items.forEach((item, i) => {
      const d = data.mode === 'columns' ? Math.abs(item.x - p.x) : Math.hypot(item.x - p.x, item.y - p.y);
      if (d < bestDistance) best = i, bestDistance = d;
    });
    if (data.mode === 'points' && bestDistance > 28) return hide();
    show(best, event.clientX, event.clientY);
  });
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('blur', hide);
  svg.addEventListener('focus', () => show(Math.max(current, 0)));
  svg.addEventListener('keydown', event => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    show(Math.min(data.items.length - 1, Math.max(0, current + step)));
  });
}`;
