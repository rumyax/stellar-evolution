import { G, a, amu, c, k, sigma } from './constants.js';
import { idealGas, invert, sahaGas } from './eos.js';
import { opacityTables, tableOpacity } from './opacity.js';

// Microphysics. Densities in g/cm³, temperatures in K, the rest cgs.

// Rosseland mean opacity by formulas, cm²/g: electron scattering (with the cuts by degeneracy and by Klein–Nishina), bound-free
// with the guillotine factor and free-free absorption by Kramers' law, H⁻ in cool envelopes, a floor of molecules; H⁻ adds in
// series to the rest, so it rules only where it is the smaller (Carroll & Ostlie 2007, Kippenhahn et al. 2012)
export const kramersOpacity = (rho, T, X, Z) => {
    const scattering = 0.2 * (1 + X) / ((1 + 2.7e11 * rho / (T * T)) * (1 + (T / 4.5e8) ** 0.86));
    const guillotine = (1 + (2.82 * (rho * (1 + X)) ** 0.2) ** 4) ** 0.25; // 2.82(ρ(1 + X))^0.2, smoothly kept above 1
    const kramers = (4.34e25 * Z / guillotine + 3.68e22 * (1 - Z)) * (1 + X) * rho * T ** -3.5;
    const hMinus = 2.5e-31 * (Z / 0.02) * Math.sqrt(rho) * T ** 9;
    return 0.1 * Z + 1 / (1 / hMinus + 1 / (scattering + kramers));
};

const e2 = 4.80320471e-10 ** 2, MeV = 1.602176634e-6, hbar = 1.054571817e-27, me = 9.1093837015e-28;

// mass fractions per amu of each ion, its charge, and the charge squared, for the composition X, Y, C, O and metals Z (as oxygen)
const ions = (X, C, O, Z) => {
    const Y = 1 - X - Z - C - O, list = [[X, 1, 1], [Y / 4, 2, 4], [C / 12, 6, 36], [O / 16, 8, 64], [Z / 16, 8, 64]];
    return { Y, number: list.reduce((s, [n]) => s + n, 0), charge: list.reduce((s, [n, z]) => s + n * z, 0), square: list.reduce((s, [n, , z2]) => s + n * z2, 0) };
};

// Screening of a reaction between charges Z₁ and Z₂: the electrons and ions around lower its Coulomb barrier by H kT, and the
// rate grows by e^H. Weak screening (Salpeter 1954), H = Z₁Z₂e²/λD kT, where the plasma is dilute; the ion sphere (Salpeter),
// H = 0.9Γe[(Z₁+Z₂)^(5/3) − Z₁^(5/3) − Z₂^(5/3)], where it is dense; the smaller of the two serves.
const screen = (Z1, Z2, { weak, strong }) => Math.exp(Math.min(Z1 * Z2 * weak, strong * ((Z1 + Z2) ** (5 / 3) - Z1 ** (5 / 3) - Z2 ** (5 / 3))));

// plasma neutrinos (Itoh et al. 1996): photons dressed by the plasma decay into neutrino pairs, which leave the star; the energy
// lost per gram and second at the density ρ, with ρ/μe = ne·amu the density of the electrons' share
export const plasmaNeutrinos = (rho, T, ne) => {
    const rye = ne * amu, lambda = T / 5.9302e9, gamma2 = 1.1095e11 * rye / (T * T * Math.sqrt(1 + (1.019e-6 * rye) ** (2 / 3)));
    const gamma = Math.sqrt(gamma2), ft = 2.4 + 0.6 * Math.sqrt(gamma) + 0.51 * gamma + 1.25 * gamma ** 1.5;
    const fl = (8.6 * gamma2 + 1.35 * gamma ** 3.5) / (225 - 17 * gamma + gamma2);
    const x = (17.5 + Math.log10(2 * rye) - 3 * Math.log10(T)) / 6, y = (-24.5 + Math.log10(2 * rye) + 3 * Math.log10(T)) / 6;
    const fxy = 1.05 + (0.39 - 1.25 * x - 0.35 * Math.sin(4.5 * x) - 0.3 * Math.exp(-((4.5 * x + 0.9) ** 2)))
        * Math.exp(-((Math.min(0, y - 1.6 + 1.25 * x) / (0.57 - 0.25 * x)) ** 2));
    const weights = (0.5 + 2 * 0.2319) ** 2 + 2 * (0.5 - 2 * 0.2319) ** 2; // C_V² + 2 C'_V², electron and the other two flavors
    return weights * 3.00e21 * lambda ** 9 * gamma2 ** 3 * Math.exp(-gamma) * (ft + fl) * fxy / rho;
};

// Electron conduction in degenerate matter (Yakovlev & Urpin 1980): electrons at the Fermi surface carry heat and scatter off
// the ions at the rate ν = 4Ze⁴m*Λ / 3πħ³, so K = π²k²Tne / 3m*ν and κ = 4acT³ / 3ρK; Z = Σ Z²n / Σ Zn, m* = me√(1 + x²) with
// x = pF / mec, Λ the Coulomb logarithm, no less than 1. Where the electrons are not degenerate it is far larger than radiative
// opacity, so it does not matter that it is not meant for them.
export const conductiveOpacity = (rho, T, X, C, O, Z, ne) => {
    const mix = ions(X, C, O, Z), Zeff = mix.square / mix.charge, ni = rho * mix.number / amu;
    const x = hbar * Math.cbrt(3 * Math.PI * Math.PI * ne) / (me * c), mStar = me * Math.sqrt(1 + x * x);
    const gamma = Zeff * Zeff * e2 / (Math.cbrt(3 / (4 * Math.PI * ni)) * k * T);
    const coulomb = Math.max(1, Math.log(Math.cbrt(2 * Math.PI * Zeff / 3) * Math.sqrt(1.5 + 3 / gamma)) - x * x / (2 * (1 + x * x)));
    return 16 * a * c * T * T * mStar * mStar * Zeff * e2 * e2 * coulomb / (3 * Math.PI ** 3 * k * k * hbar ** 3 * rho * ne);
};

// N_A⟨σv⟩, cm³ mol⁻¹ s⁻¹, at T₉ = T / 10⁹ K of two nuclei, with the product of their charges Z₁Z₂ and their reduced mass A (u),
// that react without a resonance: their S-factor S(0) + S′E + S″E²/2 (MeV b, E in MeV), what is left of the measured cross
// section once the tunnelling through the Coulomb barrier is taken out, averaged over the energies about E₀ at which they tunnel
// (Fowler, Caughlan & Zimmerman 1967)
const tunnelling = (Z1Z2, A, S0, S1, S2) => {
    const barrier = Math.cbrt(Z1Z2 * Z1Z2 * A), factor = 7.8327e9 * Math.cbrt(Z1Z2 / A);
    return T9 => {
        const t13 = Math.cbrt(T9), tau = 4.2487 * barrier / t13, E0 = 0.12204 * barrier * t13 * t13, kT9 = 0.0861733 * T9;
        return factor / (t13 * t13) * Math.exp(-tau) * (S0 * (1 + 5 / (12 * tau)) + S1 * (E0 + 35 / 36 * kT9) + S2 / 2 * E0 * (E0 + 89 / 36 * kT9));
    };
};
// The two reactions the CNO cycle hangs on: ¹⁴N(p,γ)¹⁵O of a given S(0) (keV b), its S-factor of the shape that Solar fusion II
// recommends (Adelberger et al. 2011), without its resonance at 0.26 MeV, a hundredth of the rate at 10⁸ K and as much as the
// rest at 1.4·10⁸ K, where hydrogen has long burnt out; and ¹⁶O(p,γ)¹⁷F by Solar fusion III (Acharya et al. 2025)
const mH = 1.007825, mN = 14.003074, mO = 15.994915;
const onNitrogen = S0 => tunnelling(7, mH * mN / (mH + mN), 1e-3 * S0, -3.3e-3 * S0 / 1.66, 4.4e-2 * S0 / 1.66), onOxygen = tunnelling(8, mH * mO / (mH + mO), 1.09e-2, -4.9e-2, 0.311);

// N_A⟨σv⟩ of ¹²C(α,γ)¹⁶O by deBoer et al. (2017), who fitted all its measurements together: the formula of their table XXVI, which
// keeps within 1.5% of their rate at 60–250 MK, where helium burns, and within 4% up to 1 GK. They hold it known to some 20%
const onCarbon = T9 => {
    const t13 = Math.cbrt(T9), lnT9 = Math.log(T9);
    return Math.exp(24.1 - 32 / t13 - 5.9 * t13 + 1.8 * T9 - 0.17 * T9 * t13 * t13 - 2 / 3 * lnT9) + Math.exp(7.4 - 30 / T9 - 1.5 * lnT9);
};

// The nuclei of the CNO cycle in the metals of Grevesse & Noels (1993), the mixture of the opacity tables, of which 0.1733 is
// carbon, 0.0532 nitrogen and 0.4823 oxygen; as a mass of ¹⁴N, since nearly all of them wait as that for the slowest reaction
// of the cycle, ¹⁴N(p,γ)¹⁵O. At first (`start`) they are the carbon and nitrogen: a star burns its carbon into nitrogen before
// it comes to rest on the main sequence. Oxygen joins them by ¹⁶O(p,γ)¹⁷F, in the center of the Sun within tens of billions of
// years, at 20 MK within a hundred million, in the shell of a giant at once, until they are `all` in
const cycling = Z => {
    const start = Z * (0.173285 * mN / 12 + 0.053152);
    return { start, all: start + Z * 0.482273 * mN / mO };
};

// Energy release of nuclear burning, erg g⁻¹ s⁻¹: hydrogen by the pp chain (Kippenhahn, Weigert & Weiss 2012, §18.5) and by the
// CNO cycle, at the pace of its nitrogen, of which CN is the mass fraction (see cycling); helium by the triple alpha (Kippenhahn
// et al.) and by ¹²C(α,γ)¹⁶O, each with its screening; and the plasma neutrinos taken away.
// With them the share of the oxygen of the metals that joins the cycle in a second (`joining`); the 3.6 MeV a nucleus gives as it
// does, 5·10⁻⁴ of what hydrogen gives, are left out. The state of the gas gives the electron density and degeneracy for the
// screening.
// The pp chain goes by its branches, with ³He at its equilibrium abundance (Clayton 1968, §5.2): every p + p makes a ³He (through
// d + p), which ends with another ³He (pp I, ³He + ³He → ⁴He + 2p: two p + p per ⁴He) or with a ⁴He (³He + ⁴He → ⁷Be: one p + p per
// ⁴He); ⁷Be then captures an electron (pp II) or a proton (pp III, whose ⁸B neutrino takes 7 MeV away). With r the rate of p + p,
// ³He goes as fast as it is made, r = 2r₃₃ + r₃₄ = λ₃₃n₃² + λ₃₄n₄n₃, so the share of it that goes into ⁷Be is
// s = λ₃₄n₄n₃ / r = 2b / (b + √(b² + 4λ₃₃r)), b = λ₃₄n₄. Against pp I alone the chain makes ψ = 1 − s + 2s Q₂₃/Q₁ times the energy
// a p + p, and burns 1 + s times the hydrogen. The rates are of Caughlan & Fowler (1988), the p + p one of the formula above.
const burning = (rho, T, X, C, O, CN, Z, state, neutrinos, nitrogen) => {
    const T9 = T * 1e-9, t13 = Math.cbrt(T9), t23 = t13 * t13, T8 = 10 * T9, mix = ions(X, C, O, Z), Y = mix.Y, ne = state.ne;
    const charges = (state.theta ?? 1) * ne + rho * mix.square / amu, kT = k * T;
    const ctx = { weak: e2 / (Math.sqrt(kT / (4 * Math.PI * e2 * charges)) * kT), strong: 0.9 * e2 / (Math.cbrt(3 / (4 * Math.PI * ne)) * kT) };
    let pp = 2.57e4 * screen(1, 1, ctx) * (1 + 3.82 * T9 + 1.51 * T9 ** 2 + 0.144 * T9 ** 3 - 0.0114 * T9 ** 4)
        * rho * X * X / t23 * Math.exp(-3.381 / t13), ppRelease = releasePP;
    if (pp > 0 && T9 > 3e-3) {
        const s22 = screen(2, 2, ctx), T9a = T9 / (1 + 0.0495 * T9); // N_A⟨σv⟩ below in cm³ mol⁻¹ s⁻¹, n/N_A in mol cm⁻³
        const he33 = s22 * 6.04e10 / t23 * Math.exp(-12.276 / t13) * (1 + 0.034 * t13 - 0.522 * t23 - 0.124 * T9 + 0.353 * t13 * T9 + 0.213 * t23 * T9);
        const he34 = s22 * 5.61e6 * T9a ** (5 / 6) / T9 ** 1.5 * Math.exp(-12.826 / Math.cbrt(T9a));
        const r = rho * pp / (Q1 / 2), b = rho * Y / 4.002603 * he34, share = b > 0 ? 2 * b / (b + Math.sqrt(b * b + 4 * he33 * amu * r)) : 0;
        const capture = ne * amu * 1.34e-10 / Math.sqrt(T9) * (1 - 0.537 * t13 + 3.86 * t23 + 0.0027 / T9 * Math.exp(2.515e-3 / T9)); // ⁷Be + e⁻, s⁻¹
        const proton = screen(1, 4, ctx) * rho * X / 1.007825 * (3.11e5 / t23 * Math.exp(-10.262 / t13) + 2.53e3 / T9 ** 1.5 * Math.exp(-7.306 / T9)); // ⁷Be + p
        const Q23 = capture + proton > 0 ? (capture * Q2 + proton * Q3) / (capture + proton) : Q2, psi = 1 - share + 2 * share * Q23 / Q1;
        pp *= psi, ppRelease = releasePP * psi / (1 + share);
    }
    const protons = X > 0 && T9 > 2e-3 ? rho * X / mH : 0; // mol cm⁻³
    const cno = protons && protons * CN / (mN * amu) * nitrogen(T9) * screen(1, 7, ctx) * QCNO, joining = protons && protons * onOxygen(T9) * screen(1, 8, ctx);
    const alpha = Y > 0 && T8 > 0.3 ? 5.09e11 * screen(2, 2, ctx) * screen(2, 4, ctx) * rho * rho * Y ** 3 / T8 ** 3 * Math.exp(-44.027 / T8) : 0;
    const carbon = Y > 0 && C > 0 && T9 > 0.03 ? screen(2, 6, ctx) * rho * C * Y * onCarbon(T9) / (48 * amu) * 7.162 * MeV : 0; // reactions per gram and second, times Q
    return { pp, ppRelease, cno, joining, alpha, carbon, neutrino: neutrinos && ne > 0 ? plasmaNeutrinos(rho, T, ne) : 0 };
};

// The temperature gradient of convection by the mixing length theory (Böhm-Vitense 1958, as in Kippenhahn et al. 2012, §7):
// with W = ∇rad − ∇ad and the efficiency U, ζ = ξ − U solves ζ³ + (8U/9)ζ² + (16U²/9)ζ = (8U/9)W and ∇ = ∇ad + ζ² + 2Uζ.
// Efficient convection (U → 0, deep inside) keeps ∇ → ∇ad, inefficient (U ≫ W, near the surface) lets ∇ → ∇rad.
export const mixingLength = (gradRad, gradAd, U) => {
    const W = gradRad - gradAd;
    if (W <= 0) return gradRad;
    if (!(U > 0)) return gradAd;
    const b = 8 * U / 9, c1 = 2 * b * U, d = b * W;
    let z = Math.min(Math.cbrt(d), W / (2 * U)); // above the root, so Newton comes down to it monotonically
    for (let i = 0; i < 100; i++) {
        const dz = (z * z * z + b * z * z + c1 * z - d) / (3 * z * z + 2 * b * z + c1);
        z -= dz;
        if (Math.abs(dz) <= 1e-15 * z) break;
    }
    return gradAd + z * z + 2 * U * z;
};

// MLT++ in the spirit of Paxton et al. (2013, §7.2): in a thin envelope (a giant leaving the asymptotic giant branch, a blue loop,
// a supergiant) the opacity peak of hydrogen ionization would make the radiation in a convective layer carry more than the
// Eddington luminosity of the local opacity, while the mixing length theory leaves convection there too slow to take the rest:
// the gradient steepens until the density rises outward, and no static model holds. Convection is taken to carry the excess,
// as turbulence would: the gradient is held softly below ∇E = ∇rad L_Edd / L = 1 / 4(1 − β), at which the radiation carries
// the Eddington luminosity (with ∇rad = 3κLP / 16πacGmT⁴, L / L_Edd = κL / 4πcGm = 4(1 − β)∇rad). Where the gas pressure rules
// (the Sun: ∇E ~ 2500) it changes nothing.
const eddington = (grad, gradAd, beta) => {
    const excess = grad - gradAd, room = Math.max(1 / (4 * (1 - beta)) - gradAd, 1e-3);
    return gradAd + excess / Math.sqrt(Math.sqrt(1 + (excess / room) ** 4));
};

// On the hot nuclei of 0.6–0.9 Msun, at 100 000–300 000 K, iron makes the outer layers so opaque that the light could hold up more than
// their whole weight. No atmosphere is in balance then, and the layers below are only as a skin that swells to several times the star,
// with next to no gas, as models of Wolf–Rayet stars do, until near 100 000 K there is no such balance either and the skin falls in.
// A real star blows a wind from there. So on a hot star, from 80 000 K and in full from 100 000 K on, the light holds no more than
// 95% of the weight of a layer, coming to that smoothly from 90% on: `holds` of the share that it could. Sooner this rule would take
// years off the crossing of the heaviest nuclei, whose size hangs on what the light holds up
export const hot = Teff => Math.min(1, Math.max(0, (Teff - 8e4) / 2e4));
const holds = share => share < 0.9 ? share : 0.95 - Math.max(0, 1 - share) ** 2 / 0.2;

// Energy released per gram of fuel, the neutrinos taken away: hydrogen burned to helium, of the 26.73 MeV per ⁴He 26.20 in pp I,
// 25.67 in pp II, 19.20 in pp III (burning gives the share of each, ppRelease) and 25.02 in the CNO cycle; helium burned to
// carbon, 7.275 MeV per ¹²C; per gram of oxygen made from carbon and helium, 7.162 MeV per ¹⁶O
const Q1 = 26.20 * MeV, Q2 = 25.67 * MeV, Q3 = 19.20 * MeV, QCNO = 25.02 * MeV;
export const releasePP = Q1 / (4 * mH * amu), releaseCNO = QCNO / (4 * mH * amu);
export const releaseAlpha = 7.275 * MeV / (12 * amu), releaseCarbon = 7.162 * MeV / (15.995 * amu);

// The microphysics of a star of metal fraction Z and initial hydrogen fraction X, by the choices
//   eos: 'saha' (ionization of H and He, degenerate electrons, pressure ionization, Coulomb energy of the ions) or 'ideal' (fully ionized gas)
//   opacity: 'tables' (OPAL and Ferguson et al., electron conduction added) or 'kramers' (formulas)
//   convection: 'mlt' (mixing length theory with ℓ = alpha·H_P, 1.66 from the calibrated Sun) or 'adiabatic' (∇ = ∇ad where
//   convective); mltpp: convection carries what radiation cannot under the Eddington limit (see eddington)
//   neutrinos: whether plasma neutrinos cool the gas
//   nitrogen: S(0) of ¹⁴N(p,γ)¹⁵O, keV b: 1.68 by Solar fusion III; about 3.2 in the works before 2004, such as NACRE
//   overshoot: how far convective cores mix beyond their edge at most, in pressure scale heights (see evolution.overshooting)
// Its functions take the local composition last: the mass fractions of hydrogen X, and of carbon C and oxygen O made by burning
// helium (0 by default); helium is the rest. The radiative opacity counts that carbon and oxygen as metals, up to Z = 0.1, and is
// linear in them between the tables. Only the burning asks for the nuclei of the CNO cycle among the metals, CN; `cycle` tells how
// many there are at the start, and with all the oxygen.
export const createPhysics = ({ X = 0.7, Z = 0.02, eos = 'saha', opacity = 'tables', convection = 'mlt', alpha = 1.66, mltpp = true, neutrinos = true, nitrogen = 1.68, overshoot = 0 } = {}) => {
    const slowest = onNitrogen(nitrogen);
    const gas = eos === 'saha' ? sahaGas(Z) : idealGas(Z);
    const Zs = [Z, ...[0.03, 0.04, 0.06, 0.08, 0.1].filter(z => z > Z + 1e-6)];
    const tables = opacity === 'tables' ? Zs.map(z => tableOpacity(opacityTables(z))) : null;
    const radiative = (rho, T, X, Zeff) => {
        if (!tables) return kramersOpacity(rho, T, X, Zeff);
        const z = Math.min(Zs.at(-1), Zeff);
        let i = 0;
        while (i < Zs.length - 1 && Zs[i + 1] < z) i++;
        if (i === Zs.length - 1 || z <= Zs[0]) return tables[i](rho, T, X);
        const w = (z - Zs[i]) / (Zs[i + 1] - Zs[i]);
        return (1 - w) * tables[i](rho, T, X) + w * tables[i + 1](rho, T, X);
    };
    const physics = {
        settings: { X, Z, eos, opacity, convection, alpha, mltpp, neutrinos, nitrogen, overshoot }, cycle: cycling(Z),
        state: (rho, T, X, C = 0, O = 0) => gas.state(rho, T, X, C, O), pressure: (rho, T, X, C = 0, O = 0) => gas.pressure(rho, T, X, C, O),
        thermo: (rho, T, X, C = 0, O = 0) => gas.thermo(rho, T, X, C, O), // P and u, no derivatives
        // radiative opacity, and with the state of the gas given, conduction added as a parallel path for the heat
        opacity: (rho, T, X, C = 0, O = 0, state = null) => {
            const kr = radiative(rho, T, X, Z + C + O);
            return state && state.ne > 0 ? 1 / (1 / kr + 1 / conductiveOpacity(rho, T, X, C, O, Z, state.ne)) : kr;
        },
        burning: (rho, T, X, C, O, CN, state) => burning(rho, T, X, C, O, CN, Z, state, neutrinos, slowest),
        // ρ at the pressure P and the temperature T (from a guess of ln ρ, if given), T at P and ρ
        density: (P, T, X, C = 0, O = 0, guess = null) => Math.exp(invert(x => Math.log(gas.pressure(Math.exp(x), T, X, C, O)), Math.log(P),
            guess ?? Math.log(Math.max(P - a * T ** 4 / 3, 1e-3 * P) * 0.6 * amu / (k * T)))),
        temperature: (P, rho, X) => Math.exp(invert(x => Math.log(gas.pressure(rho, Math.exp(x), X)), Math.log(P), Math.log(P * 0.6 * amu / (rho * k)))),
        // ∇ of the gas given ∇rad and ∇ad, and for the mixing length its local state: P, T, ρ, κ, cP, δ, β, gravity g; and how far
        // the star is a hot one (see holds; the light could hold 4(1 − β)∇rad of the weight, as in eddington)
        gradient: (gradRad, gradAd, { P, T, rho, kappa, cP, delta, beta, g, hot = 0 }) => {
            const share = 4 * (1 - beta) * gradRad;
            if (hot > 0 && share > 0.9) gradRad *= 1 - hot * (1 - holds(share) / share);
            if (convection !== 'mlt') return Math.min(gradRad, gradAd);
            const H = P / (rho * g), l = alpha * H;
            const grad = mixingLength(gradRad, gradAd, 3 * a * c * T ** 3 / (cP * rho * rho * kappa * l * l) * Math.sqrt(8 * H / (g * delta)));
            return mltpp && grad > gradAd && beta < 1 ? eddington(grad, gradAd, beta) : grad;
        }
    };
    // The photosphere of a star of mass M, radius R and luminosity L, where a grey atmosphere, T⁴ = ¾Teff⁴(τ + ⅔) (Eddington), has
    // τ = 2/3 and T = Teff. Its pressure is the weight of the gas above, dP/dτ = g/κ; the light takes σTeff⁴/c of that, and the
    // rest is integrated for the pressure of the gas from τ = 10⁻³ down, by the trapezoidal rule in ln τ, each step solved for ρ as
    // κ hangs on it (24 steps: to 0.3%; to 0.5% on the hottest nuclei and 1% on giants below 2800 K). The κ of the photosphere will not do for the whole atmosphere: higher up, where there is less
    // H⁻, it is far lower. With it the pressure came out 1.6 times too low in the Sun and up to 5 times in stars that leave the giants
    // at 6000–8000 K, and cool stars 5% too large. On hot stars the light holds no more than 95% of the weight (see holds)
    physics.photosphere = (M, R, L, X) => {
        const T = (L / (4 * Math.PI * sigma * R * R)) ** 0.25, g = G * M / (R * R), light = sigma * T ** 4 / c, top = 1e-3, steps = 24, h = Math.log(2 / 3 / top) / steps;
        let tau = top, t = 0, lnRho = 0, P = 0, push = 0; // of the gas: its pressure, and dP/d ln τ
        const windy = hot(T), held = weight => light < 0.9 * weight ? light : light + windy * (weight * holds(light / weight) - light); // both over τ, dyn/cm²
        const gasAt = x => gas.pressure(Math.exp(x), t, X) - a * t ** 4 / 3, pushAt = x => { const weight = g / physics.opacity(Math.exp(x), t, X); return tau * (weight - held(weight)); };
        for (let i = 0; i <= steps; i++) {
            if (i) tau = top * Math.exp(i * h);
            t = T * (0.75 * (tau + 2 / 3)) ** 0.25;
            if (i) {
                const known = P + h / 2 * push;
                lnRho = invert(x => (gasAt(x) - h / 2 * pushAt(x) - known) / P, 0, lnRho + h / 2);
            } else lnRho = invert(x => { const kappa = physics.opacity(Math.exp(x), t, X); return Math.log((gasAt(x) + top * held(g / kappa)) * kappa); }, Math.log(top * g), Math.log(top * g / 0.34 * 0.6 * amu / (k * t)));
            P = gasAt(lnRho), push = pushAt(lnRho);
        }
        const rho = Math.exp(lnRho);
        return { T, rho, P: gas.pressure(rho, T, X) };
    };
    return physics;
};
