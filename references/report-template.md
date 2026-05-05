# Coach Report Template

Use this shape for final reports. Keep it concise unless the user asks for full detail.

## Context Understood

- Target agent workspace ref:
- Runtime/server ref if relevant:
- Session snapshot status:
- Core docs/skills inspected:
- Git history/memory inspected:
- Eval runner / bridge / Langfuse refs:

## Evidence

- Case(s) / experiment:
- Langfuse base URL / run URL if available:
- Dataset / run / score evidence:
- Screenshot evidence:
- Transcript/tool/outbox evidence:
- Comparability:
- Missing evidence:

## Failure Definition

Describe the failure in user-visible terms and name the cost.

## Attribution

- Primary failing layer:
- Behavior surface:
- Git/history explanation:
- Confidence: confirmed cause / strong hypothesis / weak hypothesis / evidence gap
- Competing explanations checked:

## For Multi-Case Runs

- Case clusters:
- Shared pattern:
- Representative cases:
- Measurement risks:

## Iteration Direction

- Problem definition:
- Why:
- Minimum principle(s):
- Minimum change surface:
- Files to change:
- What not to change:

## Verification Plan

- Smallest replay/eval/check:
- Expected improvement:
- What would falsify the hypothesis:

## Git Record

If changes are made, record:

- changed files
- commit SHA
- sanitized incident/eval note location
- deployment or snapshot refresh requirement if any
