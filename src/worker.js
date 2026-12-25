import { parentPort } from 'node:worker_threads';
import { createPhysics } from './physics.js';
import { evolve } from './evolution.js';
import { keeper } from './runs.js';

// A thread of the pool: evolves one star a message, { M, physics (its settings), options (of evolve), save }; the physics of the last
// settings is kept, as building the opacity tables takes a while. With `save`, { dir, name }, the star writes its files as it goes
// (runs.js), goes on from the state it finds there, and answers with the track in brief; without it, with all evolve returns
let physics = null, key = '';
parentPort.on('message', ({ M, physics: settings, options, save = null }) => {
    if (JSON.stringify(settings) !== key) physics = createPhysics(settings), key = JSON.stringify(settings);
    const began = performance.now();
    let result, files = null;
    try {
        files = save && keeper(save.dir, save.name, M);
        result = evolve(M, physics, files ? { ...options, start: files.start, onKeep: files.onKeep, onProfile: files.onProfile } : options);
    } catch (error) {
        result = { M, error: error.message };
    }
    parentPort.postMessage(files ? files.finish(result) : { ...result, seconds: (performance.now() - began) / 1000 });
});
