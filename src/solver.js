// Newton–Raphson iterations of the Henyey method. The unknowns come in nb blocks of nv, and the residuals of block k depend only on
// the unknowns of blocks k − 1, k and k + 1, so the Jacobian is block-tridiagonal: A_k δ_{k−1} + B_k δ_k + C_k δ_{k+1} = −F_k.
// The Jacobian comes from finite differences: one unknown perturbed in every third block at once yields a column of the three
// blocks of every row, so 3·nv calls of the residuals make it whole.

// solves W x = rhs in place by Gauss–Jordan with partial pivoting: W is nv rows of `width` numbers, the first nv columns the matrix,
// the rest the right-hand sides
const gaussJordan = (W, nv, width) => {
    for (let p = 0; p < nv; p++) {
        let best = p;
        for (let r = p + 1; r < nv; r++) if (Math.abs(W[r * width + p]) > Math.abs(W[best * width + p])) best = r;
        if (W[best * width + p] === 0) throw new Error('singular block of the Jacobian');
        if (best !== p) for (let c = 0; c < width; c++) [W[p * width + c], W[best * width + c]] = [W[best * width + c], W[p * width + c]];
        const pivot = W[p * width + p];
        for (let c = p; c < width; c++) W[p * width + c] /= pivot;
        for (let r = 0; r < nv; r++) if (r !== p) {
            const f = W[r * width + p];
            if (f !== 0) for (let c = p; c < width; c++) W[r * width + c] -= f * W[p * width + c];
        }
    }
};

// δ of the block-tridiagonal system by block elimination down and substitution back up
const blockSolve = (A, B, C, F, delta, nb, nv) => {
    const nn = nv * nv, width = 2 * nv + 1, W = new Float64Array(nv * width), Gm = new Float64Array(nb * nn), g = new Float64Array(nb * nv);
    for (let kb = 0; kb < nb; kb++) {
        const o = kb * nn, prev = (kb - 1) * nn;
        for (let r = 0; r < nv; r++) {
            for (let c = 0; c < nv; c++) {
                let s = B[o + r * nv + c];
                if (kb > 0) for (let i = 0; i < nv; i++) s -= A[o + r * nv + i] * Gm[prev + i * nv + c];
                W[r * width + c] = s;
                W[r * width + nv + c] = kb < nb - 1 ? C[o + r * nv + c] : 0;
            }
            let s = -F[kb * nv + r];
            if (kb > 0) for (let i = 0; i < nv; i++) s -= A[o + r * nv + i] * g[(kb - 1) * nv + i];
            W[r * width + 2 * nv] = s;
        }
        gaussJordan(W, nv, width);
        for (let r = 0; r < nv; r++) {
            for (let c = 0; c < nv; c++) Gm[o + r * nv + c] = W[r * width + nv + c];
            g[kb * nv + r] = W[r * width + 2 * nv];
        }
    }
    for (let kb = nb - 1; kb >= 0; kb--) for (let r = 0; r < nv; r++) {
        let s = g[kb * nv + r];
        if (kb < nb - 1) for (let c = 0; c < nv; c++) s -= Gm[kb * nn + r * nv + c] * delta[(kb + 1) * nv + c];
        delta[kb * nv + r] = s;
    }
};

// Iterates y (changed in place) until the largest correction, each measured by scale(i, y), falls below tolerance. residual(y, F,
// base) fills F, base false for the perturbed points of the Jacobian (so it may keep what it computes for the others); step(i, y)
// is the finite-difference step of unknown i; chain(A, B, C, F, y), if given, works the derivatives over before they are used; a
// correction larger than maxStep (in its scale) of an unknown for which damped(i) holds is shortened as a whole, and so is one
// longer than the share of it that limit(δ), if given, allows; it is halved again while the residuals come out non-finite. After
// eight rounds a correction that comes back to the unknown it was at two rounds before, as large as it was then, is halved too: such
// a cycle between two points, as over the bend of ∇ at the edge of a convective zone, would never end by itself. A correction below
// noise(i), 0 by default, that no longer falls, by half a round, is what rounding leaves, and does as well. Five corrections above 1
// in a row after `patience` rounds (without end by default) tell that there is nothing to be found, and end the search.
export const newton = ({ y, nb, nv, residual, step, scale, damped = () => true, limit = () => 1, chain = () => {}, maxStep = 0.5, tolerance = 1e-10, noise = () => 0, patience = Infinity, maxIterations = 100, ...options }) => {
    const n = nb * nv, F = new Float64Array(n), Fp = new Float64Array(n), yp = new Float64Array(n), h = new Float64Array(n);
    const A = new Float64Array(nb * nv * nv), B = new Float64Array(nb * nv * nv), C = new Float64Array(nb * nv * nv);
    const delta = new Float64Array(n), y0 = new Float64Array(n), finite = F => F.every(Number.isFinite), rounds = [];
    residual(y, F, true);
    if (!finite(F)) {
        const bad = F.findIndex(x => !Number.isFinite(x)), error = new Error(`the residuals of the starting point are not finite: equation ${bad % nv} of block ${Math.floor(bad / nv)}`);
        error.block = Math.floor(bad / nv);
        throw error;
    }
    for (let iteration = 1; iteration <= maxIterations; iteration++) {
        for (let i = 0; i < n; i++) h[i] = step(i, y);
        for (let color = 0; color < 3; color++) for (let j = 0; j < nv; j++) {
            yp.set(y);
            for (let kb = color; kb < nb; kb += 3) yp[kb * nv + j] += h[kb * nv + j];
            residual(yp, Fp, false);
            if (!finite(Fp)) {
                const bad = Fp.findIndex(x => !Number.isFinite(x)), error = new Error(`a perturbed residual is not finite: equation ${bad % nv} of block ${Math.floor(bad / nv)}, unknown ${j} perturbed`);
                error.block = Math.floor(bad / nv);
                throw error;
            }
            for (let kb = 0; kb < nb; kb++) {
                const offset = ((color - kb) % 3 + 3) % 3, kp = offset === 0 ? kb : offset === 1 ? kb + 1 : kb - 1;
                if (kp < 0 || kp >= nb) continue;
                const J = offset === 0 ? B : offset === 1 ? C : A, hj = h[kp * nv + j];
                for (let r = 0; r < nv; r++) J[kb * nv * nv + r * nv + j] = (Fp[kb * nv + r] - F[kb * nv + r]) / hj;
            }
        }
        chain(A, B, C, F, y);
        blockSolve(A, B, C, F, delta, nb, nv);
        let worst = 0, worstAt = 0, largest = 0;
        for (let i = 0; i < n; i++) {
            const d = Math.abs(delta[i]) / scale(i, y);
            if (!(d <= worst)) worst = d, worstAt = i;
            if (damped(i) && !(d <= largest)) largest = d;
        }
        if (!Number.isFinite(worst)) throw new Error('the Newton correction is not finite');
        rounds.push({ worst, worstAt });
        const before = rounds.at(-3), cycle = iteration > 8 && before.worstAt === worstAt && Math.abs(worst / before.worst - 1) < 0.3;
        let factor = Math.min(1, maxStep / largest, limit(delta)) * (cycle ? 0.5 : 1);
        y0.set(y);
        for (let tries = 0; ; tries++) {
            for (let i = 0; i < n; i++) y[i] = y0[i] + factor * delta[i];
            residual(y, F, true);
            if (finite(F)) break;
            if (tries === 40) throw new Error('the residuals stay non-finite along the Newton correction');
            factor /= 2;
        }
        options.onIteration?.(iteration, worst, worstAt % nv, Math.floor(worstAt / nv), factor);
        if (worst < tolerance || worst < noise(worstAt) && iteration > 1 && worst > rounds.at(-2).worst / 2) return { iterations: iteration, correction: worst };
        if (iteration === maxIterations || iteration >= patience + 5 && rounds.slice(-5).every(r => r.worst > 1)) {
            const error = new Error(`no convergence in ${iteration} iterations: correction ${worst.toExponential(2)} at unknown ${worstAt % nv} of block ${Math.floor(worstAt / nv)}`);
            error.block = Math.floor(worstAt / nv);
            throw error;
        }
    }
};
