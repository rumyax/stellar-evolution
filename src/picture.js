import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readSun, readTracks } from './runs.js';
import { coolingStart } from './tracks-report.js';

// The stars of a run in one picture, drawn in the color each would show to the eye, that of a black body of its temperature:
// `node src/picture.js runs/<run>-tracks` draws the HR diagram of the tracks (hr.svg in the folder of the run), and of a -sun run the
// size of the Sun through its life among the orbits of its planets (life.svg). For a PNG, open the picture in a browser, e.g.
// google-chrome --headless --screenshot=hr.png --window-size=1600,1120 hr.svg

// the CIE 1931 color matching functions x̄, ȳ, z̄ by the fits of Wyman, Sloan & Shirley (2013), λ in nm
const lobe = (l, mu, below, above) => Math.exp(-0.5 * ((l - mu) / (l < mu ? below : above)) ** 2);
const cie = l => [
    1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442.0, 16.0, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2),
    0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1),
    1.217 * lobe(l, 437.0, 11.8, 36.0) + 0.681 * lobe(l, 459.0, 26.0, 13.8)
];
// a black body at T kelvin as an sRGB color, its brightest channel full: the Planck spectrum over 380–780 nm into XYZ, then into sRGB
const color = T => {
    let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 5) {
        const planck = 1 / (l ** 5 * Math.expm1(1.4388e7 / (l * T))), [x, y, z] = cie(l); // hc/k = 1.4388·10⁷ nm K
        X += planck * x, Y += planck * y, Z += planck * z;
    }
    const rgb = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.2040 * Y + 1.0570 * Z], top = Math.max(...rgb);
    return `rgb(${rgb.map(v => { const u = Math.max(v, 0) / top; return Math.round(255 * (u <= 0.0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - 0.055)); }).join(',')})`;
};

const ink = { page: '#0a0c12', faint: '#232838', line: '#565d70', muted: '#8d93a3', text: '#c9cedb', strong: '#e8ebf2' };
const superscript = l => `10${[...String(l)].map(c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')}`;
// an SVG of width × height with its page, the plot area of the margins m as the clip path 'plot', and a hand for text
const canvas = (width, height, m) => {
    const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="system-ui, 'Segoe UI', Helvetica, Arial, sans-serif">`,
        `<rect width="${width}" height="${height}" fill="${ink.page}"/>`, `<clipPath id="plot"><rect x="${m.left}" y="${m.top}" width="${width - m.left - m.right}" height="${height - m.top - m.bottom}"/></clipPath>`];
    // halo: a rim in the color of the page, for text over lines
    const text = (x, y, s, { size = 22, fill = ink.muted, anchor = 'middle', rotate = null, halo = false } = {}) =>
        out.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${halo ? ` stroke="${ink.page}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"` : ''}${rotate === null ? '' : ` transform="rotate(${rotate.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"`}>${s}</text>`);
    const line = (x1, y1, x2, y2, stroke, more = '') => out.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="2"${more}/>`);
    return { out, text, line, done: () => [...out, '</svg>'].join('\n') };
};

const diagram = tracks => {
    const width = 1600, height = 1120, m = { left: 118, right: 40, top: 40, bottom: 92 }, { out, text, line, done } = canvas(width, height, m);
    const all = tracks.flatMap(t => t.history), hot = Math.max(2.2e5, 1.06 * all.reduce((T, h) => Math.max(T, h.Teff), 0));
    const [t0, t1] = [Math.log10(hot), Math.log10(2300)], [l0, l1] = [-3.4, 5.55]; // log Teff from left to right, log L upward
    const X = T => m.left + (Math.log10(T) - t0) / (t1 - t0) * (width - m.left - m.right), Y = L => height - m.bottom - (Math.log10(L) - l0) / (l1 - l0) * (height - m.top - m.bottom);
    // lines of one radius, L = R² (Teff / 5772 K)⁴
    out.push('<g clip-path="url(#plot)">');
    for (const R of [0.001, 0.01, 0.1, 1, 10, 100, 1000]) line(X(hot), Y(R * R * (hot / 5772) ** 4), X(2300), Y(R * R * (2300 / 5772) ** 4), ink.faint);
    out.push('</g>');
    const slope = Math.atan2(Y(1) - Y(1e4), X(5772) - X(57720)) * 180 / Math.PI;
    for (const [R, L] of [[0.01, 2.5], [0.1, 0.0035], [1, 0.14], [10, 9], [100, 720], [1000, 4.2e4]]) text(X(5772 * (L / (R * R)) ** 0.25), Y(L) - 9, `${R} R☉`, { size: 18, fill: ink.line, rotate: slope });
    // the tracks: runs of records of about one color joined into one line
    out.push('<g clip-path="url(#plot)" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4">');
    for (const { history } of [...tracks].sort((a, b) => b.M - a.M)) {
        let points = [], shade = null, last = null;
        const flush = () => { if (points.length > 1) out.push(`<polyline points="${points.join(' ')}" stroke="${shade}"/>`); };
        for (const h of history) {
            const x = X(h.Teff), y = Y(h.L);
            if (last && Math.hypot(x - last[0], y - last[1]) < 0.9) continue;
            const now = color(10 ** (Math.round(Math.log10(h.Teff) * 60) / 60)), at = `${x.toFixed(1)},${y.toFixed(1)}`;
            if (now !== shade) { points.push(at); flush(); points = [at], shade = now; } else points.push(at);
            last = [x, y];
        }
        flush();
    }
    out.push('</g>');
    // the zero-age main sequence with the masses, and the Sun as it is now
    const heaviest = Math.max(...tracks.map(t => t.M));
    for (const { M, history: [h] } of tracks) {
        out.push(`<circle cx="${X(h.Teff).toFixed(1)}" cy="${Y(h.L).toFixed(1)}" r="5" fill="${color(h.Teff)}" stroke="${ink.page}" stroke-width="2"/>`);
        if (![0.9, 1.2].includes(M)) text(X(h.Teff) - 13, Y(h.L) + (M === 10 ? -4 : M === heaviest ? 24 : 22), M === heaviest ? `${M} M☉` : String(M), { size: 20, fill: ink.text, anchor: 'end', halo: true });
    }
    out.push(`<circle cx="${X(5772).toFixed(1)}" cy="${Y(1).toFixed(1)}" r="8" fill="none" stroke="#ffffff" stroke-width="2"/><circle cx="${X(5772).toFixed(1)}" cy="${Y(1).toFixed(1)}" r="1.8" fill="#ffffff"/>`);
    // the axes and the names of the regions
    for (const T of [200000, 100000, 50000, 20000, 10000, 5000, 3000]) line(X(T), height - m.bottom, X(T), height - m.bottom + 8, ink.line), text(X(T), height - m.bottom + 34, T.toLocaleString('en-US'));
    for (let l = -3; l <= 5; l++) line(m.left - 8, Y(10 ** l), m.left, Y(10 ** l), ink.line), text(m.left - 16, Y(10 ** l) + 8, l === 0 ? '1' : l === 1 ? '10' : superscript(l), { anchor: 'end' });
    out.push(`<path d="M${m.left} ${m.top}V${height - m.bottom}H${width - m.right}" fill="none" stroke="${ink.line}" stroke-width="2"/>`);
    text((m.left + width - m.right) / 2, height - 18, 'Effective temperature, K', { size: 24, fill: ink.text });
    text(36, (m.top + height - m.bottom) / 2, 'Luminosity, L☉', { size: 24, fill: ink.text, rotate: -90 });
    const nuclei = all.reduce((L, h) => h.Teff > 3.5e4 && h.Teff < 1.1e5 ? Math.max(L, h.L) : L, 1.6e4); // their name goes above their tracks
    for (const [T, L, label, anchor] of [[13500, 22, 'main sequence', 'end'], [2420, 1.9e5, 'red supergiants', 'end'], [2330, 1.4e3, 'AGB', 'end'], [3420, 38, 'red giants', 'start'], [62000, 1.45 * nuclei, 'nuclei of planetary nebulae', 'middle'], [40000, 0.06, 'white dwarfs', 'end']])
        text(X(T), Y(L), label, { size: 24, fill: ink.strong, anchor, halo: true });
    return done();
};

// The size of the Sun by the time left until it leaves the asymptotic giant branch and by the time since, both on log scales
const life = history => {
    const width = 1600, height = 860, m = { left: 118, right: 150, top: 36, bottom: 92 }, { out, text, line, done } = canvas(width, height, m);
    const leave = history.findLast(h => h.phase === 'asymptotic giant').age, [r0, r1] = [Math.log10(0.006), Math.log10(480)], middle = 930, gap = 26;
    const [b0, b1] = [Math.log10(1.6e10), Math.log10(3e4)], [a0, a1] = [Math.log10(60), Math.log10(1.2e9)]; // years before and after
    const before = t => m.left + (Math.log10(t) - b0) / (b1 - b0) * (middle - gap - m.left), after = t => middle + gap + (Math.log10(t) - a0) / (a1 - a0) * (width - m.right - middle - gap);
    const Y = R => height - m.bottom - (Math.log10(R) - r0) / (r1 - r0) * (height - m.top - m.bottom), X = age => age < leave ? before(Math.max(leave - age, 3e4)) : after(Math.max(age - leave, 60));
    // the Sun as a strip of its color, column by column: the largest radius of the records in it
    const columns = new Map();
    for (const h of history) { const x = Math.round(X(h.age) / 2) * 2, c = columns.get(x); if (!c || h.R > c.R) columns.set(x, h); }
    const xs = [...columns.keys()].sort((a, b) => a - b), at = x => { let i = xs.findIndex(v => v >= x); if (i < 0) i = xs.length - 1; return columns.get(xs[Math.max(0, xs[i] > x ? i - 1 : i)]); };
    for (const [from, to] of [[xs[0], middle - gap], [middle + gap, xs.at(-1)]]) for (let x = from; x <= to; x += 2) { const h = at(x), y = Y(h.R); out.push(`<rect x="${x}" y="${y.toFixed(1)}" width="2.4" height="${(height - m.bottom - y).toFixed(1)}" fill="${color(h.Teff)}"/>`); }
    // the orbits of the planets as they are now, and the size of the Earth
    for (const [R, name] of [[83.2, 'Mercury'], [155.5, 'Venus'], [215.0, 'Earth’s orbit'], [327.6, 'Mars'], [0.00917, 'size of the Earth']]) line(m.left, Y(R), width - m.right, Y(R), ink.line, ' stroke-dasharray="3 7" opacity="0.8"'), text(width - m.right + 10, Y(R) + 6, name, { size: 18, anchor: 'start' });
    // the axes
    const years = t => t >= 1e9 ? `${t / 1e9} Gyr` : t >= 1e6 ? `${t / 1e6} Myr` : t >= 1e3 ? `${t / 1e3} kyr` : `${t} yr`;
    for (const t of [1e10, 1e9, 1e8, 1e7, 1e6, 1e5]) line(before(t), height - m.bottom, before(t), height - m.bottom + 8, ink.line), text(before(t), height - m.bottom + 34, years(t));
    for (const t of [100, 1e4, 1e6, 1e8]) line(after(t), height - m.bottom, after(t), height - m.bottom + 8, ink.line), text(after(t), height - m.bottom + 34, years(t));
    for (const R of [0.01, 0.1, 1, 10, 100]) line(m.left - 8, Y(R), m.left, Y(R), ink.line), text(m.left - 16, Y(R) + 8, String(R), { anchor: 'end' });
    text((m.left + middle - gap) / 2, height - 18, 'time left before it leaves the giant branch', { size: 24, fill: ink.text });
    text((middle + gap + width - m.right) / 2, height - 18, 'time since', { size: 24, fill: ink.text });
    text(36, (m.top + height - m.bottom) / 2, 'Radius, R☉', { size: 24, fill: ink.text, rotate: -90 });
    // the times by name: in dark ink on the strip where it is broad and high enough, else over it; each in the middle of its time, but
    // not out over the left edge of it nor up against the name before (a letter is some 10.6 wide)
    const start = phase => X(history.find(h => h.phase === phase).age), xsOf = { giant: start('red giant'), flash: start('helium flash'), clump: start('helium burning'), agb: start('asymptotic giant') };
    const now = history.findLast(h => h.age <= 4.57e9);
    let written = 0;
    const label = (from, to, name) => {
        const half = 5.3 * name.length, x = Math.max((from + to) / 2, from + 5 + half, written + 16 + half);
        text(x, Y(0.075), name, { size: 20, fill: ink.page }), written = x + half;
    };
    label(X(0), xsOf.giant, 'main sequence'), label(xsOf.giant, xsOf.flash, 'red giant'), label(xsOf.clump, xsOf.agb, 'red clump'), label(xsOf.agb, middle - gap, 'asymptotic giant');
    out.push(`<circle cx="${X(now.age).toFixed(1)}" cy="${Y(now.R).toFixed(1)}" r="7" fill="none" stroke="#ffffff" stroke-width="2.4"/>`);
    text(X(now.age) + 2, Y(now.R) - 18, 'today', { size: 20, fill: ink.strong });
    text(xsOf.flash - 12, Y(150), 'helium flash', { size: 20, fill: ink.strong, anchor: 'end' });
    text(X(history.findLast(h => h.age > leave && h.R > 3).age) + 16, Y(4), 'nucleus of a planetary nebula', { size: 20, fill: ink.strong, anchor: 'start' });
    text(after(3e6), Y(0.035), 'white dwarf', { size: 20, fill: ink.strong, anchor: 'start' });
    // a late helium flash, if there was one, made it a giant again for a while
    const { reborn } = coolingStart(history.filter(h => h.phase === 'post-AGB' || h.phase === 'white dwarf'));
    if (reborn) text(X(reborn.age) + 14, Y(reborn.R) - 4, 'a last helium flash: a giant again', { size: 20, fill: ink.strong, anchor: 'start' });
    return done();
};

const dir = process.argv[2];
if (!dir) { console.error('node src/picture.js runs/<run>-tracks (or -sun)'); process.exit(1); }
const sun = dir.replace(/\/+$/, '').endsWith('-sun'), file = join(dir, sun ? 'life.svg' : 'hr.svg');
writeFileSync(file, sun ? life(readSun(dir).history) : diagram(readTracks(dir).filter(t => !t.error)));
console.log(file);
