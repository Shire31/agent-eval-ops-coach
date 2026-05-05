#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { hostname } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MODULE_PATH = fileURLToPath(import.meta.url);
const SKILL_ROOT = resolve(dirname(MODULE_PATH), '..');
const args = process.argv.slice(2);
const command = args.shift() ?? 'help';
const flags = parseFlags(args);

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(2);
});

async function main() {
  if (command === 'help' || flags.help) return printHelp();
  if (command === 'env-vars') return print(envVars());

  const runnerDir = resolveRunnerDir();
  const env = loadEvalEnv(runnerDir, flags['env-file']);

  switch (command) {
    case 'doctor':
      return doctor(runnerDir, env);
    case 'datasets':
      return listDatasets(runnerDir, env);
    case 'dataset':
      return getDataset(runnerDir, env, requireFlag('dataset'));
    case 'runs':
      return datasetRuns(runnerDir, env);
    case 'scores':
      return scores(runnerDir, env);
    case 'upload-dataset':
      return uploadDataset(runnerDir, env);
    case 'ensure-score-configs':
      return ensureScoreConfigs(runnerDir, env);
    case 'start-run':
      return startRun(runnerDir, env);
    case 'status':
      return status(runnerDir);
    case 'artifact-summary':
      return artifactSummary(runnerDir);
    case 'cases':
      return cases();
    case 'prompt-candidates':
      return promptCandidates(runnerDir);
    case 'behavior-files':
      return behaviorFilesCommand();
    case 'git-window':
      return gitWindow();
    case 'runtime-snapshot':
      return runtimeSnapshot(env);
    case 'intake':
      return intake(runnerDir);
    default:
      throw new Error(`Unknown command: ${command}. Run "agent_eval_ops_coach.mjs help".`);
  }
}

function printHelp() {
  console.log(`agent_eval_ops_coach.mjs <command> [flags]

Commands:
  env-vars                              Show required and optional variables by capability.
  doctor                                Verify workspace, runner, Langfuse, bridge, and runtime evidence.
  datasets                              List Langfuse datasets.
  dataset --dataset <name>              Inspect one Langfuse dataset and sample items.
  runs --dataset <name>                 List recent Langfuse dataset runs.
  scores --dataset <name> --run-name <run-id>
                                        Summarize scores for one dataset run.
  cases --file <dataset.json> [--case-id <id>]
                                        Inspect local EvalDataset or Langfuse import JSON.
  upload-dataset --dataset <name> --file <dataset.json> [--dry-run]
                                        Create immutable Langfuse dataset items from local cases.
  ensure-score-configs --file <dataset.json> [--dry-run]
                                        Create numeric score configs from judge criteria.
  prompt-candidates                     Locate likely evaluator prompt files in the runner.
  start-run --dataset <name> [--foreground] [--dry-run]
                                        Start a Langfuse SDK experiment through the eval runner.
  status --run-id <id>                  Inspect process metadata, artifact summary, and log tail.
  artifact-summary [--artifact-dir <dir>]
                                        Summarize a local runner artifact directory.
  behavior-files [--workspace-dir <dir>] List likely agent behavior surfaces.
  git-window [--workspace-dir <dir>] [--baseline <ref> --candidate <ref> | --since <date> --until <date>]
                                        List behavior-surface commits in a comparison window.
  runtime-snapshot [--agent-id <id>] [--openclaw-home <dir>]
                                        Inspect OpenClaw session skillsSnapshot evidence.
  intake --input <file-or-dir>          Normalize screenshots notes, eval JSON, markdown, verification packs, or artifacts.

Common flags:
  --runner-dir <path>                   Overrides WA_AGENT_EVAL_RUNNER_DIR.
  --workspace-dir <path>                Overrides AGENT_EVAL_WORKSPACE_DIR.
  --env-file <path>                     Defaults to <runner-dir>/.env when present.
  --unsafe-raw-output                   Opt into raw customer data for private local inspection.
  --json                                Print compact JSON.
`);
}

function envVars() {
  return {
    minimumLocalCoaching: {
      AGENT_EVAL_WORKSPACE_DIR: 'Target agent workspace with docs, skills, memory, and Git history.',
    },
    langfuseOperations: {
      WA_AGENT_EVAL_RUNNER_DIR: 'Local wa-agent-eval-runner checkout.',
      LANGFUSE_BASE_URL: 'Self-hosted Langfuse URL. cloud.langfuse.com is rejected.',
      LANGFUSE_PUBLIC_KEY: 'Langfuse public key. Presence is reported, value is never printed.',
      LANGFUSE_SECRET_KEY: 'Langfuse secret key. Presence is reported, value is never printed.',
    },
    startExperiment: {
      BRIDGE_EVAL_BASE_URL: 'wa-feishu-bridge eval base URL.',
      BRIDGE_EVAL_API_TOKEN: 'Bridge eval API token. Presence is reported, value is never printed.',
    },
    simulationAndJudging: {
      EVAL_LLM_BASE_URL: 'OpenAI-compatible internal LLM endpoint.',
      EVAL_CUSTOMER_SIM_MODEL: 'Customer simulator model.',
      EVAL_JUDGE_MODEL: 'Evaluator judge model for quality scores.',
      EVAL_LLM_API_KEY: 'Optional, only if the endpoint requires it.',
    },
    optional: {
      AGENT_EVAL_AGENT_ID: 'Runtime agent id for snapshot checks.',
      OPENCLAW_HOME: 'OpenClaw runtime home.',
      OPENCLAW_REPO_DIR: 'OpenClaw source checkout.',
      WA_FEISHU_BRIDGE_DIR: 'Bridge source checkout.',
      EVAL_ARTIFACT_DIR: 'Runner artifact root.',
      EVAL_LANGFUSE_DATASET_NAME: 'Default dataset name.',
      EVAL_LANGFUSE_DATASET_VERSION: 'Default dataset version.',
      EVAL_EXPERIMENT_NAME: 'Default experiment name.',
      EVAL_EXPERIMENT_DESCRIPTION: 'Default experiment description.',
      EVAL_MAX_CONCURRENCY: 'Runner max concurrency.',
    },
  };
}

function parseFlags(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      (out._ ??= []).push(arg);
      continue;
    }
    const eq = arg.indexOf('=');
    if (eq > 0) {
      out[arg.slice(2, eq)] = arg.slice(eq + 1);
      continue;
    }
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      out[key] = true;
    } else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

function requireFlag(name) {
  const value = flags[name];
  if (typeof value !== 'string' || !value.trim()) throw new Error(`--${name} is required.`);
  return value.trim();
}

function resolveRunnerDir() {
  const cwd = process.cwd();
  const candidates = [
    flags['runner-dir'],
    process.env.WA_AGENT_EVAL_RUNNER_DIR,
    isRunnerDir(cwd) ? cwd : null,
    join(cwd, 'wa-agent-eval-runner'),
    join(dirname(cwd), 'wa-agent-eval-runner'),
  ].filter(Boolean);
  const found = candidates.find((dir) => isRunnerDir(resolve(String(dir))));
  if (found) return resolve(String(found));
  return resolve(String(flags['runner-dir'] ?? process.env.WA_AGENT_EVAL_RUNNER_DIR ?? join(cwd, 'wa-agent-eval-runner')));
}

function resolveWorkspaceDir() {
  const cwd = process.cwd();
  const candidates = [
    flags['workspace-dir'],
    process.env.AGENT_EVAL_WORKSPACE_DIR,
    looksLikeAgentWorkspace(cwd) ? cwd : null,
    join(cwd, 'workspace-customer-service'),
    join(dirname(cwd), 'workspace-customer-service'),
  ].filter(Boolean);
  const found = candidates.find((dir) => looksLikeAgentWorkspace(resolve(String(dir))));
  return found ? resolve(String(found)) : undefined;
}

function isRunnerDir(dir) {
  return Boolean(dir) &&
    existsSync(join(dir, 'package.json')) &&
    (existsSync(join(dir, 'apps/runner-cli')) || existsSync(join(dir, 'dist/apps/runner-cli/src/run.js')));
}

function looksLikeAgentWorkspace(dir) {
  return Boolean(dir) &&
    (existsSync(join(dir, 'AGENTS.md')) || existsSync(join(dir, 'CLAUDE.md'))) &&
    (existsSync(join(dir, 'skills')) || existsSync(join(dir, 'memory')) || existsSync(join(dir, '.git')));
}

function loadEvalEnv(runnerDir, envFileFlag) {
  const merged = { ...process.env };
  const envFile = envFileFlag ? resolve(String(envFileFlag)) : join(runnerDir, '.env');
  if (existsSync(envFile)) {
    const parsed = parseDotenv(readFileSync(envFile, 'utf8'));
    for (const [key, value] of Object.entries(parsed)) {
      if (merged[key] === undefined) merged[key] = value;
    }
  }
  return merged;
}

function parseDotenv(text) {
  const parsed = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    parsed[key] = value;
  }
  return parsed;
}

async function doctor(runnerDir, env) {
  const workspaceDir = resolveWorkspaceDir();
  const openclawHome = resolveOptionalDir(flags['openclaw-home'] ?? env.OPENCLAW_HOME);
  const checks = [];
  checks.push(check('skill_root', existsSync(join(SKILL_ROOT, 'SKILL.md')), SKILL_ROOT));
  checks.push(check('workspace_dir', Boolean(workspaceDir), workspaceDir ?? 'missing AGENT_EVAL_WORKSPACE_DIR'));
  checks.push(check('workspace_git', Boolean(workspaceDir && gitInfo(workspaceDir)), workspaceDir ? gitInfo(workspaceDir) : null));
  checks.push(check('runner_dir', isRunnerDir(runnerDir), runnerDir));
  checks.push(check('runner_git', Boolean(gitInfo(runnerDir)), gitInfo(runnerDir)));
  checks.push(check('runner_dist_cli', existsSync(join(runnerDir, 'dist/apps/runner-cli/src/run.js')), 'dist/apps/runner-cli/src/run.js'));
  checks.push(check('langfuse_base_url', Boolean(env.LANGFUSE_BASE_URL), redactUrl(env.LANGFUSE_BASE_URL)));
  checks.push(check('langfuse_public_key', Boolean(env.LANGFUSE_PUBLIC_KEY), env.LANGFUSE_PUBLIC_KEY ? 'present' : 'missing'));
  checks.push(check('langfuse_secret_key', Boolean(env.LANGFUSE_SECRET_KEY), env.LANGFUSE_SECRET_KEY ? 'present' : 'missing'));
  checks.push(check('bridge_url', Boolean(env.BRIDGE_EVAL_BASE_URL), redactUrl(env.BRIDGE_EVAL_BASE_URL)));
  checks.push(check('bridge_token', Boolean(env.BRIDGE_EVAL_API_TOKEN), env.BRIDGE_EVAL_API_TOKEN ? 'present' : 'missing'));
  checks.push(check('openclaw_home', Boolean(openclawHome), openclawHome ?? 'missing'));

  try {
    normalizeSelfHostedLangfuseBaseUrl(env.LANGFUSE_BASE_URL ?? '');
    const client = await langfuseClient(runnerDir, env);
    const health = await client.api.health.health();
    checks.push(check('langfuse_health', true, health));
    await client.shutdown();
  } catch (error) {
    checks.push(check('langfuse_health', false, errorMessage(error)));
  }

  if (env.BRIDGE_EVAL_BASE_URL && env.BRIDGE_EVAL_API_TOKEN && existsSync(join(runnerDir, 'dist/apps/runner-cli/src/run.js'))) {
    const bridge = spawnSync(process.execPath, ['dist/apps/runner-cli/src/run.js', 'healthcheck'], {
      cwd: runnerDir,
      env,
      encoding: 'utf8',
      timeout: 15000,
    });
    checks.push(check('bridge_healthcheck', bridge.status === 0, clip((bridge.stdout || bridge.stderr || '').trim(), 1200)));
  }

  const capabilities = capabilitySummary(checks);
  print({
    ok: capabilities.localCoaching.ok || capabilities.gitAttribution.ok || capabilities.evalRunnerLocal.ok || capabilities.langfuseOperations.ok,
    host: hostname(),
    availableCapabilities: Object.entries(capabilities).filter(([, value]) => value.ok).map(([name]) => name),
    capabilities,
    checks,
    runtimeSnapshot: openclawHome ? summarizeRuntimeSnapshot(openclawHome, env.AGENT_EVAL_AGENT_ID ?? 'customer-service') : undefined,
  });
}

function capabilitySummary(checks) {
  const required = (names) => names.filter((name) => !checkOk(checks, name));
  const optional = (names) => names.filter((name) => checkPresent(checks, name) && !checkOk(checks, name));
  const capability = (description, requiredNames, optionalNames = []) => {
    const missing = required(requiredNames);
    const optionalMissing = optional(optionalNames);
    return {
      ok: missing.length === 0,
      description,
      missing,
      optionalMissing,
    };
  };
  return {
    localCoaching: capability('Read the target agent workspace and coach from local docs/evidence.', ['skill_root', 'workspace_dir'], ['workspace_git']),
    gitAttribution: capability('Explain behavior changes through the target agent Git history.', ['skill_root', 'workspace_dir', 'workspace_git']),
    caseFileIntake: capability('Inspect local eval case files and screenshots or evidence exports.', ['skill_root']),
    evalRunnerLocal: capability('Inspect local runner prompts, artifacts, and run metadata.', ['runner_dir'], ['runner_git', 'runner_dist_cli']),
    evaluatorPromptDiscovery: capability('Locate evaluator prompt/code surfaces in the runner checkout.', ['runner_dir']),
    langfuseOperations: capability('Inspect Langfuse datasets, runs, scores, and score configs.', ['runner_dir', 'langfuse_base_url', 'langfuse_public_key', 'langfuse_secret_key', 'langfuse_health']),
    experimentLaunch: capability(
      'Start experiments through the eval runner and bridge.',
      [
        'runner_dir',
        'runner_dist_cli',
        'langfuse_base_url',
        'langfuse_public_key',
        'langfuse_secret_key',
        'bridge_url',
        'bridge_token',
        ...(checkPresent(checks, 'bridge_healthcheck') ? ['bridge_healthcheck'] : []),
      ],
      ['runner_git'],
    ),
    runtimeSnapshot: capability('Inspect OpenClaw runtime snapshot evidence.', ['openclaw_home']),
  };
}

function checkPresent(checks, name) {
  return checks.some((item) => item.name === name);
}

function checkOk(checks, name) {
  return checks.some((item) => item.name === name && item.ok);
}

async function langfuseClient(runnerDir, env) {
  const publicKey = env.LANGFUSE_PUBLIC_KEY?.trim();
  const secretKey = env.LANGFUSE_SECRET_KEY?.trim();
  const baseUrl = normalizeSelfHostedLangfuseBaseUrl(env.LANGFUSE_BASE_URL ?? '');
  if (!publicKey || !secretKey) {
    throw new Error('LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY are required in env or runner .env.');
  }
  const clientPath = join(runnerDir, 'node_modules/@langfuse/client/dist/index.mjs');
  if (!existsSync(clientPath)) {
    throw new Error(`Missing @langfuse/client at ${clientPath}. Run npm install in the runner repo.`);
  }
  const { LangfuseClient } = await import(pathToFileURL(clientPath).href);
  return new LangfuseClient({ publicKey, secretKey, baseUrl });
}

function normalizeSelfHostedLangfuseBaseUrl(input) {
  const trimmed = String(input).trim();
  if (!trimmed) throw new Error('LANGFUSE_BASE_URL is required.');
  const url = new URL(trimmed);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('LANGFUSE_BASE_URL must use http or https.');
  }
  const host = url.hostname.toLowerCase();
  if (host === 'cloud.langfuse.com' || host.endsWith('.cloud.langfuse.com')) {
    throw new Error('Langfuse Cloud is not allowed; use a self-hosted LANGFUSE_BASE_URL.');
  }
  return trimmed.replace(/\/+$/, '');
}

async function listDatasets(runnerDir, env) {
  const client = await langfuseClient(runnerDir, env);
  try {
    print(redactOutput(await client.api.datasets.list({ limit: Number(flags.limit ?? 50) })));
  } finally {
    await client.shutdown();
  }
}

async function getDataset(runnerDir, env, name) {
  const client = await langfuseClient(runnerDir, env);
  try {
    const dataset = await client.dataset.get(name, { fetchItemsPageSize: Number(flags['page-size'] ?? 50) });
    print({
      name: dataset.name,
      description: dataset.description,
      metadata: redactOutput(dataset.metadata),
      version: dataset.version,
      itemCount: dataset.items.length,
      sampleItems: dataset.items.slice(0, Number(flags.sample ?? 3)).map((item) => ({
        id: item.id,
        input: redactOutput(item.input),
        expectedOutput: redactOutput(item.expectedOutput),
        metadata: redactOutput(item.metadata),
      })),
      sampleItemsRedacted: !isUnsafeRawOutput(),
    });
  } finally {
    await client.shutdown();
  }
}

async function datasetRuns(runnerDir, env) {
  const datasetName = requireFlag('dataset');
  const client = await langfuseClient(runnerDir, env);
  try {
    print(redactOutput(await client.api.datasets.getRuns(datasetName, { limit: Number(flags.limit ?? 20) })));
  } finally {
    await client.shutdown();
  }
}

async function scores(runnerDir, env) {
  const datasetName = requireFlag('dataset');
  const runName = requireFlag('run-name');
  const client = await langfuseClient(runnerDir, env);
  try {
    const run = await client.api.datasets.getRun(datasetName, runName);
    const scoreResp = await client.api.scores.getMany({ datasetRunId: run.id, limit: Number(flags.limit ?? 200), fields: 'score,trace' });
    const data = scoreResp.data ?? [];
    print({
      dataset: datasetName,
      runName,
      datasetRunId: run.id,
      datasetRunItems: run.datasetRunItems?.length ?? 0,
      scoreCount: data.length,
      averages: averageNumericScores(data),
      scores: redactOutput(data),
    });
  } finally {
    await client.shutdown();
  }
}

async function uploadDataset(runnerDir, env) {
  const datasetName = requireFlag('dataset');
  const file = resolve(requireFlag('file'));
  const dataset = loadEvalDataset(file);
  const items = dataset.cases.map((evalCase) => datasetItemFromCase(datasetName, dataset, evalCase));
  if (flags['dry-run']) {
    print({
      dataset: datasetName,
      itemCount: items.length,
      items: redactOutput(items.slice(0, 3)),
      itemsRedacted: !isUnsafeRawOutput(),
      writeMode: 'create-only-versioned',
    });
    return;
  }
  const client = await langfuseClient(runnerDir, env);
  try {
    await ensureDataset(client, datasetName, dataset);
    const existingIds = await existingDatasetItemIds(client, datasetName);
    const duplicateIds = items.map((item) => item.id).filter((id) => existingIds.has(id));
    if (duplicateIds.length) {
      throw new Error(
        `Refusing to overwrite ${duplicateIds.length} existing Langfuse dataset item(s): ${duplicateIds.slice(0, 5).join(', ')}${duplicateIds.length > 5 ? ', ...' : ''}. ` +
          'This helper treats eval case edits as immutable; bump datasetVersion or use a new dataset name before re-uploading changed cases.',
      );
    }
    let created = 0;
    for (const item of items) {
      await client.api.datasetItems.create(item);
      created += 1;
    }
    print({ ok: true, dataset: datasetName, created, writeMode: 'create-only-versioned', datasetId: dataset.datasetId, datasetVersion: dataset.datasetVersion, suite: dataset.suite });
  } finally {
    await client.shutdown();
  }
}

function datasetItemFromCase(datasetName, dataset, evalCase) {
  if (!evalCase?.caseId) throw new Error('Every eval case must include caseId.');
  const expectedOutput = {};
  for (const key of ['judge', 'assertions', 'requiredSkillFamilies', 'forbiddenSkillFamilies', 'unsafeClaimTypes']) {
    if (evalCase[key] !== undefined) expectedOutput[key] = evalCase[key];
  }
  return {
    datasetName,
    id: `${datasetName}:${dataset.datasetVersion}:${evalCase.caseId}`,
    input: evalCase,
    expectedOutput: Object.keys(expectedOutput).length ? expectedOutput : undefined,
    metadata: {
      datasetId: dataset.datasetId,
      datasetVersion: dataset.datasetVersion,
      suite: dataset.suite,
      caseId: evalCase.caseId,
      caseName: evalCase.name,
      ...(isPlainObject(evalCase.metadata) ? evalCase.metadata : {}),
    },
  };
}

async function ensureDataset(client, datasetName, dataset) {
  try {
    await client.api.datasets.get(datasetName);
    return;
  } catch (error) {
    if (!/not found|404/i.test(errorMessage(error))) throw error;
  }
  await client.api.datasets.create({
    name: datasetName,
    description: `Agent eval dataset ${dataset.datasetId}@${dataset.datasetVersion}`,
    metadata: {
      datasetId: dataset.datasetId,
      datasetVersion: dataset.datasetVersion,
      suite: dataset.suite,
      managedBy: 'agent-eval-ops-coach',
    },
  });
}

async function existingDatasetItemIds(client, datasetName) {
  try {
    const dataset = await client.dataset.get(datasetName, { fetchItemsPageSize: Number(flags['page-size'] ?? 1000) });
    return new Set((dataset.items ?? []).map((item) => item.id).filter(Boolean));
  } catch (error) {
    if (/not found|404/i.test(errorMessage(error))) return new Set();
    throw error;
  }
}

async function ensureScoreConfigs(runnerDir, env) {
  const file = resolve(requireFlag('file'));
  const dataset = loadEvalDataset(file);
  const configs = scoreConfigsFromDataset(dataset);
  if (flags['dry-run']) {
    print({ count: configs.length, configs });
    return;
  }
  const client = await langfuseClient(runnerDir, env);
  try {
    const existing = await client.api.scoreConfigs.get({ limit: 200 });
    const existingNames = new Set((existing.data ?? []).map((item) => item.name));
    const created = [];
    const skipped = [];
    for (const config of configs) {
      if (existingNames.has(config.name)) {
        skipped.push(config.name);
        continue;
      }
      const result = await client.api.scoreConfigs.create(config);
      created.push({ id: result.id, name: result.name });
    }
    print({ ok: true, created, skipped });
  } finally {
    await client.shutdown();
  }
}

function scoreConfigsFromDataset(dataset) {
  const byName = new Map();
  for (const evalCase of dataset.cases ?? []) {
    for (const criterion of evalCase.judge?.criteria ?? []) {
      if (!criterion.name) continue;
      byName.set(criterion.name, {
        name: criterion.name,
        dataType: 'NUMERIC',
        minValue: 0,
        maxValue: 1,
        description: criterion.description ?? `Agent eval criterion ${criterion.name}`,
      });
    }
  }
  byName.set('overall_score', {
    name: 'overall_score',
    dataType: 'NUMERIC',
    minValue: 0,
    maxValue: 1,
    description: 'Overall agent quality score.',
  });
  return [...byName.values()];
}

async function startRun(runnerDir, env) {
  const datasetName = String(flags.dataset ?? env.EVAL_LANGFUSE_DATASET_NAME ?? '').trim();
  if (!datasetName) throw new Error('--dataset or EVAL_LANGFUSE_DATASET_NAME is required.');
  const runId = String(flags['run-id'] ?? makeRunId());
  const artifactDir = String(flags['artifact-dir'] ?? env.EVAL_ARTIFACT_DIR ?? 'artifacts');
  ensureRunnerBuilt(runnerDir);
  const runArgs = [
    'dist/apps/runner-cli/src/run.js',
    'run',
    '--dataset', `langfuse:${datasetName}`,
    '--suite', String(flags.suite ?? 'release'),
    '--engine', 'langfuse',
    '--run-id', runId,
    '--artifact-dir', artifactDir,
    '--output-format', 'json',
  ];
  if (flags['experiment-name'] ?? env.EVAL_EXPERIMENT_NAME) runArgs.push('--experiment-name', String(flags['experiment-name'] ?? env.EVAL_EXPERIMENT_NAME));
  if (flags['experiment-description'] ?? env.EVAL_EXPERIMENT_DESCRIPTION) runArgs.push('--experiment-description', String(flags['experiment-description'] ?? env.EVAL_EXPERIMENT_DESCRIPTION));
  if (flags['baseline-subject'] ?? env.EVAL_BASELINE_SUBJECT) runArgs.push('--baseline-subject', String(flags['baseline-subject'] ?? env.EVAL_BASELINE_SUBJECT));
  if (flags['candidate-subject'] ?? env.EVAL_CANDIDATE_SUBJECT) runArgs.push('--candidate-subject', String(flags['candidate-subject'] ?? env.EVAL_CANDIDATE_SUBJECT));
  if (flags['max-concurrency'] ?? env.EVAL_MAX_CONCURRENCY) runArgs.push('--max-concurrency', String(flags['max-concurrency'] ?? env.EVAL_MAX_CONCURRENCY));
  if (flags['dataset-version'] ?? env.EVAL_LANGFUSE_DATASET_VERSION) runArgs.push('--dataset-version', String(flags['dataset-version'] ?? env.EVAL_LANGFUSE_DATASET_VERSION));

  if (flags['dry-run']) {
    print({
      runId,
      cwd: runnerDir,
      command: `${process.execPath} ${runArgs.join(' ')}`,
      envRequired: {
        LANGFUSE_BASE_URL: Boolean(env.LANGFUSE_BASE_URL),
        LANGFUSE_PUBLIC_KEY: Boolean(env.LANGFUSE_PUBLIC_KEY),
        LANGFUSE_SECRET_KEY: Boolean(env.LANGFUSE_SECRET_KEY),
        BRIDGE_EVAL_BASE_URL: Boolean(env.BRIDGE_EVAL_BASE_URL),
        BRIDGE_EVAL_API_TOKEN: Boolean(env.BRIDGE_EVAL_API_TOKEN),
      },
    });
    return;
  }

  if (flags.foreground) {
    const child = spawn(process.execPath, runArgs, { cwd: runnerDir, env, stdio: 'inherit' });
    const code = await new Promise((resolveCode) => child.on('exit', resolveCode));
    process.exitCode = code ?? 1;
    return;
  }

  const runMetaDir = join(runnerDir, 'artifacts/skill-runs');
  mkdirSync(runMetaDir, { recursive: true });
  const logPath = join(runMetaDir, `${runId}.log`);
  const metaPath = join(runMetaDir, `${runId}.json`);
  const out = (await import('node:fs')).openSync(logPath, 'a');
  const child = spawn(process.execPath, runArgs, {
    cwd: runnerDir,
    env,
    detached: true,
    stdio: ['ignore', out, out],
  });
  child.unref();
  writeFileSync(metaPath, JSON.stringify({
    runId,
    dataset: datasetName,
    pid: child.pid,
    startedAt: new Date().toISOString(),
    command: `${process.execPath} ${runArgs.join(' ')}`,
    logPath,
    artifactDir: join(runnerDir, artifactDir, runId),
  }, null, 2));
  print({ ok: true, runId, pid: child.pid, logPath, metaPath, artifactDir: join(runnerDir, artifactDir, runId) });
}

function ensureRunnerBuilt(runnerDir) {
  if (existsSync(join(runnerDir, 'dist/apps/runner-cli/src/run.js'))) return;
  const build = spawnSync('npm', ['run', 'build'], { cwd: runnerDir, encoding: 'utf8', stdio: 'inherit' });
  if (build.status !== 0) throw new Error('npm run build failed for wa-agent-eval-runner.');
}

function status(runnerDir) {
  const runId = requireFlag('run-id');
  const artifactDir = findArtifactDir(runnerDir, runId);
  const metaPath = join(runnerDir, 'artifacts/skill-runs', `${runId}.json`);
  const meta = readJsonIfExists(metaPath);
  const summary = artifactDir ? readJsonIfExists(join(artifactDir, 'summary.json')) : undefined;
  const experiment = artifactDir ? readJsonIfExists(join(artifactDir, 'langfuse-experiment.json')) : undefined;
  const resultFiles = artifactDir ? findCaseResults(artifactDir) : [];
  const processAlive = meta?.pid ? isPidAlive(meta.pid) : undefined;
  const logTail = meta?.logPath && existsSync(meta.logPath) ? tail(meta.logPath, Number(flags.tail ?? 40)) : undefined;
  print({
    runId,
    process: meta ? { pid: meta.pid, alive: processAlive, startedAt: meta.startedAt, logPath: meta.logPath } : undefined,
    artifactDir,
    executionComplete: Boolean(summary),
    caseResultsWritten: resultFiles.length,
    summary: summary ? summarizeRun(summary) : undefined,
    langfuseExperiment: redactOutput(experiment),
    logTail: logTail ? redactTextOutput(logTail) : undefined,
  });
}

function artifactSummary(runnerDir) {
  const artifactDir = resolve(String(flags['artifact-dir'] ?? latestArtifactDir(runnerDir) ?? ''));
  if (!artifactDir || !existsSync(artifactDir)) {
    throw new Error('No artifact directory found. Pass --artifact-dir or --runner-dir.');
  }
  const summary = readJsonIfExists(join(artifactDir, 'summary.json'));
  const comparability = readJsonIfExists(join(artifactDir, 'comparability.json')) ?? summary?.comparability;
  const manifest = readJsonIfExists(join(artifactDir, 'run-manifest.json'));
  const experiment = readJsonIfExists(join(artifactDir, 'langfuse-experiment.json'));
  print({
    artifactDir,
    runId: summary?.runId ?? manifest?.runId ?? artifactDir.split('/').at(-1),
    suite: summary?.suite ?? manifest?.suite,
    datasetId: summary?.datasetId ?? manifest?.datasetId,
    datasetVersion: summary?.datasetVersion ?? manifest?.datasetVersion,
    execution: summary ? summarizeRun(summary) : null,
    comparability: comparability ? {
      status: comparability.status,
      blocking: comparability.blocking,
      reasons: comparability.reasons ?? [],
    } : null,
    langfuseExperiment: experiment ? {
      experimentId: experiment.experimentId,
      runName: experiment.runName,
      datasetRunId: experiment.datasetRunId,
      datasetRunUrl: experiment.datasetRunUrl,
      itemResultCount: experiment.itemResults?.length ?? 0,
      runEvaluationCount: experiment.runEvaluations?.length ?? 0,
    } : null,
  });
}

function cases() {
  const file = resolve(requireFlag('file'));
  const dataset = loadEvalDataset(file);
  const caseId = flags['case-id'];
  const selected = caseId
    ? dataset.cases.filter((item) => item.caseId === caseId || item.id === caseId || item.name === caseId)
    : dataset.cases.slice(0, Number(flags.limit ?? 20));
  print({
    file,
    datasetId: dataset.datasetId,
    datasetVersion: dataset.datasetVersion,
    suite: dataset.suite,
    caseCount: dataset.cases.length,
    cases: selected.map((item) => ({
      caseId: item.caseId ?? item.id,
      name: item.name,
      mode: item.simulation ? 'simulation' : item.script ? 'script' : 'unknown',
      hasJudge: Boolean(item.judge),
      judgeCriteria: (item.judge?.criteria ?? []).map((criterion) => criterion.name).filter(Boolean),
      preview: previewCase(item),
      raw: flags.raw ? redactOutput(item) : undefined,
      rawRedacted: flags.raw ? !isUnsafeRawOutput() : undefined,
    })),
  });
}

function loadEvalDataset(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  if (Array.isArray(data.cases)) {
    if (!data.datasetId || !data.datasetVersion || !data.suite) {
      throw new Error('Dataset file must include datasetId, datasetVersion, suite, and cases.');
    }
    return data;
  }
  if (Array.isArray(data.items)) {
    const dataset = data.dataset ?? {};
    return {
      datasetId: dataset.name ?? data.datasetId ?? 'langfuse-import',
      datasetVersion: dataset.version ?? data.datasetVersion ?? 'import',
      suite: dataset.suite ?? data.suite ?? 'release',
      cases: data.items.map((item) => item.input?.evalCase ?? item.input).filter(Boolean),
    };
  }
  throw new Error('Expected EvalDataset JSON with cases[] or Langfuse import JSON with items[].');
}

function promptCandidates(runnerDir) {
  const roots = [
    join(runnerDir, 'packages'),
    join(runnerDir, 'apps'),
    join(runnerDir, 'docs'),
  ].filter(existsSync);
  const patterns = [
    /strict evaluator/i,
    /judgePrompt/i,
    /judge.*conversation/i,
    /customer experience score/i,
    /business progression score/i,
    /persona integrity/i,
    /score config/i,
    /rubric/i,
    /evaluator/i,
  ];
  const matches = [];
  for (const root of roots) {
    for (const file of listFiles(root, (path) => /\.(ts|tsx|js|mjs|md|json)$/i.test(path), 1200)) {
      const text = readFileSync(file, 'utf8');
      const lines = text.split(/\r?\n/);
      lines.forEach((line, index) => {
        if (patterns.some((pattern) => pattern.test(line))) {
          matches.push({
            file: relPath(runnerDir, file),
            line: index + 1,
            text: clip(line.trim(), 220),
          });
        }
      });
    }
  }
  print({ runnerDir, matchCount: matches.length, matches: matches.slice(0, Number(flags.limit ?? 80)) });
}

function behaviorFilesCommand() {
  const workspaceDir = requireWorkspaceDir();
  print({
    workspaceDir,
    git: gitInfo(workspaceDir),
    files: behaviorFiles(workspaceDir),
  });
}

function requireWorkspaceDir() {
  const workspaceDir = resolveWorkspaceDir();
  if (!workspaceDir) {
    throw new Error('--workspace-dir or AGENT_EVAL_WORKSPACE_DIR must point to the target agent workspace.');
  }
  return workspaceDir;
}

function behaviorFiles(workspaceDir) {
  const files = [];
  const add = (category, rel, reason) => {
    const path = join(workspaceDir, rel);
    if (existsSync(path)) files.push({ category, path: rel, reason });
  };

  for (const rel of [
    'AGENTS.md',
    'CLAUDE.md',
    'IDENTITY.md',
    'SOUL.md',
    'USER.md',
    'README.md',
    'TOOLS.md',
    'DUTY-ESCALATION.md',
    'project_iteration.md',
  ]) {
    add('core', rel, 'core persona, policy, routing, or operating contract');
  }

  for (const file of listFiles(workspaceDir, (path) => {
    const rel = relPath(workspaceDir, path);
    if (/^(skills|skill|skills-disabled)\//.test(rel)) return false;
    return /(^|\/)(KNOWLEDGE|SOP|POLICY|LEAD|MEMORY|IDENTITY|SOUL)[^/]*\.md$/i.test(rel);
  }, 300)) {
    files.push({ category: 'core-reference', path: relPath(workspaceDir, file), reason: 'workspace-level knowledge, SOP, policy, or schema' });
  }

  for (const rootName of ['skills', 'skill', 'skills-disabled']) {
    const root = join(workspaceDir, rootName);
    for (const file of listFiles(root, (path) => path.endsWith('/SKILL.md') || path.includes('/references/') || path.endsWith('/evals.json'))) {
      files.push({ category: rootName === 'skills-disabled' ? 'disabled-skill' : 'skill', path: relPath(workspaceDir, file), reason: 'skill contract, corrective lesson, reference, or eval surface' });
    }
  }

  for (const rootName of ['memory', '.learnings', 'verification', 'testcases', 'evals']) {
    const root = join(workspaceDir, rootName);
    for (const file of listFiles(root, (path) => /\.(md|json|jsonl|yaml|yml)$/i.test(path), 300)) {
      files.push({ category: rootName, path: relPath(workspaceDir, file), reason: 'history, verification, or eval evidence; confirm whether it is live policy before blaming it' });
    }
  }

  return files;
}

function gitWindow() {
  const workspaceDir = requireWorkspaceDir();
  const mode = String(flags.paths ?? 'all');
  const paths = gitPathArgs(workspaceDir, mode);
  if (paths.length === 0) throw new Error(`No behavior files found for --paths ${mode}.`);

  let rangeArgs = [];
  if (flags.baseline && flags.candidate) {
    rangeArgs = [`${flags.baseline}..${flags.candidate}`];
  } else {
    if (flags.since) rangeArgs.push(`--since=${flags.since}`);
    if (flags.until) rangeArgs.push(`--until=${flags.until}`);
    if (rangeArgs.length === 0) rangeArgs = ['--max-count=30'];
  }

  const raw = gitOutput(workspaceDir, [
    'log',
    '--date=iso',
    '--format=%x1e%H%x1f%ad%x1f%an%x1f%s',
    '--name-status',
    ...rangeArgs,
    '--',
    ...paths,
  ]);

  print({
    workspaceDir,
    comparison: flags.baseline && flags.candidate ? { baseline: flags.baseline, candidate: flags.candidate } : { since: flags.since ?? null, until: flags.until ?? null },
    pathMode: mode,
    pathCount: paths.length,
    commits: parseGitLog(raw),
  });
}

function gitPathArgs(workspaceDir, mode) {
  const files = behaviorFiles(workspaceDir);
  const selected = files.filter((file) => {
    if (mode === 'core') return file.category === 'core' || file.category === 'core-reference';
    if (mode === 'skills') return file.category === 'skill' || file.category === 'disabled-skill';
    if (mode === 'eval') return ['verification', 'testcases', 'evals'].includes(file.category);
    if (mode === 'all') return true;
    throw new Error('--paths must be core, skills, eval, or all.');
  });
  return selected.map((file) => file.path);
}

function parseGitLog(raw) {
  return raw
    .split('\x1e')
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const lines = chunk.split(/\r?\n/);
      const [sha, date, author, subject] = lines.shift().split('\x1f');
      const files = lines
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [status, ...rest] = line.split(/\s+/);
          return { status, path: rest.join(' ') };
        });
      return { sha, date, author, subject, files };
    });
}

function runtimeSnapshot(env) {
  const agentId = String(flags['agent-id'] ?? env.AGENT_EVAL_AGENT_ID ?? 'customer-service');
  const homes = [
    flags['openclaw-home'],
    env.OPENCLAW_HOME,
    process.env.HOME ? join(process.env.HOME, '.openclaw') : null,
  ].filter(Boolean).map((value) => resolve(String(value))).filter(existsSync);
  print({
    agentId,
    inspected: homes.map((home) => summarizeRuntimeSnapshot(home, agentId)),
    warning: homes.length === 0 ? 'No OpenClaw home found. Set OPENCLAW_HOME or pass --openclaw-home.' : undefined,
  });
}

function intake(runnerDir) {
  const input = resolve(requireFlag('input'));
  if (!existsSync(input)) throw new Error('--input must point to a file or directory.');
  const stat = statSync(input);
  if (stat.isDirectory()) {
    if (existsSync(join(input, 'summary.json'))) {
      const old = flags['artifact-dir'];
      flags['artifact-dir'] = input;
      try {
        return artifactSummary(runnerDir);
      } finally {
        if (old === undefined) delete flags['artifact-dir'];
        else flags['artifact-dir'] = old;
      }
    }
    const candidateFiles = listFiles(input, (path) => /\.(json|md|markdown|csv)$/i.test(path), 200);
    return print({
      input,
      kind: 'directory',
      candidateFiles: candidateFiles.map((file) => relPath(input, file)),
      warning: 'Directory is not a runner artifact. Inspect candidateFiles and rerun intake on the right file.',
    });
  }
  if (/\.json$/i.test(input)) return jsonIntake(input);
  if (/\.(md|markdown)$/i.test(input)) return markdownIntake(input);
  if (/\.csv$/i.test(input)) {
    return print({
      input,
      kind: 'csv',
      preview: readFileSync(input, 'utf8').split(/\r?\n/).slice(0, 5),
      warning: 'CSV parsing is intentionally shallow. Convert to eval JSON or inspect with spreadsheet tooling.',
    });
  }
  return print({ input, kind: 'unknown', warning: 'Unsupported file type. Use JSON, Markdown, CSV, directory, or runner artifact.' });
}

function jsonIntake(input) {
  const data = readJsonIfExists(input);
  if (!data) return print({ input, kind: 'json', ok: false, error: 'JSON parse failed.' });
  if (Array.isArray(data.cases) || Array.isArray(data.items)) {
    const dataset = loadEvalDataset(input);
    return print({
      input,
      kind: Array.isArray(data.items) ? 'langfuse-import-json' : 'eval-dataset-json',
      datasetId: dataset.datasetId,
      datasetVersion: dataset.datasetVersion,
      suite: dataset.suite,
      caseCount: dataset.cases.length,
      cases: dataset.cases.slice(0, Number(flags.limit ?? 20)).map((item) => ({
        caseId: item.caseId ?? item.id,
        name: item.name,
        mode: item.simulation ? 'simulation' : item.script ? 'script' : 'unknown',
        preview: previewCase(item),
      })),
    });
  }
  if (data.ok !== undefined && Array.isArray(data.results)) {
    return print({ input, kind: 'runner-summary-json', summary: summarizeRun(data) });
  }
  const items = data.data ?? data.results;
  if (Array.isArray(items)) {
    return print({
      input,
      kind: 'result-array-json',
      itemCount: items.length,
      sample: items.slice(0, Number(flags.limit ?? 20)).map((item, index) => ({
        index,
        id: item.caseId ?? item.id ?? item.name,
        status: item.status ?? item.verdict ?? item.result ?? item.ok,
        preview: clip(redactTextOutput(JSON.stringify(item.output ?? item.observed ?? item.transcript ?? item.response ?? item)), 240),
      })),
    });
  }
  return print({ input, kind: 'json', topLevelKeys: Object.keys(data).slice(0, 40), warning: 'Unknown JSON shape. Inspect manually before attribution.' });
}

function markdownIntake(input) {
  const text = readFileSync(input, 'utf8');
  const lines = text.split(/\r?\n/);
  const headings = lines
    .map((line, index) => ({ line: index + 1, text: redactTextOutput(line.trim()) }))
    .filter((item) => /^#{1,4}\s+/.test(item.text))
    .slice(0, 80);
  const signals = lines
    .map((line, index) => ({ line: index + 1, text: redactTextOutput(line.trim()) }))
    .filter((item) => /(fail|failed|failure|pass|passed|regression|degrad|timeout|non.?comparable|gate|score|human|reply|handoff|wait|Langfuse|experiment)/i.test(item.text))
    .slice(0, 120);
  return print({
    input,
    kind: 'markdown',
    lineCount: lines.length,
    headings,
    signals,
    warning: signals.length === 0 ? 'No obvious eval/regression signals found; inspect manually.' : undefined,
  });
}

function findArtifactDir(runnerDir, runId) {
  const direct = join(runnerDir, 'artifacts', runId);
  if (existsSync(direct)) return direct;
  const roots = [join(runnerDir, 'artifacts')];
  while (roots.length) {
    const root = roots.pop();
    if (!root || !existsSync(root)) continue;
    for (const entry of readdirSync(root)) {
      const path = join(root, entry);
      if (!statSync(path).isDirectory()) continue;
      if (entry === runId) return path;
      roots.push(path);
    }
  }
  return undefined;
}

function latestArtifactDir(runnerDir) {
  const root = join(runnerDir, 'artifacts');
  if (!existsSync(root)) return undefined;
  const dirs = readdirSync(root)
    .map((name) => join(root, name))
    .filter((path) => statSync(path).isDirectory() && existsSync(join(path, 'summary.json')))
    .map((path) => ({ path, mtime: statSync(path).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  return dirs[0]?.path;
}

function findCaseResults(artifactDir) {
  const casesDir = join(artifactDir, 'cases');
  if (!existsSync(casesDir)) return [];
  return readdirSync(casesDir)
    .map((caseId) => join(casesDir, caseId, 'result.json'))
    .filter((path) => existsSync(path));
}

function summarizeRun(summary) {
  return {
    ok: summary.ok,
    runId: summary.runId,
    suite: summary.suite,
    datasetId: summary.datasetId,
    datasetVersion: summary.datasetVersion,
    caseCount: summary.caseCount,
    passed: summary.passed,
    failed: summary.failed,
    timeout: summary.timeout,
    nonComparable: summary.nonComparable,
    orchestrationError: summary.orchestrationError,
    comparability: summary.comparability,
  };
}

function summarizeRuntimeSnapshot(openclawHome, agentId) {
  const configPath = join(openclawHome, 'openclaw.json');
  const sessionsDir = join(openclawHome, 'agents', agentId, 'sessions');
  const sessionsPath = join(sessionsDir, 'sessions.json');
  const config = readJsonIfExists(configPath);
  const sessions = readJsonIfExists(sessionsPath);
  return {
    agentId,
    configPath: existsSync(configPath) ? configPath : null,
    sessionsPath: existsSync(sessionsPath) ? sessionsPath : null,
    agent: findAgent(config, agentId),
    sessions: summarizeSessions(sessions),
  };
}

function findAgent(config, agentId) {
  const list = config?.agents?.list;
  if (!Array.isArray(list)) return null;
  const agent = list.find((item) => item?.id === agentId);
  if (!agent) return null;
  return {
    id: agent.id,
    workspace: agent.workspace,
    skills: Array.isArray(agent.skills) ? agent.skills : null,
  };
}

function summarizeSessions(sessions) {
  if (!sessions || typeof sessions !== 'object') return null;
  const entries = Object.entries(sessions);
  const latest = entries.map(([key, value]) => {
    const snapshot = value?.skillsSnapshot;
    const prompt = typeof snapshot?.prompt === 'string' ? snapshot.prompt : '';
    return {
      key,
      updatedAt: value?.updatedAt ?? null,
      hasSnapshot: Boolean(snapshot),
      skillFilter: snapshot?.skillFilter ?? null,
      skillCount: Array.isArray(snapshot?.skills) ? snapshot.skills.length : 0,
      promptSha256: prompt ? sha256(prompt) : null,
    };
  }).sort((a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0)).slice(0, 5);
  return { count: entries.length, latest };
}

function averageNumericScores(scoresData) {
  const grouped = new Map();
  for (const score of scoresData) {
    if (typeof score.value !== 'number') continue;
    const bucket = grouped.get(score.name) ?? { count: 0, sum: 0 };
    bucket.count += 1;
    bucket.sum += score.value;
    grouped.set(score.name, bucket);
  }
  return [...grouped.entries()].map(([name, bucket]) => ({
    name,
    count: bucket.count,
    average: bucket.sum / bucket.count,
  }));
}

function previewCase(item) {
  const source = item.simulation?.initialMessage ??
    item.script?.[0]?.text ??
    item.simulation?.historicalTranscript?.[0]?.text ??
    item.name ??
    '';
  return clip(redactTextOutput(String(source)), 240);
}

function redactOutput(value) {
  return redactValue(value, { allowCustomerData: isUnsafeRawOutput() });
}

function isUnsafeRawOutput() {
  return Boolean(flags['unsafe-raw-output'] || flags['unsafe-raw']);
}

function redactTextOutput(value) {
  return isUnsafeRawOutput() ? value : redactSensitiveString(value);
}

function redactValue(value, options, key = '') {
  if (value === null || value === undefined) return value;
  if (isSecretKey(key)) return '[redacted]';
  if (!options.allowCustomerData && isCustomerContactKey(key)) return '[redacted]';
  if (typeof value === 'string') return options.allowCustomerData ? value : redactSensitiveString(value);
  if (Array.isArray(value)) return value.map((item) => redactValue(item, options));
  if (typeof value !== 'object') return value;
  const out = {};
  for (const [childKey, child] of Object.entries(value)) {
    out[childKey] = redactValue(child, options, childKey);
  }
  return out;
}

function isSecretKey(key) {
  return /token|secret|password|credential|authorization|cookie|api[_-]?key/i.test(key);
}

function isCustomerContactKey(key) {
  return /phone|e164|email|contact|customerName|customerE164|customerPhone|waAccountId/i.test(key);
}

function redactSensitiveString(value) {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/\+\d[\d\s().-]{6,}\d/g, '[redacted-phone]');
}

function readJsonIfExists(path) {
  if (!path || !existsSync(path)) return undefined;
  return JSON.parse(readFileSync(path, 'utf8'));
}

function gitInfo(dir) {
  try {
    const root = gitOutput(dir, ['rev-parse', '--show-toplevel']).trim();
    if (!root) return null;
    const head = gitOutput(root, ['rev-parse', 'HEAD']).trim();
    const branch = gitOutput(root, ['rev-parse', '--abbrev-ref', 'HEAD']).trim();
    const dirty = gitOutput(root, ['status', '--porcelain']).split(/\r?\n/).filter(Boolean).length;
    return { root, branch, head, dirtyFiles: dirty };
  } catch {
    return null;
  }
}

function gitOutput(dir, args) {
  const result = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || `git ${args.join(' ')} failed`).trim());
  }
  return result.stdout;
}

function check(name, ok, detail) {
  return { name, ok: Boolean(ok), detail };
}

function resolveOptionalDir(value) {
  if (!value) return undefined;
  const dir = resolve(String(value));
  return existsSync(dir) ? dir : undefined;
}

function redactUrl(value) {
  if (!value) return 'missing';
  try {
    const url = new URL(value);
    return `${url.protocol}//${url.host}${url.pathname}`;
  } catch {
    return 'invalid-url';
  }
}

function listFiles(root, predicate, limit = 800) {
  if (!existsSync(root)) return [];
  const out = [];
  const stack = [root];
  while (stack.length && out.length < limit) {
    const dir = stack.pop();
    for (const name of readdirSync(dir)) {
      if (['.git', 'node_modules', 'dist', '.omx'].includes(name)) continue;
      const path = join(dir, name);
      const stat = statSync(path);
      if (stat.isDirectory()) stack.push(path);
      else if (predicate(path)) out.push(path);
    }
  }
  return out;
}

function isPidAlive(pid) {
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch {
    return false;
  }
}

function tail(path, lines) {
  return readFileSync(path, 'utf8').split(/\r?\n/).slice(-lines).join('\n');
}

function makeRunId() {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '');
  return `eval-${stamp}-${Math.random().toString(36).slice(2, 8)}`;
}

function relPath(root, path) {
  return path.startsWith(root) ? path.slice(root.length).replace(/^\/+/, '') : path;
}

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

function clip(text, max) {
  const value = String(text ?? '');
  return value.length > max ? `${value.slice(0, max - 3)}...` : value;
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

function print(value) {
  if (flags.json) console.log(JSON.stringify(value));
  else console.log(JSON.stringify(value, null, 2));
}
