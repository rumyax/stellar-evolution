import { parentPort } from 'node:worker_threads';
import { createPhysics } from './physics.js';
import { evolve } from './evolution.js';

// A thread of the pool: evolves one star a message, { M, physics (its settings), options (of evolve) }; the physics of the
// last settings is kept, as building the opacity tables takes a while
let physics = null, key = '';
parentPort.on('message', ({ M, physics: settings, options }) => {
    if (JSON.stringify(settings) !== key) physics = createPhysics(settings), key = JSON.stringify(settings);
    const started = performance.now();
    try {
        parentPort.postMessage({ ...evolve(M, physics, options), seconds: (performance.now() - started) / 1000 });
    } catch (error) {
        parentPort.postMessage({ M, error: error.message, seconds: (performance.now() - started) / 1000 });
    }
});
