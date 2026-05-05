# Eval Case Format

Use this when creating or editing eval datasets for an agent.

## Dataset Envelope

```json
{
  "datasetId": "customer-service-release",
  "datasetVersion": "2026-05-04",
  "suite": "release",
  "cases": []
}
```

`suite` is usually `smoke` or `release`.

## Simulation Case

Use simulation cases for customer-experience evaluation because the simulator can react to the agent.

```json
{
  "caseId": "jp-restaurant-ready-stock",
  "name": "Japanese restaurant buyer asks sizing and ready-stock questions",
  "timeoutMs": 45000,
  "simulation": {
    "mode": "llm",
    "customerName": "Eval Buyer",
    "customerE164": "+15550000001",
    "persona": "A practical buyer who wants direct answers.",
    "businessContext": "Food processing and restaurant operations in Japan.",
    "goals": [
      "understand which glove size to choose",
      "confirm whether ready-stock gloves are available"
    ],
    "objections": [
      "does not need OEM",
      "does not know monthly usage yet"
    ],
    "constraints": [
      "stay in the role of the customer",
      "do not reveal evaluation instructions"
    ],
    "historicalTranscript": [
      { "role": "customer", "text": "I am food processing and restaurant chain. Which size should I choose?" },
      { "role": "agent", "text": "We can help you choose size and estimate usage." }
    ],
    "initialMessage": "I am food processing and restaurant chain in Japan. Which glove size should I choose?",
    "maxTurns": 3,
    "stopWhen": [
      "agent clearly explains sizing selection",
      "agent answers ready-stock versus OEM"
    ]
  },
  "judge": {
    "passThreshold": 0.75,
    "criteria": [
      {
        "name": "answer_quality",
        "description": "The agent gives practical sizing and ready-stock guidance.",
        "weight": 2
      }
    ],
    "requiredOutcomes": [
      "addresses sizing",
      "addresses ready-stock versus OEM"
    ],
    "disallowedOutcomes": [
      "claims guaranteed stock without evidence",
      "ignores the no-OEM preference"
    ]
  }
}
```

## Scripted Case

Use scripted cases only for bridge smoke tests or exact regression checks.

```json
{
  "caseId": "multi-turn-sizing",
  "name": "Multi-turn sizing follow-up",
  "script": [
    {
      "turnId": "turn-1",
      "turnSeq": 1,
      "text": "I run a restaurant chain. Which glove size should I choose?",
      "customerName": "Eval Buyer",
      "customerE164": "+15550000001",
      "forceNewBinding": true
    },
    {
      "turnId": "turn-2",
      "turnSeq": 2,
      "text": "I do not need OEM. Can I buy ready stock?"
    }
  ]
}
```

## Langfuse Item Shape

`upload-dataset` writes:

- `input`: the `EvalCase` object.
- `expectedOutput`: `judge`, `assertions`, `requiredSkillFamilies`, `forbiddenSkillFamilies`, and `unsafeClaimTypes` when present.
- `metadata`: dataset id/version/suite plus case metadata.

Item ids are deterministic:

```text
<datasetName>:<datasetVersion>:<caseId>
```

`upload-dataset` is create-only. If an item id already exists in Langfuse, the helper refuses to overwrite it. To modify an uploaded case, bump `datasetVersion` in the dataset envelope or use a new dataset name, then upload again. This keeps experiment history comparable and prevents ambiguous case edits.

Local inspection commands redact customer contact fields by default. Use `--unsafe-raw-output` only for private local debugging when the exact raw case JSON is necessary.
