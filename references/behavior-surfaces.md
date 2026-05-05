# Behavior Surfaces

Use this map to inspect the smallest plausible file set first.

## Runtime Layers

| Layer | Owns | Typical evidence |
| --- | --- | --- |
| Langfuse | datasets, experiment runs, traces, scores, evaluator behavior | run ids, traces, scores, evaluator config |
| Eval runner | case orchestration, simulator loop, local artifacts, comparability | summaries, transcripts, result JSON |
| Bridge / transport | channel transport, outbox capture, delivery ids | health, events, outbox, channel ids |
| OpenClaw runtime | event routing, tool execution, skill loading | sessions, logs, prompt/snapshot evidence |
| Target agent workspace | persona, policy, skill contracts, lessons, memory | Git diffs in docs, skills, references |
| Session snapshot | actual skills exposed in existing sessions | `skillsSnapshot`, `skillFilter`, prompt hash |

## Symptom To First Surfaces

| Symptom | First surfaces to inspect |
| --- | --- |
| Robotic tone, weak human feel, or weak judgment | core voice/judgment docs, relevant answer skill, lessons |
| Wrong send/routing behavior | top-level agent operating law, action skill, bridge/outbox evidence |
| Delayed first response or timeout | runner timing, bridge events, runtime logs, action skill |
| State update omitted | top-level workflow rules, data/action skill, memory |
| Handoff or follow-up omitted | operating law, handoff/follow skill, evidence of trigger selection |
| Wrong knowledge or unsafe answer | knowledge docs, answer skill, source/retrieval evidence |
| Score changed but transcript looks similar | eval dataset, evaluator prompt/config, runner mode, judge model |
| Local fix did not affect run | deployment SHA, runtime config, session snapshot |

## Evidence But Not Always Cause

- Memory and lessons may be live behavior, or just records of prior failures.
- Testcases, verification docs, and Langfuse datasets can change scores without changing agent behavior.
- Review notes and planning docs are useful history, not live policy unless referenced by live docs.
- Current files can be newer than the prompt exposed through a session snapshot.
- A skill cannot cause a trace if it was not loaded or selected, unless its description influenced selection in the loaded snapshot.

## Broaden Only When Needed

Start with the surface that matches the symptom. Broaden to bridge, runner, runtime, or Langfuse only when evidence shows timing, routing, missing outbox, tool failure, score drift, or runtime mismatch.
