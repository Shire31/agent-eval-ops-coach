# Evidence Intake

Use this before attribution. The user may provide a Langfuse run, a runner artifact, a transcript, a screenshot, a local dataset, or vague feedback such as "why did this happen?"

## Intake Modes

| User gives | First action |
| --- | --- |
| Langfuse dataset / run / experiment name | Run `doctor`, then `dataset`, `runs`, or `scores`. |
| Langfuse URL | Extract dataset, run, trace, or case identifiers, then query Langfuse if credentials are configured. |
| Local artifact directory | Run `artifact-summary` or `intake --input <dir>`. |
| Screenshot | Read visible text, URL, breadcrumbs, scores, transcript, and case id; fetch fuller evidence when identifiers are visible. |
| Raw transcript | Sanitize, summarize, then map to behavior surfaces; ask for run identifiers only if commit-level attribution needs them. |
| Broad experiment feedback | Normalize into clusters before proposing changes. |
| Local eval dataset | Run `cases --file <dataset.json>` and inspect the specific case. |

## Langfuse Retrieval

Start with:

```bash
node "${CODEX_HOME:-$HOME/.codex}/skills/agent-eval-ops-coach/scripts/agent_eval_ops_coach.mjs" doctor --json
```

Record:

- runner directory
- whether `LANGFUSE_BASE_URL` is configured
- self-hosted Langfuse base URL if present
- whether public/secret keys are present, without printing them
- bridge eval URL/token presence, without printing token

Then use the smallest query:

```bash
node "${CODEX_HOME:-$HOME/.codex}/skills/agent-eval-ops-coach/scripts/agent_eval_ops_coach.mjs" datasets --json
node "${CODEX_HOME:-$HOME/.codex}/skills/agent-eval-ops-coach/scripts/agent_eval_ops_coach.mjs" dataset --dataset <dataset> --json
node "${CODEX_HOME:-$HOME/.codex}/skills/agent-eval-ops-coach/scripts/agent_eval_ops_coach.mjs" runs --dataset <dataset> --json
node "${CODEX_HOME:-$HOME/.codex}/skills/agent-eval-ops-coach/scripts/agent_eval_ops_coach.mjs" scores --dataset <dataset> --run-name <run> --json
```

If full transcript or execution evidence is needed, inspect the local runner artifact linked by run id:

```bash
node "${CODEX_HOME:-$HOME/.codex}/skills/agent-eval-ops-coach/scripts/agent_eval_ops_coach.mjs" status --run-id <run-id> --json
node "${CODEX_HOME:-$HOME/.codex}/skills/agent-eval-ops-coach/scripts/agent_eval_ops_coach.mjs" artifact-summary --artifact-dir /path/to/artifacts/<run-id>
```

## Screenshot Case Intake

When the user provides a screenshot and asks why something happened, use it as starting evidence.

Extract:

- visible URL or browser title
- dataset, experiment, run, trace, or case identifiers
- score names and values
- failed message or transcript snippet
- expected vs actual cues shown in the UI
- timestamps or model/provider labels if visible

Classify screenshot evidence:

- **actionable**: has run/case/trace identifiers or enough transcript to start attribution.
- **partial**: shows symptoms but no identifiers; produce a bounded hypothesis and ask for URL/run/case id.
- **ambiguous**: unreadable or cropped; ask for a clearer screenshot or copied text.

## Privacy

- Do not print keys, bridge tokens, WhatsApp numbers, emails, or raw customer contact data.
- Local helper output is redacted by default for case and dry-run inspection. `--unsafe-raw-output` is only for private local debugging and should not be pasted into reports.
- It is acceptable to print a self-hosted Langfuse base URL if it is already configured or visible, but never print credentials.
- Summarize transcripts with anonymized facts unless the user explicitly asks to inspect exact local text.
