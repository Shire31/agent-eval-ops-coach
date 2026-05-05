# Multi-Case Attribution Method

Use this for a set of failed cases, an experiment, a Langfuse run, score regression, or broad operator feedback.

## Step 1: Normalize The Evidence

Capture:

- dataset, experiment, and run ids
- baseline and candidate refs if available
- score dimensions and evaluator versions
- case ids and transcript summaries
- runtime checkout and session snapshot
- runner, bridge, simulator, and judge modes

Do not compare runs with different dataset versions, simulator behavior, evaluator prompts, or runtime surfaces unless the difference is intentional and named.

## Step 2: Cluster By Customer-Visible Failure

Group cases by what went wrong for the user, not by file guess.

Useful clusters:

- customer waited too long
- direct answer was avoided
- reply sounded mechanical
- agent pushed process too early
- send or delivery path was missed
- state update or follow-up action was omitted
- knowledge answer was unsafe or wrong
- judge score moved but transcript did not show a clear behavior change

## Step 3: Identify Systemic Pattern

For each cluster, ask:

- Is the same behavior repeated across different prompts?
- Does it share one behavior surface?
- Does it map to a known historical incident?
- Is this a real product/user problem or evaluator preference?
- Would fixing it require a principle, a skill contract, or eval rubric change?

## Step 4: Separate Agent Defect From Measurement Defect

Treat these as non-agent explanations until checked:

- changed dataset mix
- changed simulator behavior
- changed judge prompt/model
- missing scores
- timeouts or non-comparable runs
- stale `skillsSnapshot`
- deployed SHA mismatch
- bridge/outbox delivery issues

## Step 5: Prioritize Iteration Themes

Rank themes by:

1. user or business impact
2. recurrence across cases
3. clarity of root cause
4. size of minimum viable fix
5. ease of verification

Do not propose one patch per failed case if one higher-level principle explains the cluster.

## Step 6: Output A Cohort Diagnosis

For each major theme:

- pattern
- representative cases
- likely behavior surface
- Git/history explanation
- confidence
- smallest iteration direction
- verification case to add or replay

If a theme is only evaluator noise or evidence gap, say so.
