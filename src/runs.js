import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The files of a run, in its folder runs/<start>-tracks or -sun. Every star writes its own as it goes, so that a run can be looked at
// under way, stopped at any time and carried on from where it was:
//   history<name>.jsonl              its history, a record a line, added to every 200 steps
//   state<name>.json                 the state of evolve after them, from which it goes on to the last digit
//   profile<name>-<age in Gyr>.json  its models in full (describe) at the ages asked for
// and at its end:
//   end<name>.json                   its last model in full (profile-end.json for the Sun)
//   restart<name>.json               its state 200–400 steps before the end, to look into a failure from
//   track<name>.json                 why it ended, its steps, failures and seconds; and when it began to throw its envelope off and
//                                    how much there was, if it did
// The name is -<M> for the track of M Msun and empty for the Sun.

const read = path => JSON.parse(readFileSync(path, 'utf8'));
// written aside and then moved into place, so that a run killed meanwhile leaves no half of a file
const place = (path, text) => {
    writeFileSync(`${path}.part`, text);
    renameSync(`${path}.part`, path);
};
const write = (path, data) => place(path, JSON.stringify(data)), lines = records => records.map(r => `${JSON.stringify(r)}\n`).join('');

// a run belongs to one process at a time (run.pid, gone with it): a second one, carrying on a run that still goes, would garble its files
const claim = dir => {
    const file = join(dir, 'run.pid'), owner = existsSync(file) ? +readFileSync(file, 'utf8') : null;
    let alive = false;
    try { alive = owner > 0 && process.kill(owner, 0); } catch (error) { alive = error.code === 'EPERM'; }
    if (alive) throw new Error(`${dir} still runs as process ${owner}; stop it first (or delete run.pid there, if that process is another program)`);
    writeFileSync(file, String(process.pid));
    process.on('exit', () => rmSync(file, { force: true }));
    return dir;
};

// the folder of a run starting now, with its config: named by the time, and by a number if another one started within the same second
export const newRun = (runsPath, kind, config) => {
    const stamp = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-');
    mkdirSync(runsPath, { recursive: true });
    for (let n = 1; ; n++) {
        const dir = join(runsPath, `${stamp}${n > 1 ? `.${n}` : ''}${kind ? `-${kind}` : ''}`);
        try { mkdirSync(dir); } catch (error) { if (error.code === 'EEXIST') continue; throw error; }
        writeFileSync(join(dir, 'config.json'), JSON.stringify(config, null, 4));
        return claim(dir);
    }
};

// the folder of a run to carry on
export const oldRun = dir => {
    if (!existsSync(join(dir, 'config.json'))) throw new Error(`no run in ${dir}`);
    return claim(dir);
};

// the first `count` records of a history; a last line cut short by a kill is no record
export const readHistory = (path, count = Infinity) => {
    const text = readFileSync(path, 'utf8'), whole = text.slice(0, text.lastIndexOf('\n') + 1);
    return whole.split('\n').slice(0, Math.min(count, Number.MAX_SAFE_INTEGER)).filter(Boolean).map(line => JSON.parse(line));
};

// What a star keeps on disk: `start`, the state it left there, if it did, to go on from; what evolve calls as it goes; and `finish`,
// which writes the rest and returns the track in brief, its history left in its file
export const keeper = (dir, name, M) => {
    const file = kind => join(dir, kind), history = file(`history${name}.jsonl`), state = file(`state${name}.json`), track = file(`track${name}.json`);
    const start = existsSync(state) ? read(state) : null, began = performance.now();
    if (start) start.history = readHistory(history, start.steps + 1);
    if (start && start.history.length <= start.steps) throw new Error(`${history} ends before the state in ${state}, at step ${start.history.length - 1} of ${start.steps}`);
    place(history, lines(start?.history ?? [])); // the records past the state go: their steps will be taken again
    rmSync(track, { force: true });
    let written = start?.history.length ?? 0, last = start?.history.at(-1);
    const seconds = () => (start?.seconds ?? 0) + (performance.now() - began) / 1000;
    const onKeep = (now, records) => {
        const back = written && records[written - 1] !== last; // a star that went back has other records since
        if (!back) appendFileSync(history, lines(records.slice(written)));
        write(state, { ...now, seconds: seconds() });
        if (back) place(history, lines(records)); // after the state: the old history begins with the same records up to it
        written = records.length, last = records.at(-1);
    };
    const onProfile = p => write(file(p.last ? (name ? `end${name}.json` : 'profile-end.json') : `profile${name}-${+(p.age / 1e9).toFixed(3)}.json`), p);
    const finish = ({ reason, error, steps, failures, thrown, history: records, restart, state: end }) => {
        if (!error) onKeep(end, records);
        if (restart) write(file(`restart${name}.json`), restart);
        const brief = { M, reason, error, steps, failures, ...thrown ? { thrown } : {}, seconds: seconds() };
        write(track, brief);
        return { ...brief, last: records?.at(-1) };
    };
    return { start, onKeep, onProfile, finish };
};

// a star of a run, ended or under way, with its history; null if it has not begun
const readStar = (dir, name) => {
    const history = join(dir, `history${name}.jsonl`), track = join(dir, `track${name}.json`), state = join(dir, `state${name}.json`);
    if (existsSync(track)) { const t = read(track); return { ...t, history: t.history ?? (existsSync(history) ? readHistory(history) : []) }; }
    if (!existsSync(state)) return null;
    const { steps, failures, thrown, seconds } = read(state);
    return { reason: 'under way', steps, failures, ...thrown ? { thrown } : {}, seconds, history: readHistory(history, steps + 1) };
};

// the tracks of a run by mass (runs made before the stars wrote their own files have them all in tracks.json)
export const readTracks = dir => existsSync(join(dir, 'tracks.json')) ? read(join(dir, 'tracks.json'))
    : read(join(dir, 'config.json')).tracks.masses.map(M => ({ M, ...readStar(dir, `-${M}`) })).filter(t => t.history?.length || t.error);

// the run of the Sun: its calibration (sun.json), the star and its profiles by age, the last model last
export const readSun = dir => {
    const calibration = read(join(dir, 'sun.json')), star = calibration.history ? {} : readStar(dir, '');
    const profiles = readdirSync(dir).filter(f => /^profile-.*\.json$/.test(f)).map(f => read(join(dir, f))).sort((a, b) => (a.last ? 1 : 0) - (b.last ? 1 : 0) || a.age - b.age);
    return { ...calibration, ...star, seconds: (calibration.seconds ?? 0) + (star.seconds ?? 0), profiles };
};
