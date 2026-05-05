# Single-Case Attribution Method

Use this when analyzing one failed transcript, incident, eval case, screenshot, or user correction.

## Step 1: State The Failure

Write one customer-visible sentence:

- What did the customer experience?
- What should have happened instead?
- What business, trust, safety, speed, or quality cost did the failure create?

Avoid internal labels until the failure is concrete.

## Step 2: Check Evidence Quality

Confirm:

- transcript or trace is available
- customer-visible output is known
- tool calls and outbox are known if the issue involves sending or routing
- runtime checkout and session snapshot are known if blaming docs or skills
- eval case and judge evidence are comparable if using scores

If evidence is missing, stop at a bounded hypothesis.

## Step 3: Classify The Failure Layer

Choose one likely primary layer:

- eval data, judge prompt, or simulator
- runner, bridge, or message transport
- OpenClaw runtime, tool execution, or skill loading
- target agent docs, skills, memory, or knowledge
- stale runtime snapshot or deployment mismatch

Name at least one competing explanation checked or still open.

## Step 4: Map To Behavior Surface

Use `behavior-surfaces.md`. Read the smallest plausible file set first.

Examples:

- mechanical answer -> core voice/judgment docs plus the answering skill
- incorrect tool action -> agent operating law plus action skill contract
- score changed but transcript looks similar -> evaluator prompt, score config, dataset, or runner mode
- live failure after local fix -> runtime snapshot, deployment SHA, and session state

## Step 5: Read Git History

For the relevant surface:

- inspect current text
- inspect commits that added or changed it
- read nearby memory, lessons, verification, and iteration logs
- decide whether the rule was a broad design principle or a narrow incident repair

Do not blame the newest commit by default.

## Step 6: Assign Confidence

Use this ladder:

1. **Confirmed cause**: replay or adjacent-ref comparison shows behavior changes at a commit, and the diff explains it.
2. **Strong hypothesis**: runtime used the changed surface, the diff points in the same direction as the failure, and stronger infra/eval explanations are unlikely.
3. **Weak hypothesis**: related surface changed, but evidence is partial, multiple changes overlap, or snapshot/deployment proof is incomplete.
4. **Evidence gap**: missing transcript, run refs, runtime provenance, comparability, or loaded-snapshot evidence.

## Step 7: Teach The Agent

Explain the mistake as a reusable behavioral lesson:

- what the agent optimized for
- what it should have optimized for
- what principle would prevent recurrence
- where the smallest correction belongs

Do not turn the lesson into a long blacklist.
