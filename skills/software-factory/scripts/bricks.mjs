import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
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
      return [`${where}.source: a local source is only allowed in project or personal bricks`];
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

function layerIndex(defaults, personal = null) {
  const byId = new Map();
  const locked = new Set();
  const bricks = isObject(defaults) && Array.isArray(defaults.bricks) ? defaults.bricks : [];
  for (const brick of bricks) {
    if (isObject(brick) && typeof brick.id === 'string') {
      byId.set(brick.id, brick);
      if (brick.locked === true) locked.add(brick.id);
    }
  }

  const personalIds = new Set();
  if (isObject(personal) && Array.isArray(personal.add)) {
    for (const brick of personal.add) {
      if (isObject(brick) && typeof brick.id === 'string') personalIds.add(brick.id);
    }
  }

  return { byId, locked, personalIds };
}

function validateLayer(data, options) {
  const {
    label,
    known,
    locked,
    allowLocal,
    requireMyPrefix = false,
    ignoreUnknownMy = false,
    replaceable = new Set(),
    includeOwnAdds = false,
  } = options;

  if (!isObject(data)) {
    return [`${label}: must be an object`];
  }

  const errors = [];
  for (const key of unknownKeys(data, PROJECT_KEYS)) {
    errors.push(`${label}.${key}: unknown key`);
  }
  if (data.version !== 1) {
    errors.push(`${label}.version: must be 1`);
  }

  const add = data.add === undefined ? [] : data.add;
  const addedIds = new Set();
  if (!Array.isArray(add)) {
    errors.push(`${label}.add: must be an array`);
  } else {
    const seen = new Set();
    add.forEach((brick, index) => {
      const where = `${label}.add[${index}]`;
      errors.push(...validateBrick(brick, where, { allowLocked: false, allowLocal }));
      if (isObject(brick) && typeof brick.id === 'string') {
        if (requireMyPrefix && !brick.id.startsWith('my-')) {
          errors.push(`${where}.id: must start with "my-"`);
        }
        if ((known.has(brick.id) && !replaceable.has(brick.id)) || seen.has(brick.id)) {
          errors.push(`${where}.id: duplicate id "${brick.id}"`);
        }
        seen.add(brick.id);
        addedIds.add(brick.id);
      }
    });
  }

  const referenced = includeOwnAdds ? new Set([...known.keys(), ...addedIds]) : known;
  const referenceState = (id) => {
    if (referenced.has(id)) return 'known';
    if (ignoreUnknownMy && typeof id === 'string' && id.startsWith('my-')) return 'ignored';
    return 'unknown';
  };

  const move = data.move === undefined ? {} : data.move;
  if (!isObject(move)) {
    errors.push(`${label}.move: must be an object`);
  } else {
    for (const [id, position] of Object.entries(move)) {
      const where = `${label}.move.${id}`;
      const state = referenceState(id);
      if (state === 'unknown') {
        errors.push(`${where}: unknown brick id`);
      } else if (state === 'known' && locked.has(id)) {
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
    errors.push(`${label}.disable: must be an array`);
  } else {
    disable.forEach((id, index) => {
      const where = `${label}.disable[${index}]`;
      if (typeof id !== 'string') {
        errors.push(`${where}: must be a brick id`);
        return;
      }
      const state = referenceState(id);
      if (state === 'unknown') {
        errors.push(`${where}: unknown brick id "${id}"`);
      } else if (state === 'known' && locked.has(id)) {
        errors.push(`${where}: locked brick "${id}" cannot be disabled`);
      }
    });
  }

  return errors;
}

export function validateProject(data, defaults, { personalIds = [] } = {}) {
  const { byId, locked } = layerIndex(defaults);
  return validateLayer(data, {
    label: 'project',
    known: byId,
    locked,
    allowLocal: true,
    ignoreUnknownMy: true,
    replaceable: new Set(personalIds),
    includeOwnAdds: false,
  });
}

export function validatePersonal(data, defaults) {
  const { byId, locked } = layerIndex(defaults);
  return validateLayer(data, {
    label: 'personal',
    known: byId,
    locked,
    allowLocal: true,
    requireMyPrefix: true,
    ignoreUnknownMy: false,
    replaceable: new Set(),
    includeOwnAdds: true,
  });
}

function cloneBrick(brick) {
  return { ...brick, source: { ...brick.source } };
}

export function resolveBricks(defaults, project, personal = null) {
  const base = isObject(defaults) && Array.isArray(defaults.bricks) ? defaults.bricks : [];
  const entries = base.map((brick, index) => ({ brick: cloneBrick(brick), seq: index }));
  const disabledIds = new Set();
  let nextSeq = base.length;

  function applyLayer(layer, { replaceAdds }) {
    if (!isObject(layer)) return;

    const added = Array.isArray(layer.add) ? layer.add : [];
    for (const brick of added) {
      const existing = replaceAdds
        ? entries.findIndex((entry) => entry.brick.id === brick.id)
        : -1;
      if (existing !== -1) {
        entries[existing] = { brick: cloneBrick(brick), seq: entries[existing].seq };
      } else {
        entries.push({ brick: cloneBrick(brick), seq: nextSeq });
        nextSeq += 1;
      }
    }

    const move = isObject(layer.move) ? layer.move : {};
    for (const entry of entries) {
      const position = move[entry.brick.id];
      if (isObject(position) && !entry.brick.locked) {
        entry.brick.phase = position.phase;
        entry.brick.moment = position.moment;
      }
    }

    const disabled = Array.isArray(layer.disable) ? layer.disable : [];
    for (const id of disabled) disabledIds.add(id);
  }

  applyLayer(personal, { replaceAdds: false });
  applyLayer(project, { replaceAdds: true });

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

export async function loadBricks(skillDir, projectDir, { userDir } = {}) {
  const defaultsFile = path.join(skillDir, 'bricks.json');
  const defaultsText = await readText(defaultsFile);
  if (defaultsText.missing) {
    return {
      bricks: [],
      project: null,
      personal: null,
      errors: [`${defaultsFile}: missing default bricks file`],
    };
  }
  if (defaultsText.error) {
    return { bricks: [], project: null, personal: null, errors: [defaultsText.error] };
  }

  const parsedDefaults = parseFile(defaultsText.text, defaultsFile);
  if (parsedDefaults.error) {
    return { bricks: [], project: null, personal: null, errors: [parsedDefaults.error] };
  }
  const defaults = parsedDefaults.data;
  const defaultsErrors = validateDefaults(defaults);
  if (defaultsErrors.length > 0) {
    return { bricks: [], project: null, personal: null, errors: defaultsErrors };
  }

  const resolvedUserDir = userDir ?? path.join(os.homedir(), '.software-factory');
  const personalFile = path.join(resolvedUserDir, 'bricks.json');
  const errors = [];
  let personal = null;
  const personalText = await readText(personalFile);
  if (personalText.error) {
    errors.push(personalText.error);
  } else if (!personalText.missing) {
    const parsedPersonal = parseFile(personalText.text, personalFile);
    if (parsedPersonal.error) {
      errors.push(parsedPersonal.error);
    } else {
      const personalErrors = validatePersonal(parsedPersonal.data, defaults);
      if (personalErrors.length > 0) {
        errors.push(...personalErrors.map((error) => `${personalFile}: ${error}`));
      } else {
        personal = parsedPersonal.data;
      }
    }
  }

  const projectFile = path.join(projectDir, 'docs', 'bricks.json');
  const projectText = await readText(projectFile);
  if (projectText.missing) {
    return {
      bricks: resolveBricks(defaults, null, personal),
      project: null,
      personal,
      errors,
    };
  }
  if (projectText.error) {
    return {
      bricks: resolveBricks(defaults, null, personal),
      project: null,
      personal,
      errors: [...errors, projectText.error],
    };
  }

  const parsedProject = parseFile(projectText.text, projectFile);
  if (parsedProject.error) {
    return {
      bricks: resolveBricks(defaults, null, personal),
      project: null,
      personal,
      errors: [...errors, parsedProject.error],
    };
  }

  const { personalIds } = layerIndex(defaults, personal);
  const projectErrors = validateProject(parsedProject.data, defaults, { personalIds });
  if (projectErrors.length > 0) {
    return {
      bricks: resolveBricks(defaults, null, personal),
      project: null,
      personal,
      errors: [...errors, ...projectErrors.map((error) => `${projectFile}: ${error}`)],
    };
  }

  return {
    bricks: resolveBricks(defaults, parsedProject.data, personal),
    project: parsedProject.data,
    personal,
    errors,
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
