import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PHASES = [
  'idea',
  'product-ux',
  'architecture-data',
  'plan',
  'build',
  'quality',
  'release',
  'operations',
  'execution',
];

export const MOMENTS = ['start', 'during', 'gate'];

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const SKILL_PATTERN = /^[a-z0-9][a-z0-9-]*(:[a-z0-9][a-z0-9-]*)?$/;

const BRICK_KEYS = ['id', 'skill', 'phase', 'moment', 'mandatory', 'when', 'source', 'locked'];
const DEFAULT_KEYS = ['version', 'bricks'];
const PROJECT_KEYS = ['version', 'add', 'move', 'disable'];

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function unknownKeys(value, allowed) {
  return Object.keys(value).filter((key) => !allowed.includes(key));
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function validateSource(source, where, { allowLocal }) {
  const errors = [];
  if (!isObject(source)) {
    return [`${where}.source: must be an object`];
  }
  const keys = Object.keys(source);

  if (keys.includes('local')) {
    if (!allowLocal) {
      return [`${where}.source: a local source is only allowed in project bricks`];
    }
    if (source.local !== true) {
      errors.push(`${where}.source.local: must be true`);
    }
    for (const key of keys) {
      if (key !== 'local') errors.push(`${where}.source.${key}: not allowed with local`);
    }
    return errors;
  }

  if (keys.includes('builtin')) {
    if (!isNonEmptyString(source.builtin)) {
      errors.push(`${where}.source.builtin: must be a non-empty string`);
    }
    for (const key of keys) {
      if (key !== 'builtin') errors.push(`${where}.source.${key}: not allowed with builtin`);
    }
    return errors;
  }

  if (keys.includes('url') || keys.includes('install')) {
    if (!isNonEmptyString(source.url)) {
      errors.push(`${where}.source.url: must be an https URL`);
    } else if (!/^https:\/\/\S+$/.test(source.url)) {
      errors.push(`${where}.source.url: must start with https://`);
    }
    if (!isNonEmptyString(source.install)) {
      errors.push(`${where}.source.install: must be a non-empty string`);
    }
    for (const key of keys) {
      if (key !== 'url' && key !== 'install') {
        errors.push(`${where}.source.${key}: unknown key`);
      }
    }
    return errors;
  }

  errors.push(`${where}.source: must be {url, install}, {builtin} or a project-local {local: true}`);
  return errors;
}

function validateBrick(brick, where, { allowLocked, allowLocal }) {
  if (!isObject(brick)) {
    return [`${where}: must be an object`];
  }

  const errors = [];
  const allowed = allowLocked ? BRICK_KEYS : BRICK_KEYS.filter((key) => key !== 'locked');
  for (const key of unknownKeys(brick, allowed)) {
    errors.push(`${where}.${key}: unknown key`);
  }

  if (typeof brick.id !== 'string' || !ID_PATTERN.test(brick.id)) {
    errors.push(`${where}.id: must match ${ID_PATTERN}`);
  }
  if (typeof brick.skill !== 'string' || !SKILL_PATTERN.test(brick.skill)) {
    errors.push(`${where}.skill: must match ${SKILL_PATTERN}`);
  }
  if (!PHASES.includes(brick.phase)) {
    errors.push(`${where}.phase: must be one of ${PHASES.join(', ')}`);
  }
  if (!MOMENTS.includes(brick.moment)) {
    errors.push(`${where}.moment: must be one of ${MOMENTS.join(', ')}`);
  }
  if (typeof brick.mandatory !== 'boolean') {
    errors.push(`${where}.mandatory: must be a boolean`);
  }
  if (!isNonEmptyString(brick.when)) {
    errors.push(`${where}.when: must be a non-empty string`);
  }
  if (!Object.hasOwn(brick, 'source')) {
    errors.push(`${where}.source: required`);
  } else {
    errors.push(...validateSource(brick.source, where, { allowLocal }));
  }
  if (Object.hasOwn(brick, 'locked') && typeof brick.locked !== 'boolean') {
    errors.push(`${where}.locked: must be a boolean`);
  }

  return errors;
}

export function validateDefaults(data) {
  if (!isObject(data)) {
    return ['defaults: must be an object'];
  }

  const errors = [];
  for (const key of unknownKeys(data, DEFAULT_KEYS)) {
    errors.push(`defaults.${key}: unknown key`);
  }
  if (data.version !== 1) {
    errors.push('defaults.version: must be 1');
  }
  if (!Array.isArray(data.bricks)) {
    errors.push('defaults.bricks: must be an array');
    return errors;
  }

  const seen = new Set();
  data.bricks.forEach((brick, index) => {
    const where = `defaults.bricks[${index}]`;
    errors.push(...validateBrick(brick, where, { allowLocked: true, allowLocal: false }));
    if (isObject(brick) && typeof brick.id === 'string') {
      if (seen.has(brick.id)) {
        errors.push(`${where}.id: duplicate id "${brick.id}"`);
      }
      seen.add(brick.id);
    }
  });

  return errors;
}

export function validateProject(data, defaults) {
  if (!isObject(data)) {
    return ['project: must be an object'];
  }

  const errors = [];
  for (const key of unknownKeys(data, PROJECT_KEYS)) {
    errors.push(`project.${key}: unknown key`);
  }
  if (data.version !== 1) {
    errors.push('project.version: must be 1');
  }

  const defaultBricks = isObject(defaults) && Array.isArray(defaults.bricks) ? defaults.bricks : [];
  const byId = new Map();
  const locked = new Set();
  for (const brick of defaultBricks) {
    if (isObject(brick) && typeof brick.id === 'string') {
      byId.set(brick.id, brick);
      if (brick.locked === true) locked.add(brick.id);
    }
  }

  const add = data.add === undefined ? [] : data.add;
  if (!Array.isArray(add)) {
    errors.push('project.add: must be an array');
  } else {
    const seen = new Set();
    add.forEach((brick, index) => {
      const where = `project.add[${index}]`;
      errors.push(...validateBrick(brick, where, { allowLocked: false, allowLocal: true }));
      if (isObject(brick) && typeof brick.id === 'string') {
        if (byId.has(brick.id) || seen.has(brick.id)) {
          errors.push(`${where}.id: duplicate id "${brick.id}"`);
        }
        seen.add(brick.id);
      }
    });
  }

  const move = data.move === undefined ? {} : data.move;
  if (!isObject(move)) {
    errors.push('project.move: must be an object');
  } else {
    for (const [id, position] of Object.entries(move)) {
      const where = `project.move.${id}`;
      if (!byId.has(id)) {
        errors.push(`${where}: unknown brick id`);
      } else if (locked.has(id)) {
        errors.push(`${where}: locked brick cannot be moved`);
      }
      if (!isObject(position)) {
        errors.push(`${where}: must be an object with phase and moment`);
        continue;
      }
      for (const key of unknownKeys(position, ['phase', 'moment'])) {
        errors.push(`${where}.${key}: unknown key`);
      }
      if (!PHASES.includes(position.phase)) {
        errors.push(`${where}.phase: must be one of ${PHASES.join(', ')}`);
      }
      if (!MOMENTS.includes(position.moment)) {
        errors.push(`${where}.moment: must be one of ${MOMENTS.join(', ')}`);
      }
    }
  }

  const disable = data.disable === undefined ? [] : data.disable;
  if (!Array.isArray(disable)) {
    errors.push('project.disable: must be an array');
  } else {
    disable.forEach((id, index) => {
      const where = `project.disable[${index}]`;
      if (typeof id !== 'string') {
        errors.push(`${where}: must be a brick id`);
      } else if (!byId.has(id)) {
        errors.push(`${where}: unknown brick id "${id}"`);
      } else if (locked.has(id)) {
        errors.push(`${where}: locked brick "${id}" cannot be disabled`);
      }
    });
  }

  return errors;
}

function cloneBrick(brick) {
  return { ...brick, source: { ...brick.source } };
}

export function resolveBricks(defaults, project) {
  const base = isObject(defaults) && Array.isArray(defaults.bricks) ? defaults.bricks : [];
  const entries = base.map((brick, index) => ({ brick: cloneBrick(brick), seq: index }));

  const move = isObject(project) && isObject(project.move) ? project.move : {};
  for (const entry of entries) {
    const position = move[entry.brick.id];
    if (isObject(position) && !entry.brick.locked) {
      entry.brick.phase = position.phase;
      entry.brick.moment = position.moment;
    }
  }

  const disabled = isObject(project) && Array.isArray(project.disable) ? project.disable : [];
  const disabledIds = new Set(disabled);

  const added = isObject(project) && Array.isArray(project.add) ? project.add : [];
  added.forEach((brick, index) => {
    entries.push({ brick: cloneBrick(brick), seq: base.length + index });
  });

  return entries
    .filter(({ brick }) => !disabledIds.has(brick.id))
    .sort((a, b) => {
      const phase = PHASES.indexOf(a.brick.phase) - PHASES.indexOf(b.brick.phase);
      if (phase !== 0) return phase;
      const moment = MOMENTS.indexOf(a.brick.moment) - MOMENTS.indexOf(b.brick.moment);
      if (moment !== 0) return moment;
      return a.seq - b.seq;
    })
    .map(({ brick }) => brick);
}

function parseFile(text, file) {
  try {
    return { data: JSON.parse(text.replace(/^\uFEFF/, '')) };
  } catch (error) {
    return { error: `${file}: invalid JSON (${error.message})` };
  }
}

async function readText(file) {
  try {
    return { text: await readFile(file, 'utf8') };
  } catch (error) {
    if (error.code === 'ENOENT') return { missing: true };
    return { error: `${file}: ${error.message}` };
  }
}

export async function loadBricks(skillDir, projectDir) {
  const defaultsFile = path.join(skillDir, 'bricks.json');
  const defaultsText = await readText(defaultsFile);
  if (defaultsText.missing) {
    return { bricks: [], project: null, errors: [`${defaultsFile}: missing default bricks file`] };
  }
  if (defaultsText.error) {
    return { bricks: [], project: null, errors: [defaultsText.error] };
  }

  const parsedDefaults = parseFile(defaultsText.text, defaultsFile);
  if (parsedDefaults.error) {
    return { bricks: [], project: null, errors: [parsedDefaults.error] };
  }
  const defaults = parsedDefaults.data;
  const defaultsErrors = validateDefaults(defaults);
  if (defaultsErrors.length > 0) {
    return { bricks: [], project: null, errors: defaultsErrors };
  }

  const projectFile = path.join(projectDir, 'docs', 'bricks.json');
  const projectText = await readText(projectFile);
  if (projectText.missing) {
    return { bricks: resolveBricks(defaults, null), project: null, errors: [] };
  }
  if (projectText.error) {
    return { bricks: resolveBricks(defaults, null), project: null, errors: [projectText.error] };
  }

  const parsedProject = parseFile(projectText.text, projectFile);
  if (parsedProject.error) {
    return { bricks: resolveBricks(defaults, null), project: null, errors: [parsedProject.error] };
  }

  const projectErrors = validateProject(parsedProject.data, defaults);
  if (projectErrors.length > 0) {
    return { bricks: resolveBricks(defaults, null), project: null, errors: projectErrors };
  }

  return {
    bricks: resolveBricks(defaults, parsedProject.data),
    project: parsedProject.data,
    errors: [],
  };
}

async function main() {
  const [projectDir, phase] = process.argv.slice(2);
  if (!projectDir) {
    process.stderr.write('usage: node bricks.mjs <projectDir> [phase]\n');
    process.exitCode = 2;
    return;
  }

  const skillDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const result = await loadBricks(skillDir, path.resolve(projectDir));
  const bricks = phase ? result.bricks.filter((brick) => brick.phase === phase) : result.bricks;
  process.stdout.write(`${JSON.stringify({ bricks, errors: result.errors }, null, 2)}\n`);
  process.exitCode = result.errors.length > 0 ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await main();
}
