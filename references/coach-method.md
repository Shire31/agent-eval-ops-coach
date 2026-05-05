# Coach Method

Use this after evidence intake. The goal is a minimal, evidence-backed iteration, not a pile of new rules.

Before proposing or editing agent behavior, read the bundled principles reference:

- `references/agent-iteration-principles.md`

This skill must not rely on the target agent workspace containing its own iteration-principles skill.

## Attribution First

For a single case:

1. Define the customer-visible failure.
2. Verify execution comparability.
3. Inspect transcript and score evidence.
4. Map the symptom to the smallest behavior surface.
5. Read Git history around that surface.
6. State confidence: confirmed cause, strong hypothesis, weak hypothesis, or evidence gap.

For multiple cases:

1. Cluster by shared failure pattern.
2. Separate data noise, evaluator prompt issues, runner issues, and agent behavior issues.
3. Pick one representative case per cluster.
4. Propose one minimum change per root pattern.

## Minimum Change Surface

Prefer this order:

1. Agent core docs when the defect is broad judgment, voice, policy, or operating law.
2. Skill `references/LESSONS.md` when the defect is a recurring pitfall.
3. Action skill `SKILL.md` when execution steps, tool use, or routing are wrong.
4. Eval case or evaluator prompt when measurement is wrong.
5. New structure only when existing layers cannot express the behavior.

## Output

Return:

- problem definition
- Why this change must exist
- behavior surface
- files to change and why
- what not to change
- verification plan
- what would falsify the hypothesis
