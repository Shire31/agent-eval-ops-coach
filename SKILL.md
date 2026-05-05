---
name: agent-eval-ops-coach
description: Operate a self-hosted Langfuse plus eval-runner stack and coach evidence-backed agent iteration. Use when Codex needs to inspect or edit eval cases, operate Langfuse datasets/runs/scores, modify evaluator prompts, start experiments, inspect experiment results, attribute single-case or multi-case agent failures, or update an agent workspace using Git history and minimal iteration principles.
---

# Agent Eval Ops Coach

Use this skill as a single portable entry point for agent evaluation operations and agent improvement coaching. It replaces separate eval-operation and attribution-only skills.

This is an operator skill, not a live customer-facing skill. Never expose its diagnostic language, secrets, or raw sensitive customer data to end users.

## Core Contract

Provide six capabilities:

1. **Understand the target agent.** Reconstruct the agent from its workspace docs, skills, memory, runtime snapshots, artifacts, and Git history.
2. **Operate Langfuse.** Inspect datasets, dataset items, experiment runs, scores, and score configs on a self-hosted Langfuse instance.
3. **Operate the eval runner.** Run health checks, start experiments, inspect local artifacts, and read run status.
4. **Manage eval cases.** View, validate, edit, and upload eval datasets while keeping case input separate from evaluator-owned rubrics.
5. **Manage evaluator prompts.** Locate evaluator prompt/code surfaces, edit them only when evidence shows measurement is wrong, and verify score behavior after the change.
6. **Coach iteration.** Attribute failures and propose or implement the smallest evidence-backed update using the bundled iteration principles reference.

## Required Configuration

Ask for only the variables needed for the user's intent. Run `doctor --json` first when possible, because existing env files may already provide values.
`doctor` is capability-aware: missing Langfuse or bridge credentials should not block local coaching or Git attribution when the target workspace is available.

Minimum for local coaching:

- `AGENT_EVAL_WORKSPACE_DIR`: target agent workspace with docs, skills, memory, and Git history.

Required for Langfuse operations:

- `WA_AGENT_EVAL_RUNNER_DIR`: local checkout of `wa-agent-eval-runner`.
- `LANGFUSE_BASE_URL`: self-hosted Langfuse URL. Reject `cloud.langfuse.com`.
- `LANGFUSE_PUBLIC_KEY`
- `LANGFUSE_SECRET_KEY`

Required to start experiments:

- `BRIDGE_EVAL_BASE_URL`
- `BRIDGE_EVAL_API_TOKEN`
- Langfuse variables above

Required for LLM customer simulation or LLM evaluator scores:

- `EVAL_LLM_BASE_URL`
- `EVAL_CUSTOMER_SIM_MODEL`
- `EVAL_JUDGE_MODEL` if quality judge scores are required
- `EVAL_LLM_API_KEY` only when the endpoint requires it

Useful optional variables:

- `AGENT_EVAL_AGENT_ID`
- `OPENCLAW_HOME`
- `OPENCLAW_REPO_DIR`
- `WA_FEISHU_BRIDGE_DIR`
- `EVAL_ARTIFACT_DIR`
- `EVAL_LANGFUSE_DATASET_NAME`
- `EVAL_LANGFUSE_DATASET_VERSION`
- `EVAL_EXPERIMENT_NAME`
- `EVAL_EXPERIMENT_DESCRIPTION`
- `EVAL_MAX_CONCURRENCY`

## Hard Rules

- Start from evidence, not a guessed fix.
- Keep Langfuse self-hosted. Reject `cloud.langfuse.com`.
- Never print `LANGFUSE_SECRET_KEY`, `LANGFUSE_PUBLIC_KEY`, bridge tokens, LLM keys, real phone numbers, or raw customer contact data.
- Helper outputs redact customer contacts by default. Use `--unsafe-raw-output` only for private local inspection when exact case JSON is required; do not copy that output into reports.
- Never pass secrets as CLI flags. Use environment variables or an env file.
- Run dry-run before upload or experiment launch when the target dataset/config is unfamiliar.
- Treat eval case edits as immutable dataset versions. `upload-dataset` creates versioned item ids and refuses to overwrite existing ids; bump `datasetVersion` or use a new dataset name for changed cases.
- Do not delete datasets, runs, traces, scores, or local artifacts unless the user explicitly confirms the exact target.
- Never run evals against real WhatsApp delivery. Use the eval bridge healthcheck/preflight.
- Separate execution health, score production, evaluator quality, agent behavior, and runtime snapshot provenance.
- Do not modify agent docs until attribution identifies a clear Why and minimum change surface.
- Do not modify evaluator prompts when the agent behavior is the actual failure.

## Helper Quick Start

Resolve the installed skill path first:

```bash
node "${CODEX_HOME:-$HOME/.codex}/skills/agent-eval-ops-coach/scripts/agent_eval_ops_coach.mjs" help
```

When working from this repository, run:

```bash
node scripts/agent_eval_ops_coach.mjs doctor --json
node scripts/agent_eval_ops_coach.mjs env-vars
node scripts/agent_eval_ops_coach.mjs datasets --json
node scripts/agent_eval_ops_coach.mjs dataset --dataset <dataset> --json
node scripts/agent_eval_ops_coach.mjs cases --file /path/to/eval-dataset.json --case-id <case-id>
node scripts/agent_eval_ops_coach.mjs upload-dataset --dataset <dataset> --file /path/to/eval-dataset.json --dry-run
node scripts/agent_eval_ops_coach.mjs cases --file /path/to/eval-dataset.json --case-id <case-id> --raw --unsafe-raw-output
node scripts/agent_eval_ops_coach.mjs prompt-candidates --json
node scripts/agent_eval_ops_coach.mjs start-run --dataset <dataset> --dry-run
node scripts/agent_eval_ops_coach.mjs status --run-id <run-id> --json
node scripts/agent_eval_ops_coach.mjs runs --dataset <dataset> --json
node scripts/agent_eval_ops_coach.mjs scores --dataset <dataset> --run-name <run-id> --json
node scripts/agent_eval_ops_coach.mjs behavior-files --json
node scripts/agent_eval_ops_coach.mjs git-window --baseline <good-ref> --candidate <bad-ref> --paths all
node scripts/agent_eval_ops_coach.mjs runtime-snapshot --agent-id <agent-id> --json
node scripts/agent_eval_ops_coach.mjs intake --input /path/to/evidence
```

## Workflow

1. **Classify intent.**
   - Case authoring/editing
   - Langfuse inspection/upload
   - Experiment launch/status/results
   - Evaluator prompt modification
   - Single-case attribution
   - Multi-case experiment attribution
   - Agent workspace iteration
2. **Discover configuration.** Run `doctor --json`. Ask for missing variables only after checking current env and runner `.env`.
3. **Read memory.** Read [references/LESSONS.md](references/LESSONS.md) before attribution or iteration.
   For any agent behavior iteration, also read [references/agent-iteration-principles.md](references/agent-iteration-principles.md). Do not depend on the target workspace containing an iteration-principles skill.
4. **Collect evidence.** Read [references/evidence-intake.md](references/evidence-intake.md), then use the smallest query or artifact:
   - local dataset: `cases`
   - local runner artifact: `artifact-summary` or `status`
   - Langfuse dataset/runs/scores: `dataset`, `runs`, `scores`
   - screenshots: extract visible identifiers, then query Langfuse/artifacts when possible
5. **Interpret results.** Use [references/result-interpretation.md](references/result-interpretation.md).
6. **Edit eval cases if needed.** Use [references/eval-case-format.md](references/eval-case-format.md). Validate with `cases --file`.
   When re-uploading edited cases, bump `datasetVersion` first; do not mutate an already-uploaded item id.
7. **Edit evaluator prompt if needed.** Use `prompt-candidates`, inspect the owning file, make a scoped edit, then rerun a small representative experiment.
8. **Attribute behavior.** For one case use [references/attribution-method.md](references/attribution-method.md). For a run or cohort use [references/multi-case-attribution.md](references/multi-case-attribution.md). Use [references/behavior-surfaces.md](references/behavior-surfaces.md) plus `behavior-files` / `git-window` to inspect the smallest plausible file set.
9. **Coach agent iteration.** Use [references/coach-method.md](references/coach-method.md) plus [references/agent-iteration-principles.md](references/agent-iteration-principles.md). Do not reference or require a live iteration-principles skill from the target workspace.
10. **Report.** Use [references/report-template.md](references/report-template.md). Include evidence, comparability, root cause, files changed or proposed, verification, and residual risk.

## Update Mode

If the user only asks "why did this happen", diagnose and propose. If the user asks to implement, make scoped edits in the correct repo:

- eval case or dataset changes go in the eval dataset source repo/file
- evaluator prompt changes go in the evaluator/runner repo
- agent behavior changes go in the target agent workspace
- coach-skill lessons go in this skill repo

Do not commit, push, deploy, or refresh runtime snapshots unless the user explicitly asks.

## Output Standard

Always include:

- configuration/evidence used
- what was missing
- whether execution and scoring evidence are comparable
- customer-visible failure
- likely failing layer
- Git/history explanation when agent behavior is implicated
- smallest change direction
- verification plan
