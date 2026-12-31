import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { parse } from 'yaml';

/** Helpers that read the workflow files as documents, never as raw text. */

export interface Step {
  name?: string;
  id?: string;
  uses?: string;
  run?: string;
  if?: string;
  shell?: string;
  env?: Record<string, string>;
  with?: Record<string, unknown>;
  'working-directory'?: string;
  'continue-on-error'?: boolean;
}

export interface Job {
  name?: string;
  needs?: string | string[];
  if?: string;
  steps?: Step[];
  outputs?: Record<string, string>;
  permissions?: Record<string, string>;
  'timeout-minutes'?: number;
}

export interface Workflow {
  on?: Record<string, unknown>;
  jobs: Record<string, Job | undefined>;
}

interface CompositeAction {
  runs?: { steps?: Step[] };
}

export const repoRoot = join(import.meta.dirname, '..', '..');
export const githubDir = join(repoRoot, '.github');
const workflowDir = join(githubDir, 'workflows');
const actionsDir = join(githubDir, 'actions');

export const readText = (path: string): string => readFileSync(path, 'utf8');

export const documents = readdirSync(workflowDir)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => ({
    name,
    text: readText(join(workflowDir, name)),
    doc: parse(readText(join(workflowDir, name))) as Workflow,
  }));

// A composite action carries the same pin rule as a workflow.
export const actions = readdirSync(actionsDir)
  .filter((entry) => existsSync(join(actionsDir, entry, 'action.yml')))
  .map((entry) => {
    const text = readText(join(actionsDir, entry, 'action.yml'));
    return {
      name: `.github/actions/${entry}`,
      text,
      steps: (parse(text) as CompositeAction).runs?.steps ?? [],
    };
  });

export const ciText = readText(join(workflowDir, 'ci.yml'));
export const ci = parse(ciText) as Workflow;
export const setupFrontend = actions.find(
  (action) => action.name === '.github/actions/setup-frontend',
);
export const setupBackend = actions.find(
  (action) => action.name === '.github/actions/setup-backend',
);

/** The named job, or a clear failure when the workflow has no such job. */
export const job = (name: string, doc: Workflow = ci): Job => {
  const found = doc.jobs[name];
  if (found === undefined) {
    throw new Error(`The workflow has no ${name} job.`);
  }
  return found;
};

/** The job names a job depends on, whether it writes one or a list. */
export const needs = (target: Job): string[] => {
  if (typeof target.needs === 'string') {
    return [target.needs];
  }
  return target.needs ?? [];
};

/** Every shell command a list of steps runs. */
export const runs = (list: Step[]): string[] =>
  list.map((step) => step.run).filter((run): run is string => !!run);

/** The step that runs a given action, matched on its `uses` reference. */
export const usesStep = (list: Step[], action: string): Step => {
  const found = list.find((step) => (step.uses ?? '').includes(action));
  if (found === undefined) {
    throw new Error(`No step uses ${action}.`);
  }
  return found;
};

export const stepsOf = (name: string): Step[] => job(name).steps ?? [];

const allSteps = [
  ...documents.flatMap(({ name, doc }) =>
    Object.entries(doc.jobs).flatMap(([jobName, target]) =>
      (target?.steps ?? []).map((step) => ({
        source: `${name}#${jobName}`,
        step,
      })),
    ),
  ),
  ...actions.flatMap(({ name, steps }) =>
    steps.map((step) => ({ source: name, step })),
  ),
];

/** Every action reference, across the workflows and the composite actions. */
export const usesRefs = allSteps
  .map(({ source, step }) => ({ source, ref: step.uses }))
  .filter((entry): entry is { source: string; ref: string } => !!entry.ref)
  // A local action reference has no version to pin.
  .filter(({ ref }) => !ref.startsWith('./'));
