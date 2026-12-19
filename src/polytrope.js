// Polytropes P = K ρ^(1 + 1/n) with ρ = ρc θⁿ: the Lane–Emden equation (1/ξ²) d/dξ (ξ² dθ/dξ) = −θⁿ, θ(0) = 1, θ'(0) = 0,
// integrated by RK4 from a series start; the surface ξ₁ is the first zero of θ, approached with ever smaller steps

const derivative = (n, xi, theta, dtheta) => -(Math.max(theta, 0) ** n) - 2 * dtheta / xi;

const rk4 = (n, xi, theta, dtheta, h) => {
    const k1 = dtheta, l1 = derivative(n, xi, theta, dtheta);
    const k2 = dtheta + h / 2 * l1, l2 = derivative(n, xi + h / 2, theta + h / 2 * k1, k2);
    const k3 = dtheta + h / 2 * l2, l3 = derivative(n, xi + h / 2, theta + h / 2 * k2, k3);
    const k4 = dtheta + h * l3, l4 = derivative(n, xi + h, theta + h * k3, k4);
    return [theta + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4), dtheta + h / 6 * (l1 + 2 * l2 + 2 * l3 + l4)];
};

// the solution as arrays of ξ, θ, θ' up to the surface (its last point) or up to xiMax when there is none (n ≥ 5), and its constants:
// mass = −ξ₁²θ'(ξ₁), densityContrast = ρc / ρ̄, pressureFactor W: Pc = W G M² / R⁴
export const laneEmden = (n, { step = 1e-3, xiMax = 30 } = {}) => {
    let x = step, h = step;
    let t = 1 - x * x / 6 + n * x ** 4 / 120 - n * (8 * n - 5) * x ** 6 / 15120;
    let p = -x / 3 + n * x ** 3 / 30 - n * (8 * n - 5) * x ** 5 / 2520;
    const xi = [0, x], theta = [1, t], dtheta = [0, p];
    let surface = null;
    while (x < xiMax) {
        const [t1, p1] = rk4(n, x, t, p, h);
        if (t1 > 0) {
            x += h, t = t1, p = p1;
            xi.push(x), theta.push(t), dtheta.push(p);
        } else if (h > 1e-14 * x) h /= 2;
        else {
            surface = { xi: x + h * t / (t - t1), dtheta: p };
            xi.push(surface.xi), theta.push(0), dtheta.push(p);
            break;
        }
    }
    const solution = { n, xi: Float64Array.from(xi), theta: Float64Array.from(theta), dtheta: Float64Array.from(dtheta), surface };
    if (surface) Object.assign(solution, {
        mass: -(surface.xi ** 2) * surface.dtheta,
        densityContrast: -surface.xi / (3 * surface.dtheta),
        pressureFactor: 1 / (4 * Math.PI * (n + 1) * surface.dtheta ** 2)
    });
    return solution;
};

// ξ / ξ₁ and θ at the mass fraction q of a polytrope with a surface, linear between the points of the solution; the mass above,
// p = 1 − q, is passed apart to keep its digits near the surface, where θ^(n+1) → (n + 1) θ'(ξ₁)² p
export const atMassFraction = (solution, q, p = 1 - q) => {
    const { n, xi, theta, dtheta, mass, surface } = solution, last = xi.length - 1, fraction = i => -xi[i] * xi[i] * dtheta[i] / mass;
    if (q <= 0) return { x: 0, theta: 1 };
    if (p <= 0) return { x: 1, theta: 0 };
    if (q > fraction(last - 1)) {
        const t = ((n + 1) * surface.dtheta ** 2 * p) ** (1 / (n + 1));
        return { x: 1 + t / (surface.dtheta * surface.xi), theta: t };
    }
    let lo = 0, hi = last;
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (fraction(mid) < q) lo = mid; else hi = mid;
    }
    const w = (q - fraction(lo)) / (fraction(hi) - fraction(lo));
    return { x: (xi[lo] + w * (xi[hi] - xi[lo])) / xi[last], theta: theta[lo] + w * (theta[hi] - theta[lo]) };
};
