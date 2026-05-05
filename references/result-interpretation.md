# Result Interpretation

## Evidence Layers

- Runner artifact `summary.json`: execution completed, failed, timed out, or became non-comparable.
- Runner artifact `langfuse-experiment.json`: local run linkage to Langfuse experiment and dataset run.
- Langfuse scores: evaluator output. Scores can lag after execution.
- Transcript/tool traces: what the agent actually said or did.
- Runtime snapshot: whether the live agent loaded the current workspace files.

## Common Outcomes

- Execution pass with no scores: wait for evaluator jobs or inspect evaluator configuration.
- Execution failure: diagnose bridge, runner, runtime, timeout, outbox, and comparability before judging answer quality.
- Score failure with execution pass: attribute to agent behavior, evaluator prompt, score rubric, or dataset case design.
- Local files changed but snapshot stale: the live run may not have seen the change.

## Reporting

Always separate:

- what was executed
- what was scored
- what the customer saw
- what runtime/doc version was loaded
- what still needs verification
