# Documentation

The [readme](../readme.md) at the root describes, stage by stage, what the model does, how good it is, its settings and its
outputs. These pages are the engineering notebook behind it: how the code works, what was tried and why, and what comes next.

| Page | What it holds |
|---|---|
| [report.md](report.md) | The work so far, stage by stage: what was built, the results against the literature, the reports and the sources |
| [architecture.md](architecture.md) | The code: modules, data structures, the equations and how a time step goes, conventions and units |
| [numerics.md](numerics.md) | The numerical problems met, their causes and fixes, and the attempts that failed, so they need not be tried again |
| [running.md](running.md) | Running, timing, memory; carrying a run on, looking into a failure, drawing reports again, comparing runs |
| [limits.md](limits.md) | Every known limit: what it costs the model, what lifting it would take, whether it can wait; where the model and others disagree, and why |
| [roadmap.md](roadmap.md) | Open problems with what is known about them, and the next stages |
| [references.md](references.md) | The works to check the model against at every step, stage by stage: what each gives to compare with, and where the model stands against them |

## Getting started

1. Read the status at the top of [report.md](report.md) and the open problems in [roadmap.md](roadmap.md).
2. Check that everything works: `npm run checks` (under four minutes). Run it again after any change of the code.
3. Before a long run, read [running.md](running.md): what each run takes in hours and memory on the development laptop.
4. Before changing the numerics, read [numerics.md](numerics.md): several reasonable-looking fixes made things worse.
5. To work on a failure, start from the state kept before it (`restart-<M>.json` of a run of tracks, `restart.json` of the Sun;
   see [running.md](running.md)) rather than from the zero-age main sequence: an hour of the run comes down to a minute.
