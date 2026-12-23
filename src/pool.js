import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

// Runs tasks on worker threads (worker.js), as many at once as there are threads; resolves to their results in order. The states of the
// cells live for a call or two, and V8 lets that garbage grow: a young generation of 16 MB instead of the default saves 80 MB of 180 a
// thread and costs 4% of the time
export const runAll = (tasks, threads = availableParallelism(), onDone) => new Promise((resolve, reject) => {
    const results = new Array(tasks.length), workers = [];
    let next = 0, done = 0;
    const feed = worker => {
        if (next >= tasks.length) return worker.terminate();
        const index = next++;
        worker.once('message', result => {
            results[index] = result, done++;
            onDone?.(result, done, tasks.length);
            if (done < tasks.length) return feed(worker);
            for (const w of workers) w.terminate();
            resolve(results);
        });
        worker.postMessage(tasks[index]);
    };
    for (let i = 0; i < Math.min(threads, tasks.length); i++) {
        const worker = new Worker(new URL('./worker.js', import.meta.url), { resourceLimits: { maxYoungGenerationSizeMb: 16 } });
        worker.on('error', reject);
        workers.push(worker);
        feed(worker);
    }
    if (!tasks.length) resolve(results);
});
