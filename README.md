# Agent Eval Ops Coach

Standalone Codex skill repository for operating an agent evaluation loop:

- inspect and update eval cases
- operate self-hosted Langfuse datasets, runs, scores, and score configs
- start and inspect `wa-agent-eval-runner` experiments
- locate evaluator prompts and guide safe prompt edits
- attribute single-case or multi-case failures
- coach minimal, evidence-backed agent iteration

The skill is intentionally portable. Install or symlink this repository as a Codex skill, then configure a small set of environment variables for the target agent and eval stack.
It includes `references/agent-iteration-principles.md`, so coaching does not depend on the target agent workspace having a separate iteration-principles skill installed.

## Required Variables By Capability

Minimum for local coaching:

- `AGENT_EVAL_WORKSPACE_DIR`: target agent workspace containing its docs, skills, memory, and Git history.

Required for Langfuse operations:

- `WA_AGENT_EVAL_RUNNER_DIR`: local checkout of `wa-agent-eval-runner`.
- `LANGFUSE_BASE_URL`: self-hosted Langfuse URL. `cloud.langfuse.com` is rejected.
- `LANGFUSE_PUBLIC_KEY`
- `LANGFUSE_SECRET_KEY`

Required to start experiments:

- all Langfuse variables above
- `BRIDGE_EVAL_BASE_URL`
- `BRIDGE_EVAL_API_TOKEN`

Required for simulated customer turns or LLM evaluator scores:

- `EVAL_LLM_BASE_URL`
- `EVAL_CUSTOMER_SIM_MODEL`
- `EVAL_JUDGE_MODEL` if quality judge scores should be produced
- `EVAL_LLM_API_KEY` only if the endpoint requires it

Useful optional variables:

- `AGENT_EVAL_AGENT_ID`: OpenClaw agent id, for example `customer-service`.
- `OPENCLAW_HOME`: OpenClaw runtime home for session snapshot checks.
- `OPENCLAW_REPO_DIR`: OpenClaw source checkout.
- `WA_FEISHU_BRIDGE_DIR`: bridge checkout.
- `EVAL_ARTIFACT_DIR`
- `EVAL_LANGFUSE_DATASET_NAME`
- `EVAL_LANGFUSE_DATASET_VERSION`
- `EVAL_EXPERIMENT_NAME`
- `EVAL_EXPERIMENT_DESCRIPTION`
- `EVAL_MAX_CONCURRENCY`

`doctor --json` reports `availableCapabilities` and per-capability missing checks. Missing Langfuse or bridge credentials do not make local coaching unusable when `AGENT_EVAL_WORKSPACE_DIR` is configured.

## Helper

```bash
node scripts/agent_eval_ops_coach.mjs help
node scripts/agent_eval_ops_coach.mjs env-vars
node scripts/agent_eval_ops_coach.mjs doctor --json
node scripts/agent_eval_ops_coach.mjs datasets --json
node scripts/agent_eval_ops_coach.mjs dataset --dataset <name> --json
node scripts/agent_eval_ops_coach.mjs cases --file /path/to/eval-dataset.json --case-id <id>
node scripts/agent_eval_ops_coach.mjs upload-dataset --dataset <name> --file /path/to/eval-dataset.json --dry-run
node scripts/agent_eval_ops_coach.mjs cases --file /path/to/eval-dataset.json --case-id <id> --raw --unsafe-raw-output
node scripts/agent_eval_ops_coach.mjs prompt-candidates --json
node scripts/agent_eval_ops_coach.mjs start-run --dataset <name> --dry-run
node scripts/agent_eval_ops_coach.mjs status --run-id <id> --json
node scripts/agent_eval_ops_coach.mjs scores --dataset <name> --run-name <run-id> --json
node scripts/agent_eval_ops_coach.mjs behavior-files --json
node scripts/agent_eval_ops_coach.mjs git-window --baseline <good-ref> --candidate <bad-ref> --paths all
node scripts/agent_eval_ops_coach.mjs runtime-snapshot --agent-id <agent-id> --json
node scripts/agent_eval_ops_coach.mjs intake --input /path/to/evidence
```

Tokens and keys must come from environment variables or an env file, never CLI flags.
Customer contact fields are redacted by default in local case, dataset, and dry-run output. Use `--unsafe-raw-output` only for private local inspection.

Dataset uploads are create-only and versioned. If an item id already exists in Langfuse, bump `datasetVersion` or choose a new dataset name before uploading edited cases.
