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
  validatePersonal,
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

async function projectDirWithProject(project, personal) {
  const parent = await mkdtemp(path.join(tmpdir(), 'bricks-'));
  const dir = path.join(parent, 'mes projets é');
  const user = path.join(parent, 'home');
  await mkdir(path.join(dir, 'docs'), { recursive: true });
  await mkdir(user, { recursive: true });
  if (project !== undefined) {
    const text = typeof project === 'string' ? project : JSON.stringify(project);
    await writeFile(path.join(dir, 'docs', 'bricks.json'), text, 'utf8');
  }
  if (personal !== undefined) {
    const text = typeof personal === 'string' ? personal : JSON.stringify(personal);
    await writeFile(path.join(user, 'bricks.json'), text, 'utf8');
  }
  return { parent, dir, user };
}

function personal(overrides = {}) {
  return { version: 1, ...overrides };
}

function childEnv(home) {
  return { ...process.env, HOME: home, USERPROFILE: home };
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

test('shipped default ids never use the personal my- prefix', async () => {
  const defaults = await readDefaults();
  assert.deepEqual(
    defaults.bricks.filter((brick) => brick.id.startsWith('my-')).map((brick) => brick.id),
    [],
  );
});

test('personal bricks need the my- prefix and may use a local source', async () => {
  const defaults = await readDefaults();
  const valid = personal({
    add: [brick({ id: 'my-personal-build', skill: 'my-personal-skill', source: { local: true } })],
  });
  assert.deepEqual(validatePersonal(valid, defaults), []);

  const wrongId = personal({ add: [brick({ id: 'personal-build' })] });
  const wrongIdErrors = validatePersonal(wrongId, defaults);
  assert.ok(wrongIdErrors.some((error) => error.includes('my-')), wrongIdErrors.join('\n'));

  const local = valid.add[0];
  assert.equal(local.source.local, true);
});

test('personal layer applies before the project layer and the project wins', async () => {
  const defaults = await readDefaults();
  const personalData = personal({
    add: [brick({ id: 'my-personal-build', skill: 'my-personal-skill', phase: 'build', moment: 'during' })],
    move: { 'measure-operations': { phase: 'idea', moment: 'during' } },
    disable: ['last30days-idea'],
  });
  const projectData = project({
    add: [brick({ id: 'my-project-quality', skill: 'my-project-skill', phase: 'quality', moment: 'gate' })],
    move: {
      'measure-operations': { phase: 'quality', moment: 'gate' },
      'my-personal-build': { phase: 'release', moment: 'start' },
    },
    disable: ['sales-icp-idea'],
  });
  const { parent, dir, user } = await projectDirWithProject(projectData, personalData);
  try {
    const result = await loadBricks(skillDir, dir, { userDir: user });
    assert.deepEqual(result.errors, []);
    assert.ok(!result.bricks.some((item) => item.id === 'last30days-idea'), 'personal disable applies');
    assert.ok(!result.bricks.some((item) => item.id === 'sales-icp-idea'), 'project disable applies');

    const moved = result.bricks.find((item) => item.id === 'measure-operations');
    assert.equal(moved.phase, 'quality');
    assert.equal(moved.moment, 'gate');
    assert.equal(moved.phase, projectData.move['measure-operations'].phase, 'project move wins');

    const own = result.bricks.find((item) => item.id === 'my-personal-build');
    assert.equal(own.phase, 'release');
    assert.equal(own.moment, 'start');
    assert.ok(result.bricks.some((item) => item.id === 'my-project-quality'));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('a project may disable a personal brick', async () => {
  const defaults = await readDefaults();
  const personalData = personal({
    add: [brick({ id: 'my-personal-build', skill: 'my-personal-skill' })],
  });
  const projectData = project({ disable: ['my-personal-build'] });
  const { parent, dir, user } = await projectDirWithProject(projectData, personalData);
  try {
    const result = await loadBricks(skillDir, dir, { userDir: user });
    assert.deepEqual(result.errors, []);
    assert.ok(!result.bricks.some((item) => item.id === 'my-personal-build'));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('unknown my- ids are ignored by a project move or disable, other unknown ids still fail', async () => {
  const defaults = await readDefaults();
  const accepted = validateProject(
    project({
      move: { 'my-missing-brick': { phase: 'build', moment: 'during' } },
      disable: ['my-other-missing-brick'],
    }),
    defaults,
  );
  assert.deepEqual(accepted, []);

  for (const value of [
    project({ move: { 'no-such-brick': { phase: 'build', moment: 'during' } } }),
    project({ disable: ['no-such-brick'] }),
  ]) {
    const errors = validateProject(value, defaults);
    assert.ok(errors.length > 0, 'an unknown id without my- is still an error');
  }
});

test('a project add replaces a personal brick with the same id', async () => {
  const defaults = await readDefaults();
  const replacement = brick({
    id: 'my-personal-build',
    skill: 'project-skill',
    phase: 'quality',
    moment: 'gate',
  });
  const projectData = project({ add: [replacement] });
  assert.deepEqual(
    validateProject(projectData, defaults, { personalIds: new Set(['my-personal-build']) }),
    [],
  );

  const personalData = personal({
    add: [brick({ id: 'my-personal-build', skill: 'personal-skill', phase: 'idea', moment: 'start' })],
  });
  const bricks = resolveBricks(defaults, projectData, personalData);
  const matches = bricks.filter((item) => item.id === 'my-personal-build');
  assert.equal(matches.length, 1, 'the id appears once');
  assert.equal(matches[0].skill, 'project-skill');
  assert.equal(matches[0].phase, 'quality');
});

test('a project move or disable of a personally disabled default stays valid', async () => {
  const defaults = await readDefaults();
  const personalData = personal({ disable: ['last30days-idea'] });
  const projectData = project({
    move: { 'last30days-idea': { phase: 'idea', moment: 'gate' } },
    disable: ['last30days-idea'],
  });
  const personalIds = new Set(['my-personal-build']);
  assert.deepEqual(validateProject(projectData, defaults, { personalIds }), []);

  const { parent, dir, user } = await projectDirWithProject(projectData, personalData);
  try {
    const result = await loadBricks(skillDir, dir, { userDir: user });
    assert.deepEqual(result.errors, []);
    assert.ok(!result.bricks.some((item) => item.id === 'last30days-idea'));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('an invalid personal file is reported and ignored while the project still applies', async () => {
  const defaults = await readDefaults();
  const projectData = project({ disable: ['last30days-idea'] });
  for (const personalText of [
    '{ this is not JSON',
    JSON.stringify(personal({ add: [brick({ id: 'personal-without-prefix' })] })),
  ]) {
    const { parent, dir, user } = await projectDirWithProject(projectData, personalText);
    const personalFile = path.join(user, 'bricks.json');
    try {
      const before = await readFile(personalFile);
      const result = await loadBricks(skillDir, dir, { userDir: user });
      const after = await readFile(personalFile);

      assert.ok(result.errors.some((error) => error.includes(personalFile)), result.errors.join('\n'));
      assert.equal(result.personal, null, 'the whole personal layer is ignored');
      assert.deepEqual(before, after, 'the personal file is never rewritten');
      assert.ok(!result.bricks.some((item) => item.id === 'last30days-idea'), 'the project still applies');
      assert.ok(result.bricks.some((item) => item.id === 'grilling-idea'), 'the defaults still apply');
    } finally {
      await rm(parent, { recursive: true, force: true });
    }
  }
});

test('a missing personal file changes nothing', async () => {
  const { parent, dir, user } = await projectDirWithProject(undefined);
  try {
    const result = await loadBricks(skillDir, dir, { userDir: user });
    assert.deepEqual(result.errors, []);
    assert.equal(result.personal, null);
    assert.deepEqual(result.bricks, resolveBricks(await readDefaults(), null));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('broken JSON falls back to defaults and leaves file bytes unchanged', async () => {
  const defaults = await readDefaults();
  const { parent, dir, user } = await projectDirWithProject('{ this is not JSON');
  try {
    const file = path.join(dir, 'docs', 'bricks.json');
    const before = await readFile(file);
    const result = await loadBricks(skillDir, dir, { userDir: user });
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
  const { parent, dir, user } = await projectDirWithProject(undefined);
  try {
    const result = await loadBricks(skillDir, dir, { userDir: user });
    assert.deepEqual(result.errors, []);
    assert.equal(result.project, null);
    assert.deepEqual(result.bricks, resolveBricks(defaults, null));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('UTF-8 BOM is accepted', async () => {
  const { parent, dir, user } = await projectDirWithProject(
    `\uFEFF${JSON.stringify(project({ disable: ['last30days-idea'] }))}`,
  );
  try {
    const result = await loadBricks(skillDir, dir, { userDir: user });
    assert.deepEqual(result.errors, []);
    assert.ok(result.project);
    assert.ok(!result.bricks.some((item) => item.id === 'last30days-idea'));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('CLI exits 1 on invalid project file', async () => {
  const { parent, dir, user } = await projectDirWithProject('{ broken');
  try {
    const run = spawnSync(process.execPath, [bricksPath, dir], {
      encoding: 'utf8',
      env: childEnv(user),
    });
    assert.equal(run.status, 1, run.stderr);
    const output = JSON.parse(run.stdout);
    assert.ok(Array.isArray(output.bricks));
    assert.ok(output.errors.length > 0);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('CLI reads the personal file from the home directory', async () => {
  const personalData = personal({ disable: ['last30days-idea'] });
  const { parent, dir, user: home } = await projectDirWithProject(undefined);
  const userDir = path.join(home, '.software-factory');
  await mkdir(userDir, { recursive: true });
  await writeFile(path.join(userDir, 'bricks.json'), JSON.stringify(personalData), 'utf8');
  try {
    const run = spawnSync(process.execPath, [bricksPath, dir], {
      encoding: 'utf8',
      env: childEnv(home),
    });
    assert.equal(run.status, 0, run.stderr);
    const output = JSON.parse(run.stdout);
    assert.deepEqual(output.errors, []);
    assert.ok(!output.bricks.some((brick) => brick.id === 'last30days-idea'));
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('CLI still runs when the skill is reached through a junction or symlink', async () => {
  const parent = await mkdtemp(path.join(tmpdir(), 'junction é '));
  const user = path.join(parent, 'home');
  await mkdir(user, { recursive: true });
  try {
    const link = path.join(parent, 'skill');
    await symlink(skillDir, link, 'junction');
    const run = spawnSync(process.execPath, [path.join(link, 'scripts', 'bricks.mjs'), parent], {
      encoding: 'utf8',
      env: childEnv(user),
    });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(JSON.parse(run.stdout).bricks.length > 0);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});
