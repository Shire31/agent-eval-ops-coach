# LESSONS.md - agent-eval-ops-coach

Use this file for reusable corrections learned while operating evals or coaching agent iteration.

## Seed Lessons

- Treat execution health, score production, and agent behavior as separate evidence layers. A missing score is not the same as a bad answer.
- Do not change live agent docs until the failure has a clear Why and a minimum change surface.
- Case input should describe the conversation context. Rubrics and quality criteria belong in evaluator-owned fields, score configs, or evaluator prompts.
- Snapshot drift is diagnostic evidence before it is an action item. Refresh or deploy only when the operator asks for it.
