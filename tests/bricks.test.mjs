import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm, symlink } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PHASES,
  MOMENTS,
  validateDefaults,
  validateProject,
  resolveBricks,
  loadBricks,
} from '../skills/software-factory/scripts/bricks.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const skillDir = path.join(here, '..', 'skills', 'software-factory');
const bricksPath = path.join(skillDir, 'scripts', 'bricks.mjs');

async function readDefaults() {
  return JSON.parse(await readFile(path.join(skillDir, 'bricks.json'), 'utf8'));
}

async function projectDirWithProject(project) {
  const parent = await mkdtemp(path.join(tmpdir(), 'bricks-'));
  const dir = path.join(parent, 'mes projets é');
  await mkdir(path.join(dir, 'docs'), { recursive: true });
  if (project !== undefined) {
    const text = typeof project === 'string' ? project : JSON.stringify(project);
    await writeFile(path.join(dir, 'docs', 'bricks.json'), text, 'utf8');
  }
  return { parent, dir };
}

function project(overrides = {}) {
  return { version: 1, ...overrides };
}

function brick(overrides = {}) {
  return {
    id: 'extra-brick',
    skill: 'extra-skill',
    phase: 'build',
    moment: 'during',
    mandatory: false,
    when: 'The project needs it.',
    source: { url: 'https://github.com/example/skills', install: 'npx skills add example/skills' },
    ...overrides,
  };
}

test('shipped defaults are valid', async () => {
  const defaults = await readDefaults();
  assert.deepEqual(validateDefaults(defaults), []);
});

test('no brick install string pipes into a shell', async () => {
  const defaults = await readDefaults();
  const offenders = defaults.bricks
    .filter((brick) => typeof brick.source?.install === 'string' && /\|\s*(?:ba|z|da)?sh\b/.test(brick.source.install))
    .map((brick) => brick.id);
  assert.deepEqual(offenders, []);
});

test('floorplan is mandatory and locked at architecture, build gate and release', async () => {
  const defaults = await readDefaults();
  const expected = {
    'floorplan-architecture': { phase: 'architecture-data', moment: 'gate' },
    'floorplan-build': { phase: 'build', moment: 'gate' },
    'floorplan-release': { phase: 'release', moment: 'start' },
  };
  for (const [id, position] of Object.entries(expected)) {
    const found = defaults.bricks.find((item) => item.id === id);
    assert.ok(found, `missing ${id}`);
    assert.equal(found.skill, 'floorplan');
    assert.equal(found.phase, position.phase, `${id} phase`);
    assert.equal(found.moment, position.moment, `${id} moment`);
    assert.equal(found.mandatory, true, `${id} mandatory`);
    assert.equal(found.locked, true, `${id} locked`);
  }
});

test('project can add, move, disable', async () => {
  const defaults = await readDefaults();
  const valid = project({
    add: [brick({ id: 'extra-build' })],
    move: { 'measure-operations': { phase: 'idea', moment: 'during' } },
    disable: ['last30days-idea'],
  });
  assert.deepEqual(validateProject(valid, defaults), []);

  const bricks = resolveBricks(defaults, valid);
  const ids = bricks.map((item) => item.id);
  assert.ok(ids.includes('extra-build'), 'added brick is present');
  assert.ok(!ids.includes('last30days-idea'), 'disabled brick is gone');
  assert.ok(ids.includes('measure-operations'), 'moved brick is still present');

  const idea = bricks.filter((item) => item.phase === 'idea');
  assert.equal(idea.at(-1).id, 'measure-operations', 'moved brick sits at the end of its new phase');
  assert.ok(idea.findIndex((item) => item.id === 'measure-operations') > idea.findIndex((item) => item.id === 'grilling-idea'));

  const extra = bricks.find((item) => item.id === 'extra-build');
  assert.equal(extra.phase, 'build');

  const phaseOrder = bricks.map((item) => PHASES.indexOf(item.phase));
  assert.deepEqual(phaseOrder, [...phaseOrder].sort((a, b) => a - b), 'phases stay in order');
  for (const phase of PHASES) {
    const moments = bricks.filter((item) => item.phase === phase).map((item) => MOMENTS.indexOf(item.moment));
    assert.deepEqual(moments, [...moments].sort((a, b) => a - b), `moments stay in order in ${phase}`);
  }
});

test('locked brick cannot be moved or disabled', async () => {
  const defaults = await readDefaults();
  const errors = validateProject(
    project({
      move: { 'floorplan-architecture': { phase: 'build', moment: 'during' } },
      disable: ['floorplan-build'],
    }),
    defaults,
  );
  assert.equal(errors.length, 2, errors.join('\n'));
  assert.ok(errors.some((error) => error.includes('floorplan-architecture')));
  assert.ok(errors.some((error) => error.includes('floorplan-build')));
});

test('rejects unknown keys, locked in add, duplicate id, unknown id, unknown phase, non-https source, bad skill name', async () => {
  const defaults = await readDefaults();
  const cases = {
    'unknown project key': project({ bogus: true }),
    'locked in add': project({ add: [brick({ locked: true })] }),
    'duplicate id': project({ add: [brick({ id: 'grilling-idea' })] }),
    'unknown id': project({ move: { 'no-such-brick': { phase: 'build', moment: 'during' } } }),
    'unknown phase': project({ add: [brick({ phase: 'nope' })] }),
    'non-https source': project({ add: [brick({ source: { url: 'http://example.com/skills', install: 'npx x' } })] }),
    'bad skill name': project({ add: [brick({ skill: 'Bad Skill' })] }),
  };
  for (const [name, value] of Object.entries(cases)) {
    const errors = validateProject(value, defaults);
    assert.ok(errors.length > 0, `${name} should be rejected`);
  }
});

test('local skill source is allowed in project add but not in shipped defaults', async () => {
  const defaults = await readDefaults();
  const localBrick = brick({ id: 'my-local-brick', skill: 'my-local-skill', source: { local: true } });
  assert.deepEqual(validateProject(project({ add: [localBrick] }), defaults), []);

  const shipped = structuredClone(defaults);
  shipped.bricks.push(structuredClone(localBrick));
  const errors = validateDefaults(shipped);
  assert.ok(errors.length > 0, 'defaults may not use a local source');
});

test('broken JSON falls back to defaults and leaves file bytes unchanged', async () => {
  const defaults = await readDefaults();
  const { parent, dir } = await projectDirWithProject('{ this is not JSON');
  try {
    const file = path.join(dir, 'docs', 'bricks.json');
    const before = await readFile(file);
    const result = await loadBricks(skillDir, dir);
    const after = await readFile(file);

    assert.deepEqual(before, after, 'broken file is not rewritten');
    assert.equal(result.project, null);
    assert.ok(result.errors.length > 0);
    assert.deepEqual(result.bricks, resolveBricks(defaults, null));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('missing project file is not an error', async () => {
  const defaults = await readDefaults();
  const { parent, dir } = await projectDirWithProject(undefined);
  try {
    const result = await loadBricks(skillDir, dir);
    assert.deepEqual(result.errors, []);
    assert.equal(result.project, null);
    assert.deepEqual(result.bricks, resolveBricks(defaults, null));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('UTF-8 BOM is accepted', async () => {
  const { parent, dir } = await projectDirWithProject(
    `\uFEFF${JSON.stringify(project({ disable: ['last30days-idea'] }))}`,
  );
  try {
    const result = await loadBricks(skillDir, dir);
    assert.deepEqual(result.errors, []);
    assert.ok(result.project);
    assert.ok(!result.bricks.some((item) => item.id === 'last30days-idea'));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('CLI exits 1 on invalid project file', async () => {
  const { parent, dir } = await projectDirWithProject('{ broken');
  try {
    const run = spawnSync(process.execPath, [bricksPath, dir], { encoding: 'utf8' });
    assert.equal(run.status, 1, run.stderr);
    const output = JSON.parse(run.stdout);
    assert.ok(Array.isArray(output.bricks));
    assert.ok(output.errors.length > 0);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('CLI still runs when the skill is reached through a junction or symlink', async () => {
  const parent = await mkdtemp(path.join(tmpdir(), 'junction é '));
  try {
    const link = path.join(parent, 'skill');
    await symlink(skillDir, link, 'junction');
    const run = spawnSync(process.execPath, [path.join(link, 'scripts', 'bricks.mjs'), parent], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(JSON.parse(run.stdout).bricks.length > 0);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});
