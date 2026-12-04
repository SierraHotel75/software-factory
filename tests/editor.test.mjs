import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PHASES, MOMENTS } from '../skills/software-factory/scripts/bricks.mjs';
import { startEditor } from '../skills/software-factory/scripts/editor.mjs';
import {
  addBrick,
  displayedBricks,
  moveBrick,
  normalizeDraft,
  projectForSave,
  removeAdded,
  toggleDisabled,
} from '../skills/software-factory/editor/editor.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const skillDir = path.join(here, '..', 'skills', 'software-factory');
const editorPath = path.join(skillDir, 'scripts', 'editor.mjs');
const pageDir = path.join(skillDir, 'editor');
const MAX_BODY = 64 * 1024;

async function tempProject() {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'bricks editor '));
  const dir = path.join(parent, 'mes projets é ');
  const user = path.join(parent, 'home é ');
  await mkdir(path.join(dir, 'docs'), { recursive: true });
  await mkdir(user, { recursive: true });
  return { parent, dir, user };
}

function projectBody(overrides = {}) {
  return JSON.stringify({ version: 1, ...overrides });
}

function scopedBody(scope, body) {
  const bricks = typeof body === 'string' ? JSON.parse(body) : body;
  return JSON.stringify({ scope, bricks });
}

function originOf(editor) {
  const url = new URL(editor.url);
  return `http://${url.hostname}:${url.port}`;
}

async function start(t, options = {}) {
  const { parent, dir, user } = await tempProject();
  if (options.project !== undefined) {
    const text = typeof options.project === 'string' ? options.project : JSON.stringify(options.project);
    await writeFile(path.join(dir, 'docs', 'bricks.json'), text, 'utf8');
  }
  if (options.personal !== undefined) {
    const text = typeof options.personal === 'string' ? options.personal : JSON.stringify(options.personal);
    await writeFile(path.join(user, 'bricks.json'), text, 'utf8');
  }
  const editor = await startEditor({
    skillDir: options.skillDir ?? skillDir,
    projectDir: dir,
    userDir: options.userDir ?? user,
    skillRoots: options.skillRoots ?? [],
    ...(options.port === undefined ? {} : { port: options.port }),
  });
  t.after(async () => {
    await editor.close();
    await rm(parent, { recursive: true, force: true });
  });
  return { editor, parent, dir, user, origin: originOf(editor) };
}

function request(origin, { method = 'GET', path: requestPath = '/', headers = {}, body } = {}) {
  const url = new URL(origin);
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: url.hostname, port: url.port, method, path: requestPath, headers },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            text: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

async function apiState(origin, token, extraHeaders = {}) {
  return request(origin, {
    path: '/api/state',
    headers: { 'X-Bricks-Token': token, ...extraHeaders },
  });
}

async function putBricks(origin, token, body, { scope = 'project', headers = {}, raw = false } = {}) {
  const payload = raw ? body : scopedBody(scope, body);
  return request(origin, {
    method: 'PUT',
    path: '/api/bricks',
    headers: {
      'X-Bricks-Token': token,
      Origin: origin,
      'Content-Type': 'application/json',
      ...headers,
    },
    body: payload,
  });
}

async function listFiles(dir) {
  const files = [];
  async function walk(current, prefix) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(path.join(current, entry.name), relative);
      } else {
        files.push(relative);
      }
    }
  }
  await walk(dir, '');
  return files.sort();
}

function canConnect(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const finish = (connected) => {
      socket.destroy();
      resolve(connected);
    };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.setTimeout(700, () => finish(false));
  });
}

test('binds 127.0.0.1 only', async (t) => {
  const { editor, origin } = await start(t);
  const url = new URL(editor.url);
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(origin, `http://127.0.0.1:${url.port}`);
  assert.match(editor.url, /^http:\/\/127\.0\.0\.1:\d+\/#[0-9a-f]{32,}$/);

  const external = Object.values(os.networkInterfaces())
    .flat()
    .find((entry) => entry && entry.family === 'IPv4' && !entry.internal);
  if (!external) {
    t.skip('no non-loopback IPv4 interface on this machine');
    return;
  }
  assert.equal(await canConnect(external.address, Number(url.port)), false, 'must not listen on a LAN address');
});

test('rejects foreign Host', async (t) => {
  const { editor, origin } = await start(t);
  const port = new URL(editor.url).port;

  const foreign = await apiState(origin, editor.token, { Host: `evil.example:${port}` });
  assert.equal(foreign.status, 403);
  assert.ok(!foreign.text.includes('phases'), 'state must not leak on a foreign Host');

  const localhost = await apiState(origin, editor.token, { Host: `localhost:${port}` });
  assert.equal(localhost.status, 403);

  const normal = await apiState(origin, editor.token);
  assert.equal(normal.status, 200);
});

test('PUT rejects missing or foreign Origin, wrong token and non-JSON content type', async (t) => {
  const { editor, origin, dir } = await start(t);
  const file = path.join(dir, 'docs', 'bricks.json');
  const body = projectBody({ disable: ['last30days-idea'] });
  const port = new URL(editor.url).port;

  const cases = [
    {
      name: 'missing Origin',
      headers: { 'X-Bricks-Token': editor.token, 'Content-Type': 'application/json' },
    },
    {
      name: 'foreign Origin',
      headers: {
        'X-Bricks-Token': editor.token,
        Origin: 'http://evil.example',
        'Content-Type': 'application/json',
      },
    },
    {
      name: 'Origin with another port',
      headers: {
        'X-Bricks-Token': editor.token,
        Origin: `http://127.0.0.1:${Number(port) + 1}`,
        'Content-Type': 'application/json',
      },
    },
    {
      name: 'missing token',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
    },
    {
      name: 'wrong token',
      headers: {
        'X-Bricks-Token': 'f'.repeat(editor.token.length),
        Origin: origin,
        'Content-Type': 'application/json',
      },
    },
    {
      name: 'non-JSON content type',
      headers: {
        'X-Bricks-Token': editor.token,
        Origin: origin,
        'Content-Type': 'text/plain',
      },
    },
  ];

  for (const item of cases) {
    const res = await request(origin, {
      method: 'PUT',
      path: '/api/bricks',
      headers: item.headers,
      body,
    });
    assert.equal(res.status, 403, `${item.name} must be forbidden`);
    await assert.rejects(readFile(file), { code: 'ENOENT' }, `${item.name} must not write`);
  }

  const accepted = await putBricks(origin, editor.token, body);
  assert.equal(accepted.status, 200, accepted.text);
});

test('GET /api/state returns phases, defaults, bricks and project', async (t) => {
  const { editor, origin } = await start(t, {
    project: { version: 1, disable: ['last30days-idea'] },
  });

  const res = await apiState(origin, editor.token);
  assert.equal(res.status, 200, res.text);
  const state = JSON.parse(res.text);

  assert.deepEqual(state.phases, PHASES);
  assert.deepEqual(state.moments, MOMENTS);
  assert.equal(state.defaults.version, 1);
  assert.ok(Array.isArray(state.defaults.bricks));
  assert.deepEqual(state.project, { version: 1, disable: ['last30days-idea'] });
  assert.deepEqual(state.errors, []);
  assert.ok(Array.isArray(state.installed));
  assert.ok(Array.isArray(state.bricks));
  assert.ok(!state.bricks.some((brick) => brick.id === 'last30days-idea'), 'disabled brick is resolved out');
  assert.ok(state.bricks.some((brick) => brick.id === 'grilling-idea'));

  const missingToken = await request(origin, { path: '/api/state' });
  assert.equal(missingToken.status, 403);
});

test('GET /api/state exposes the personal layer and its resolved base', async (t) => {
  const personalBrick = newBrick({ id: 'my-personal-build', skill: 'my-personal-skill' });
  const personal = { version: 1, add: [personalBrick] };
  const { editor, origin } = await start(t, { personal });

  const res = await apiState(origin, editor.token);
  assert.equal(res.status, 200, res.text);
  const state = JSON.parse(res.text);

  assert.deepEqual(state.personal, personal);
  assert.ok(state.personalBricks.some((brick) => brick.id === 'my-personal-build'));
  assert.ok(state.bricks.some((brick) => brick.id === 'my-personal-build'));
  assert.equal(state.defaults.bricks.some((brick) => brick.id === 'my-personal-build'), false);
});

test('PUT with scope user writes only the personal file', async (t) => {
  const { editor, origin, dir, user } = await start(t, {
    project: { version: 1, disable: ['last30days-idea'] },
  });
  const projectFile = path.join(dir, 'docs', 'bricks.json');
  const before = await readFile(projectFile);
  const personal = { version: 1, add: [newBrick({ id: 'my-personal-build', skill: 'my-personal-skill' })] };

  const res = await putBricks(origin, editor.token, personal, { scope: 'user' });
  assert.equal(res.status, 200, res.text);
  assert.deepEqual(JSON.parse(await readFile(path.join(user, 'bricks.json'), 'utf8')), personal);
  assert.deepEqual(await readFile(projectFile), before, 'the project file is untouched');
  const payload = JSON.parse(res.text);
  assert.ok(payload.bricks.some((brick) => brick.id === 'my-personal-build'));
});

test('PUT with scope project writes only the project file', async (t) => {
  const personal = { version: 1, add: [newBrick({ id: 'my-personal-build', skill: 'my-personal-skill' })] };
  const { editor, origin, dir, user } = await start(t, { personal });
  const personalFile = path.join(user, 'bricks.json');
  const before = await readFile(personalFile);
  const project = { version: 1, disable: ['last30days-idea'] };

  const res = await putBricks(origin, editor.token, project, { scope: 'project' });
  assert.equal(res.status, 200, res.text);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, 'docs', 'bricks.json'), 'utf8')), project);
  assert.deepEqual(await readFile(personalFile), before, 'the personal file is untouched');
});

test('PUT rejects an invalid or missing scope without writing either file', async (t) => {
  const { editor, origin, dir, user } = await start(t);
  const bodies = [
    JSON.stringify({ scope: 'workspace', bricks: { version: 1 } }),
    JSON.stringify({ bricks: { version: 1 } }),
    JSON.stringify({ scope: 'user', bricks: { version: 1 }, path: '../../outside.json' }),
  ];

  for (const body of bodies) {
    const res = await putBricks(origin, editor.token, body, { raw: true });
    assert.equal(res.status, 400, `${body} must be rejected`);
  }
  await assert.rejects(readFile(path.join(dir, 'docs', 'bricks.json')), { code: 'ENOENT' });
  await assert.rejects(readFile(path.join(user, 'bricks.json')), { code: 'ENOENT' });
});

test('PUT refuses a symlinked personal file', async (t) => {
  const { editor, origin, parent, user } = await start(t);
  const file = path.join(user, 'bricks.json');
  const target = path.join(parent, 'outside-personal.json');
  const outside = JSON.stringify({ version: 1 });
  await writeFile(target, outside, 'utf8');

  try {
    await symlink(target, file, 'file');
  } catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP', 'ENOSYS'].includes(error.code)) {
      t.skip(`file symlinks are not permitted here (${error.code})`);
      return;
    }
    throw error;
  }

  const personal = { version: 1, add: [newBrick({ id: 'my-personal-build', skill: 'my-personal-skill' })] };
  const res = await putBricks(origin, editor.token, personal, { scope: 'user' });
  assert.ok([403, 409].includes(res.status), `symlink rejected, got ${res.status}`);
  assert.equal(await readFile(target, 'utf8'), outside, 'symlink target is untouched');
  assert.ok((await lstat(file)).isSymbolicLink(), 'link is left in place');
});

test('PUT refuses a symlinked personal directory', async (t) => {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'bricks editor home link '));
  const real = path.join(parent, 'real-home');
  const link = path.join(parent, 'linked-home');
  const project = path.join(parent, 'project');
  await mkdir(real, { recursive: true });
  await mkdir(path.join(project, 'docs'), { recursive: true });

  try {
    await symlink(real, link, 'junction');
  } catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP', 'ENOSYS'].includes(error.code)) {
      t.skip(`directory symlinks are not permitted here (${error.code})`);
      await rm(parent, { recursive: true, force: true });
      return;
    }
    throw error;
  }

  const editor = await startEditor({
    skillDir,
    projectDir: project,
    userDir: link,
    skillRoots: [],
  });
  t.after(async () => {
    await editor.close();
    await rm(parent, { recursive: true, force: true });
  });

  const res = await putBricks(
    originOf(editor),
    editor.token,
    { version: 1, add: [newBrick({ id: 'my-personal-build', skill: 'my-personal-skill' })] },
    { scope: 'user' },
  );
  assert.ok([403, 409].includes(res.status), `symlinked directory rejected, got ${res.status}`);
  await assert.rejects(readFile(path.join(real, 'bricks.json')), { code: 'ENOENT' });
});

test('PUT refuses to overwrite an invalid personal file', async (t) => {
  const { editor, origin, user } = await start(t);
  const file = path.join(user, 'bricks.json');

  for (const invalid of ['{ this is not JSON', JSON.stringify({ version: 2 })]) {
    await writeFile(file, invalid, 'utf8');
    const before = await readFile(file);

    const personal = { version: 1, add: [newBrick({ id: 'my-personal-build', skill: 'my-personal-skill' })] };
    const res = await putBricks(origin, editor.token, personal, { scope: 'user' });
    assert.equal(res.status, 409, res.text);
    assert.ok(JSON.parse(res.text).errors.length > 0);

    assert.deepEqual(await readFile(file), before, 'invalid bytes are left untouched');
  }
});

test('PUT project accepts a personal brick move, disable and replacement', async (t) => {
  const personal = {
    version: 1,
    add: [
      newBrick({ id: 'my-personal-build', skill: 'my-personal-skill' }),
      newBrick({ id: 'my-personal-quality', skill: 'my-other-skill', phase: 'quality', moment: 'gate' }),
    ],
  };
  const { editor, origin, dir } = await start(t, { personal });
  const project = {
    version: 1,
    add: [newBrick({ id: 'my-personal-build', skill: 'project-skill', phase: 'quality', moment: 'gate' })],
    move: { 'my-personal-quality': { phase: 'release', moment: 'start' } },
    disable: [],
  };

  const res = await putBricks(origin, editor.token, project, { scope: 'project' });
  assert.equal(res.status, 200, res.text);
  const written = JSON.parse(await readFile(path.join(dir, 'docs', 'bricks.json'), 'utf8'));
  assert.deepEqual(written, project);
  const payload = JSON.parse(res.text);
  const replaced = payload.bricks.filter((brick) => brick.id === 'my-personal-build');
  assert.equal(replaced.length, 1);
  assert.equal(replaced[0].skill, 'project-skill');
  const moved = payload.bricks.find((brick) => brick.id === 'my-personal-quality');
  assert.equal(moved.phase, 'release');
});

test('PUT writes only docs/bricks.json', async (t) => {
  const { editor, origin, dir } = await start(t);
  await writeFile(path.join(dir, 'docs', 'notes.txt'), 'keep me', 'utf8');
  await writeFile(path.join(dir, 'keep.txt'), 'root file', 'utf8');
  const before = await listFiles(dir);

  const body = projectBody({ disable: ['firecrawl-search-idea'] });
  const res = await putBricks(origin, editor.token, body);
  assert.equal(res.status, 200, res.text);
  const payload = JSON.parse(res.text);
  assert.ok(Array.isArray(payload.bricks));
  assert.ok(!payload.bricks.some((brick) => brick.id === 'firecrawl-search-idea'));

  const after = await listFiles(dir);
  assert.deepEqual(
    after.filter((entry) => entry !== 'docs/bricks.json'),
    before,
    'no other file is created or removed',
  );
  assert.ok(after.includes('docs/bricks.json'));
  assert.ok(!after.some((entry) => entry.endsWith('.tmp')), 'no temporary file is left behind');
  assert.equal(await readFile(path.join(dir, 'docs', 'notes.txt'), 'utf8'), 'keep me');
  assert.equal(await readFile(path.join(dir, 'keep.txt'), 'utf8'), 'root file');

  const written = JSON.parse(await readFile(path.join(dir, 'docs', 'bricks.json'), 'utf8'));
  assert.deepEqual(written, { version: 1, disable: ['firecrawl-search-idea'] });
});

test('PUT refuses to overwrite an invalid file', async (t) => {
  const { editor, origin, dir } = await start(t);
  const file = path.join(dir, 'docs', 'bricks.json');
  const valid = projectBody({ disable: ['last30days-idea'] });

  for (const invalid of ['{ this is not JSON', JSON.stringify({ version: 2 })]) {
    await writeFile(file, invalid, 'utf8');
    const before = await readFile(file);

    const res = await putBricks(origin, editor.token, valid);
    assert.equal(res.status, 409, res.text);
    assert.ok(JSON.parse(res.text).errors.length > 0);

    const after = await readFile(file);
    assert.deepEqual(after, before, 'invalid bytes are left untouched');
  }
});

test('PUT refuses a locked-brick change', async (t) => {
  const { editor, origin, dir } = await start(t);
  const body = projectBody({
    move: { 'floorplan-architecture': { phase: 'idea', moment: 'during' } },
    disable: ['floorplan-build'],
  });

  const res = await putBricks(origin, editor.token, body);
  assert.equal(res.status, 400, res.text);
  const errors = JSON.parse(res.text).errors;
  assert.ok(Array.isArray(errors) && errors.length > 0);
  assert.ok(errors.some((error) => error.includes('floorplan-architecture')));
  assert.ok(errors.some((error) => error.includes('floorplan-build')));
  await assert.rejects(readFile(path.join(dir, 'docs', 'bricks.json')), { code: 'ENOENT' });
});

test('PUT rejects invalid JSON with 400', async (t) => {
  const { editor, origin, dir } = await start(t);
  const res = await putBricks(origin, editor.token, '{ broken', { raw: true });
  assert.equal(res.status, 400, res.text);
  assert.ok(JSON.parse(res.text).errors.length > 0);
  await assert.rejects(readFile(path.join(dir, 'docs', 'bricks.json')), { code: 'ENOENT' });
});

test('PUT refuses a symlinked docs/bricks.json', async (t) => {
  const { editor, origin, parent, dir } = await start(t);
  const file = path.join(dir, 'docs', 'bricks.json');
  const target = path.join(parent, 'outside-bricks.json');
  const outside = projectBody({ disable: ['last30days-idea'] });
  await writeFile(target, outside, 'utf8');

  try {
    await symlink(target, file, 'file');
  } catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP', 'ENOSYS'].includes(error.code)) {
      t.skip(`file symlinks are not permitted here (${error.code})`);
      return;
    }
    throw error;
  }

  const res = await putBricks(origin, editor.token, projectBody({ disable: ['sales-icp-idea'] }));
  assert.ok([403, 409].includes(res.status), `symlink rejected, got ${res.status}`);
  assert.equal(await readFile(target, 'utf8'), outside, 'symlink target is untouched');
  assert.ok((await lstat(file)).isSymbolicLink(), 'link is left in place');
});

test('installed skills are listed from frontmatter', async (t) => {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'bricks editor roots '));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const first = path.join(parent, 'racine un é ');
  const second = path.join(parent, 'root two');
  const skillA = path.join(first, 'alpha-skill');
  const skillB = path.join(first, 'beta-skill');
  const skillC = path.join(second, 'gamma-skill');
  const ignored = path.join(first, 'not-a-skill');
  await mkdir(skillA, { recursive: true });
  await mkdir(skillB, { recursive: true });
  await mkdir(skillC, { recursive: true });
  await mkdir(ignored, { recursive: true });

  await writeFile(
    path.join(skillA, 'SKILL.md'),
    '---\nname: alpha-skill\ndescription: "First skill"\n---\n\n# Alpha\n',
    'utf8',
  );
  await writeFile(
    path.join(skillB, 'SKILL.md'),
    '---\nname: beta-skill\ndescription: >\n  Folded\n  description\n---\n\n# Beta\n',
    'utf8',
  );
  await writeFile(
    path.join(skillC, 'SKILL.md'),
    "---\nname: gamma-skill\ndescription: 'Colon: inside quotes'\n---\n",
    'utf8',
  );
  await writeFile(path.join(ignored, 'README.md'), 'not a skill', 'utf8');

  const missingRoot = path.join(parent, 'does not exist');
  const { editor, origin } = await start(t, { skillRoots: [first, second, missingRoot] });

  const res = await apiState(origin, editor.token);
  assert.equal(res.status, 200, res.text);
  const { installed } = JSON.parse(res.text);
  assert.deepEqual(installed, [
    { name: 'alpha-skill', description: 'First skill' },
    { name: 'beta-skill', description: 'Folded description' },
    { name: 'gamma-skill', description: 'Colon: inside quotes' },
  ]);
});

test('static route cannot traverse', async (t) => {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'bricks editor static '));
  t.after(() => rm(parent, { recursive: true, force: true }));
  const fakeSkill = path.join(parent, 'skill é ');
  await mkdir(path.join(fakeSkill, 'editor'), { recursive: true });
  await writeFile(path.join(fakeSkill, 'bricks.json'), await readFile(path.join(skillDir, 'bricks.json')), 'utf8');
  await writeFile(path.join(fakeSkill, 'editor', 'index.html'), '<!doctype html><p>marker</p>', 'utf8');
  await writeFile(path.join(fakeSkill, 'editor', 'editor.js'), 'console.log("marker");', 'utf8');
  await writeFile(path.join(fakeSkill, 'editor', 'editor.css'), 'body { color: black; }', 'utf8');
  await writeFile(path.join(fakeSkill, 'editor', 'secret.txt'), 'do not serve', 'utf8');

  const { editor, origin } = await start(t, { skillDir: fakeSkill });
  const port = new URL(editor.url).port;

  const index = await request(origin, { path: '/' });
  assert.equal(index.status, 200, index.text);
  assert.match(index.headers['content-security-policy'], /default-src 'self'/);
  assert.ok(index.text.includes('marker'));

  const script = await request(origin, { path: '/editor.js' });
  assert.equal(script.status, 200);
  assert.match(script.headers['content-type'], /javascript/);

  for (const traversal of [
    '/../bricks.json',
    '/..%2fbricks.json',
    '/%2e%2e/bricks.json',
    '/editor/../../bricks.json',
    '/editor/%2e%2e/%2e%2e/bricks.json',
    '/docs/bricks.json',
    '/secret.txt',
    '/editor/secret.txt',
  ]) {
    const res = await request(origin, { path: traversal, headers: { Host: `127.0.0.1:${port}` } });
    assert.equal(res.status, 404, `${traversal} must not be served`);
    assert.ok(!res.text.includes('floorplan-architecture'), `${traversal} must not leak defaults`);
    assert.ok(!res.text.includes('do not serve'));
  }
});

test('PUT rejects a body above 64 KiB with 413', async (t) => {
  const { editor, origin, dir } = await start(t);
  const body = `{"version":1,"pad":"${'a'.repeat(MAX_BODY)}"}`;
  assert.ok(Buffer.byteLength(body) > MAX_BODY);

  const res = await putBricks(origin, editor.token, body);
  assert.equal(res.status, 413, res.text);
  await assert.rejects(readFile(path.join(dir, 'docs', 'bricks.json')), { code: 'ENOENT' });
});

test('CLI prints the editor URL', async (t) => {
  const { parent, dir, user } = await tempProject();
  const child = spawn(process.execPath, [editorPath, dir], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, HOME: user, USERPROFILE: user },
  });
  t.after(async () => {
    if (child.exitCode === null && !child.killed) child.kill();
    await rm(parent, { recursive: true, force: true });
  });

  let stdout = '';
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });

  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out: ${stdout} ${stderr}`)), 20000);
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      const match = stdout.match(/http:\/\/127\.0\.0\.1:\d+\/#[0-9a-f]{32,}/);
      if (match) {
        clearTimeout(timer);
        resolve(match[0]);
      }
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`exited with ${code}: ${stderr}`));
    });
  });

  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/#[0-9a-f]{32,}$/);
  child.kill();
  await Promise.race([once(child, 'exit'), new Promise((resolve) => setTimeout(resolve, 5000))]);
});

test('plugin skills are found below the plugin cache, namespaced', async (t) => {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'bricks editor home é '));
  const saved = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  process.env.HOME = parent;
  process.env.USERPROFILE = parent;
  let editor;
  t.after(async () => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await editor?.close();
    await rm(parent, { recursive: true, force: true });
  });

  const plugins = path.join(parent, '.claude', 'plugins');
  const installed = path.join(plugins, 'cache', 'market', 'demo', '1.0.0');
  const catalogue = path.join(plugins, 'marketplaces', 'market', 'other');
  for (const [root, name] of [[installed, 'deep-skill'], [catalogue, 'not-installed']]) {
    await mkdir(path.join(root, 'skills', name), { recursive: true });
    await writeFile(path.join(root, 'skills', name, 'SKILL.md'), `---\nname: ${name}\n---\n`, 'utf8');
  }
  await mkdir(path.join(installed, '.claude-plugin'), { recursive: true });
  await writeFile(path.join(installed, '.claude-plugin', 'plugin.json'), '{"name":"demo"}', 'utf8');

  editor = await startEditor({
    skillDir,
    projectDir: parent,
    userDir: path.join(parent, '.software-factory'),
  });
  const response = await fetch(`${originOf(editor)}/api/state`, { headers: { 'X-Bricks-Token': editor.token } });
  const state = await response.json();
  assert.deepEqual(state.installed.map((skill) => skill.name), ['demo:deep-skill']);
});

async function readPage(name) {
  return readFile(path.join(pageDir, name), 'utf8');
}

function pageDefaults() {
  return {
    version: 1,
    bricks: [
      {
        id: 'base-skill',
        skill: 'base-skill',
        phase: 'idea',
        moment: 'start',
        mandatory: false,
        when: 'The base case.',
        source: { builtin: 'Test host' },
      },
      {
        id: 'locked-skill',
        skill: 'locked-skill',
        phase: 'build',
        moment: 'gate',
        mandatory: true,
        when: 'Always before the gate.',
        source: { builtin: 'Test host' },
        locked: true,
      },
    ],
  };
}

function newBrick(overrides = {}) {
  return {
    skill: 'new-skill',
    phase: 'build',
    moment: 'during',
    mandatory: false,
    when: 'The project needs it.',
    source: { url: 'https://github.com/example/skills', install: 'npx skills add example/skills' },
    ...overrides,
  };
}

test('the editor page is served with a self-only CSP and self-hosted assets', async (t) => {
  const { origin } = await start(t);

  const page = await request(origin, { path: '/' });
  assert.equal(page.status, 200, page.text);
  assert.match(page.headers['content-security-policy'], /default-src 'self'/);
  assert.match(page.text, /<link rel="stylesheet" href="editor\.css">/);
  assert.match(page.text, /<script type="module" src="editor\.js"><\/script>/);
  assert.ok(!/\sstyle="/.test(page.text), 'no inline style attribute');
  assert.ok(!/<script(?![^>]*\bsrc=)/i.test(page.text), 'no inline script');
  assert.match(page.text, /aria-live/, 'status is announced');
  assert.match(page.text, /<label[^>]*for="skill-search"/, 'search field is labelled');

  const script = await request(origin, { path: '/editor.js' });
  assert.equal(script.status, 200);
  assert.match(script.headers['content-type'], /javascript/);

  const style = await request(origin, { path: '/editor.css' });
  assert.equal(style.status, 200);
  assert.match(style.headers['content-type'], /text\/css/);
});

test('editor.js sets dynamic text instead of building HTML', async () => {
  const script = await readPage('editor.js');
  for (const banned of ['innerHTML', 'insertAdjacentHTML', 'outerHTML', 'document.write', 'eval(', 'new Function']) {
    assert.ok(!script.includes(banned), `editor.js must not use ${banned}`);
  }
  assert.ok(script.includes('textContent'), 'dynamic text goes through textContent');
  assert.ok(script.includes('location.hash'), 'the token is read from the hash');
  assert.ok(script.includes('X-Bricks-Token'), 'the token header is sent');
  assert.ok(script.includes('/api/state') && script.includes('/api/bricks'), 'both API routes are used');
  assert.ok(script.includes('draggable') || script.includes('dragstart'), 'cards can be dragged');
  assert.ok(script.includes('Move to'), 'a keyboard move menu exists');
  assert.ok(script.includes('Disable') && script.includes('Remove'), 'disable and remove are offered');
  assert.ok(script.includes('https://'), 'the unsourced-skill rule asks for an https URL');
  assert.ok(script.includes('switchScope'), 'the scope switch is wired');
  assert.ok(script.includes("'user'") || script.includes('"user"'), 'the user scope is sent to the server');
  assert.ok(script.includes('my-'), 'user-scope ids get the my- prefix');
  assert.ok(script.includes('confirm('), 'switching scope with unsaved changes asks first');
});

test('the page exposes the board, installed skills and the add form', async () => {
  const page = await readPage('index.html');
  for (const marker of [
    'id="board"',
    'id="save"',
    'id="status"',
    'id="errors"',
    'id="skill-search"',
    'id="installed"',
    'id="add-form"',
    'id="scope-project"',
    'id="scope-user"',
    'This project',
    'All my projects',
    'Local skill inside this project',
    'Search installed skills',
    'Save',
  ]) {
    assert.ok(page.includes(marker), `index.html must contain ${marker}`);
  }
  assert.ok(!/href="https?:\/\//.test(page), 'no external asset');
  assert.ok(!/\son[a-z]+="/i.test(page), 'no inline event handler');
});

test('SKILL.md and both READMEs cite the editor script', async () => {
  for (const file of ['SKILL.md', 'README.md', 'README.fr.md']) {
    const target = file === 'SKILL.md' ? path.join(skillDir, file) : path.join(here, '..', file);
    const text = await readFile(target, 'utf8');
    assert.match(text, /scripts\/editor\.mjs/, `${file} must cite scripts/editor.mjs`);
  }
});

test('a draft preserves the project entries it did not change', () => {
  const existing = {
    version: 1,
    add: [newBrick({ id: 'kept-build', skill: 'kept-skill' })],
    move: { 'base-skill': { phase: 'build', moment: 'during' } },
    disable: ['base-skill'],
  };
  const draft = normalizeDraft(existing);
  assert.deepEqual(projectForSave(draft), existing);
});

test('a project draft preserves moves and disables for hidden or absent bricks', () => {
  const existing = {
    version: 1,
    add: [newBrick({ id: 'kept-build', skill: 'kept-skill' })],
    move: {
      'base-skill': { phase: 'build', moment: 'during' },
      'my-absent-brick': { phase: 'release', moment: 'start' },
    },
    disable: ['my-absent-disabled-brick'],
  };
  const draft = normalizeDraft(existing);

  assert.equal(moveBrick(draft, 'base-skill', 'quality', 'gate', pageDefaults()), true);
  const saved = projectForSave(draft);
  assert.deepEqual(saved.move['my-absent-brick'], { phase: 'release', moment: 'start' });
  assert.deepEqual(saved.disable, ['my-absent-disabled-brick']);
  assert.deepEqual(saved.add, existing.add);
  assert.deepEqual(saved.move['base-skill'], { phase: 'quality', moment: 'gate' });
});

test('the user scope adds bricks with the my- prefix', () => {
  const defaults = pageDefaults();
  const draft = normalizeDraft(null);
  const result = addBrick(draft, newBrick(), defaults, { idPrefix: 'my-' });

  assert.deepEqual(result.errors, []);
  assert.match(result.id, /^my-[a-z0-9][a-z0-9-]*$/);
  assert.equal(draft.add[0].id, result.id);
});

test('a project add replaces the personal brick it shadows on the board', () => {
  const base = {
    version: 1,
    bricks: [
      ...pageDefaults().bricks,
      {
        id: 'my-personal-skill',
        skill: 'my-personal-skill',
        phase: 'idea',
        moment: 'during',
        mandatory: false,
        when: 'Personal.',
        source: { local: true },
      },
    ],
  };
  const draft = normalizeDraft({
    version: 1,
    add: [newBrick({ id: 'my-personal-skill', skill: 'project-skill', phase: 'quality', moment: 'gate' })],
  });

  const view = displayedBricks(base, draft);
  const matches = view.filter((entry) => entry.brick.id === 'my-personal-skill');
  assert.equal(matches.length, 1, 'the personal brick is not duplicated');
  assert.equal(matches[0].brick.skill, 'project-skill');
  assert.equal(matches[0].added, true);
});

test('moving a default brick records a move and returning home removes it', () => {
  const defaults = pageDefaults();
  const draft = normalizeDraft(null);

  assert.equal(moveBrick(draft, 'base-skill', 'build', 'during', defaults), true);
  assert.deepEqual(projectForSave(draft), {
    version: 1,
    move: { 'base-skill': { phase: 'build', moment: 'during' } },
  });

  assert.equal(moveBrick(draft, 'base-skill', 'idea', 'start', defaults), true);
  assert.deepEqual(projectForSave(draft), { version: 1 });
});

test('a locked brick cannot be moved or disabled', () => {
  const defaults = pageDefaults();
  const draft = normalizeDraft(null);

  assert.equal(moveBrick(draft, 'locked-skill', 'idea', 'start', defaults), false);
  assert.equal(toggleDisabled(draft, 'locked-skill', defaults), false);
  assert.deepEqual(projectForSave(draft), { version: 1 });
});

test('disabling and enabling a default brick round-trips', () => {
  const defaults = pageDefaults();
  const draft = normalizeDraft(null);

  assert.equal(toggleDisabled(draft, 'base-skill', defaults), true);
  assert.deepEqual(projectForSave(draft), { version: 1, disable: ['base-skill'] });

  assert.equal(toggleDisabled(draft, 'base-skill', defaults), true);
  assert.deepEqual(projectForSave(draft), { version: 1 });
});

test('an added brick can be moved and removed', () => {
  const defaults = pageDefaults();
  const draft = normalizeDraft(null);
  const added = addBrick(draft, newBrick(), defaults);
  assert.deepEqual(added.errors, []);

  assert.equal(moveBrick(draft, added.id, 'quality', 'gate', defaults), true);
  assert.deepEqual(draft.add[0], { ...newBrick(), id: added.id, phase: 'quality', moment: 'gate' });

  assert.equal(removeAdded(draft, added.id), true);
  assert.deepEqual(projectForSave(draft), { version: 1 });
});

test('a skill with no known source needs an https URL and an install command', () => {
  const defaults = pageDefaults();
  const draft = normalizeDraft(null);

  for (const source of [
    {},
    { url: 'http://insecure.example', install: 'npx skills add x' },
    { url: 'https://github.com/example/skills', install: '   ' },
    { url: 'not a url', install: 'npx skills add x' },
  ]) {
    const result = addBrick(draft, newBrick({ source }), defaults);
    assert.ok(result.errors.length > 0, `${JSON.stringify(source)} must be refused`);
    assert.equal(draft.add.length, 0);
  }

  const accepted = addBrick(draft, newBrick(), defaults);
  assert.deepEqual(accepted.errors, []);
  assert.equal(draft.add.length, 1);
});

test('a local skill is saved as source {local: true}', () => {
  const defaults = pageDefaults();
  const draft = normalizeDraft(null);
  const result = addBrick(draft, newBrick({ source: { local: true } }), defaults);

  assert.deepEqual(result.errors, []);
  assert.deepEqual(draft.add[0].source, { local: true });
});

test('plugin skills are added as "plugin:skill" with a valid unique id', () => {
  const defaults = pageDefaults();
  const draft = normalizeDraft(null);

  const first = addBrick(draft, newBrick({ skill: 'demo:deep-skill' }), defaults);
  const second = addBrick(draft, newBrick({ skill: 'demo:deep-skill' }), defaults);

  assert.deepEqual(first.errors, []);
  assert.match(first.id, /^[a-z0-9][a-z0-9-]*$/);
  assert.equal(draft.add[0].skill, 'demo:deep-skill');
  assert.notEqual(first.id, second.id);
  assert.equal(new Set(draft.add.map((brick) => brick.id)).size, 2);
});

test('displayed bricks include moves, disabled and added bricks', () => {
  const defaults = pageDefaults();
  const draft = normalizeDraft({
    version: 1,
    move: { 'base-skill': { phase: 'quality', moment: 'gate' } },
    disable: ['base-skill'],
  });
  const added = addBrick(draft, newBrick({ phase: 'idea', moment: 'during' }), defaults);
  assert.deepEqual(added.errors, []);

  const view = displayedBricks(defaults, draft);
  const base = view.find((entry) => entry.brick.id === 'base-skill');
  assert.equal(base.brick.phase, 'quality');
  assert.equal(base.brick.moment, 'gate');
  assert.equal(base.disabled, true);

  const locked = view.find((entry) => entry.brick.id === 'locked-skill');
  assert.equal(locked.locked, true);
  assert.equal(locked.brick.phase, 'build');

  const extra = view.find((entry) => entry.brick.id === added.id);
  assert.equal(extra.added, true);
  assert.equal(extra.brick.phase, 'idea');
});
