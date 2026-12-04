import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { realpathSync } from 'node:fs';
import {
  lstat,
  mkdir,
  open,
  readFile,
  readdir,
  realpath,
  rename,
  unlink,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PHASES,
  MOMENTS,
  loadBricks,
  resolveBricks,
  validateDefaults,
  validatePersonal,
  validateProject,
} from './bricks.mjs';

const HOST = '127.0.0.1';
const MAX_BODY = 64 * 1024;
const TOKEN_BYTES = 32;
const CSP = "default-src 'self'";
const CONTENT_SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': CSP,
};

const STATIC_FILES = new Map([
  ['/', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/index.html', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/editor.js', { file: 'editor.js', type: 'text/javascript; charset=utf-8' }],
  ['/editor.css', { file: 'editor.css', type: 'text/css; charset=utf-8' }],
]);

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = Buffer.from(`${JSON.stringify(payload)}\n`, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    ...CONTENT_SECURITY_HEADERS,
    ...extraHeaders,
  });
  res.end(body);
}

function sendError(res, status, message, extraHeaders = {}) {
  sendJson(res, status, { errors: [message] }, extraHeaders);
}

function tokenMatches(header, token) {
  if (typeof header !== 'string') return false;
  const given = Buffer.from(header, 'utf8');
  const expected = Buffer.from(token, 'utf8');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function isInside(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function parseText(text) {
  try {
    return { data: JSON.parse(text.replace(/^\uFEFF/, '')) };
  } catch (error) {
    return { error: `invalid JSON (${error.message})` };
  }
}

async function readDefaults(skillDir) {
  const file = path.join(skillDir, 'bricks.json');
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    return { data: null, errors: [`${file}: ${error.message}`] };
  }
  const parsed = parseText(text);
  if (parsed.error) return { data: null, errors: [`${file}: ${parsed.error}`] };
  return { data: parsed.data, errors: validateDefaults(parsed.data) };
}

function unquote(value) {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1);
    }
  }
  return value;
}

function parseFrontmatter(text) {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) return null;
  const end = normalized.indexOf('\n---', 4);
  if (end === -1) return null;

  const block = normalized.slice(4, end);
  const lines = block.split('\n');
  const fields = {};

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim() === '' || line.trimStart().startsWith('#') || /^\s/.test(line)) continue;
    const match = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!match) continue;

    const key = match[1];
    let value = match[2].trim();

    if (value === '' || /^[|>][+-]?$/.test(value)) {
      const collected = [];
      let cursor = index + 1;
      while (cursor < lines.length && (lines[cursor].trim() === '' || /^\s/.test(lines[cursor]))) {
        collected.push(lines[cursor].replace(/^\s+/, ''));
        cursor += 1;
      }
      while (collected.length > 0 && collected[collected.length - 1] === '') collected.pop();
      value = value.startsWith('|')
        ? collected.join('\n')
        : collected.join(' ').replace(/\s+/g, ' ').trim();
      index = cursor - 1;
    } else {
      value = unquote(value);
    }

    fields[key] = value;
  }

  return fields;
}

async function listInstalled(roots) {
  const found = new Map();

  for (const root of roots) {
    let entries;
    try {
      entries = await readdir(root, { withFileTypes: true });
    } catch {
      continue;
    }

    const plugin = await pluginName(root);
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      const directory = path.join(root, entry.name);
      let text;
      try {
        text = await readFile(path.join(directory, 'SKILL.md'), 'utf8');
      } catch {
        continue;
      }

      const fields = parseFrontmatter(text);
      const bare = (fields?.name ?? '').trim() || entry.name;
      const name = plugin ? `${plugin}:${bare}` : bare;
      const description = (fields?.description ?? '').trim();

      const existing = found.get(name);
      if (!existing || (existing.description === '' && description !== '')) {
        found.set(name, { name, description });
      }
    }
  }

  return [...found.values()].sort((left, right) => left.name.localeCompare(right.name));
}

async function defaultSkillRoots(projectDir) {
  const home = os.homedir();
  const roots = [
    path.join(home, '.claude', 'skills'),
    path.join(home, '.codex', 'skills'),
    path.join(home, '.agents', 'skills'),
    path.join(projectDir, '.claude', 'skills'),
  ];

  roots.push(...(await findPluginSkillDirs(path.join(home, '.claude', 'plugins'), 5)));
  return roots;
}

// Installed plugins sit several levels down (cache/<market>/<plugin>/<version>/skills).
// marketplaces/ is a catalogue of what could be installed, so it is skipped.
async function findPluginSkillDirs(directory, depth) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }

  const found = [];
  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'marketplaces') continue;
    const child = path.join(directory, entry.name);
    if (entry.name === 'skills') found.push(child);
    else if (depth > 1) found.push(...(await findPluginSkillDirs(child, depth - 1)));
  }
  return found;
}

async function pluginName(skillsRoot) {
  try {
    const file = path.join(skillsRoot, '..', '.claude-plugin', 'plugin.json');
    const { name } = JSON.parse(await readFile(file, 'utf8'));
    return typeof name === 'string' ? name : '';
  } catch {
    return '';
  }
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) tooLarge = true;
      else chunks.push(chunk);
    });
    req.on('end', () => resolve(tooLarge ? null : Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function inspectTarget(directory, file, { insideParent = null } = {}) {
  let directoryInfo = null;
  try {
    directoryInfo = await lstat(directory);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      return { directory, file, error: `refusing to write: ${error.message}` };
    }
  }

  if (directoryInfo) {
    if (directoryInfo.isSymbolicLink()) {
      return { directory, file, error: 'refusing to write through a symbolic link' };
    }
    if (!directoryInfo.isDirectory()) {
      return { directory, file, error: `refusing to write: ${directory} is not a directory` };
    }
  }

  if (insideParent) {
    try {
      const realParent = await realpath(insideParent);
      const realDirectory = await realpath(directory);
      if (!isInside(realParent, realDirectory)) {
        return { directory, file, error: 'refusing to write: the directory escapes its parent' };
      }
    } catch (error) {
      if (error.code !== 'ENOENT') {
        return { directory, file, error: `refusing to write: ${error.message}` };
      }
    }
  }

  let info;
  try {
    info = await lstat(file);
  } catch (error) {
    if (error.code === 'ENOENT') return { directory, file, missing: true };
    return { directory, file, error: `refusing to write: ${error.message}` };
  }

  if (info.isSymbolicLink()) {
    return { directory, file, error: 'refusing to write through a symbolic link' };
  }
  if (!info.isFile()) {
    return { directory, file, error: `refusing to write: ${file} is not a regular file` };
  }

  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    return { directory, file, error: `refusing to write: ${error.message}` };
  }

  return { directory, file, text };
}

async function writeBricksFile(directory, file, text) {
  await mkdir(directory, { recursive: true });
  const temp = path.join(directory, `.bricks.json.${randomBytes(8).toString('hex')}.tmp`);
  let handle;
  try {
    handle = await open(temp, 'wx', 0o600);
    await handle.writeFile(text, 'utf8');
    await handle.sync();
  } catch (error) {
    await handle?.close().catch(() => {});
    await unlink(temp).catch(() => {});
    throw error;
  }
  await handle.close();
  try {
    await rename(temp, file);
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  }
}

async function readPersonalLayer(userDir, defaults) {
  const file = path.join(userDir, 'bricks.json');
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return { data: null, errors: [] };
    return { data: null, errors: [`${file}: ${error.message}`] };
  }

  const parsed = parseText(text);
  if (parsed.error) return { data: null, errors: [`${file}: ${parsed.error}`] };

  const errors = validatePersonal(parsed.data, defaults);
  if (errors.length > 0) {
    return { data: null, errors: errors.map((error) => `${file}: ${error}`) };
  }
  return { data: parsed.data, errors: [] };
}

function personalIdsOf(personal) {
  const ids = new Set();
  if (personal && Array.isArray(personal.add)) {
    for (const brick of personal.add) {
      if (brick && typeof brick.id === 'string') ids.add(brick.id);
    }
  }
  return ids;
}

/**
 * Start the local brick editor server.
 *
 * The server binds 127.0.0.1 only, checks the exact Host header on every
 * request, requires X-Bricks-Token on /api/*, checks Origin and content type
 * on PUT, and writes only <projectDir>/docs/bricks.json or <userDir>/bricks.json.
 */
export async function startEditor({ skillDir, projectDir, userDir, skillRoots, port = 0 }) {
  if (!skillDir || !projectDir) {
    throw new TypeError('startEditor requires skillDir and projectDir');
  }

  const resolvedSkillDir = path.resolve(skillDir);
  const resolvedProjectDir = path.resolve(projectDir);
  const resolvedUserDir = path.resolve(userDir ?? path.join(os.homedir(), '.software-factory'));
  const token = randomBytes(TOKEN_BYTES).toString('hex');
  const roots =
    skillRoots === undefined
      ? await defaultSkillRoots(resolvedProjectDir)
      : skillRoots.map((root) => path.resolve(root));
  const installed = await listInstalled(roots);

  let expectedHost = '';

  async function putBricks(req, res) {
    const origin = req.headers.origin;
    if (origin !== `http://${expectedHost}`) {
      sendError(res, 403, 'forbidden origin');
      req.resume();
      return;
    }

    const contentType = req.headers['content-type'] ?? '';
    if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
      sendError(res, 403, 'content type must be application/json');
      req.resume();
      return;
    }

    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > MAX_BODY) {
      req.resume();
      sendError(res, 413, `body must be at most ${MAX_BODY} bytes`);
      return;
    }

    const raw = await readBody(req, MAX_BODY);
    if (raw === null) {
      sendError(res, 413, `body must be at most ${MAX_BODY} bytes`);
      return;
    }

    const parsed = parseText(raw.toString('utf8'));
    if (parsed.error) {
      sendError(res, 400, `body: ${parsed.error}`);
      return;
    }

    const envelope = parsed.data;
    if (
      typeof envelope !== 'object'
      || envelope === null
      || Array.isArray(envelope)
      || Object.keys(envelope).some((key) => key !== 'scope' && key !== 'bricks')
      || (envelope.scope !== 'project' && envelope.scope !== 'user')
      || typeof envelope.bricks !== 'object'
      || envelope.bricks === null
      || Array.isArray(envelope.bricks)
    ) {
      sendError(res, 400, 'body must be {scope: "project" or "user", bricks: {...}}');
      return;
    }

    const defaults = await readDefaults(resolvedSkillDir);
    if (defaults.errors.length > 0) {
      sendError(res, 400, defaults.errors[0]);
      return;
    }

    const scope = envelope.scope;
    const personalLayer = await readPersonalLayer(resolvedUserDir, defaults.data);
    const personalIds = personalIdsOf(personalLayer.data);

    let location;
    if (scope === 'user') {
      const personalErrors = validatePersonal(envelope.bricks, defaults.data);
      if (personalErrors.length > 0) {
        sendJson(res, 400, { errors: personalErrors });
        return;
      }
      location = await inspectTarget(resolvedUserDir, path.join(resolvedUserDir, 'bricks.json'));
    } else {
      const projectErrors = validateProject(envelope.bricks, defaults.data, { personalIds });
      if (projectErrors.length > 0) {
        sendJson(res, 400, { errors: projectErrors });
        return;
      }
      const docsDir = path.join(resolvedProjectDir, 'docs');
      location = await inspectTarget(docsDir, path.join(docsDir, 'bricks.json'), {
        insideParent: resolvedProjectDir,
      });
    }

    if (location.error) {
      sendError(res, 409, location.error);
      return;
    }

    if (!location.missing) {
      const current = parseText(location.text);
      if (current.error) {
        sendJson(res, 409, { errors: [`${location.file}: ${current.error}`] });
        return;
      }
      const currentErrors = scope === 'user'
        ? validatePersonal(current.data, defaults.data)
        : validateProject(current.data, defaults.data, { personalIds });
      if (currentErrors.length > 0) {
        sendJson(res, 409, {
          errors: currentErrors.map((error) => `${location.file}: ${error}`),
        });
        return;
      }
    }

    const text = `${JSON.stringify(envelope.bricks, null, 2)}\n`;
    try {
      await writeBricksFile(location.directory, location.file, text);
    } catch (error) {
      sendError(res, 500, `could not write ${location.file}: ${error.message}`);
      return;
    }

    const result = await loadBricks(resolvedSkillDir, resolvedProjectDir, { userDir: resolvedUserDir });
    sendJson(res, 200, { bricks: result.bricks });
  }

  async function handle(req, res) {
    const host = req.headers.host;
    if (host !== expectedHost) {
      sendError(res, 403, 'forbidden host');
      req.resume();
      return;
    }

    let pathname;
    try {
      pathname = new URL(req.url ?? '/', `http://${expectedHost}`).pathname;
    } catch {
      sendError(res, 400, 'invalid request target');
      return;
    }

    if (pathname.startsWith('/api/')) {
      if (!tokenMatches(req.headers['x-bricks-token'], token)) {
        sendError(res, 403, 'forbidden');
        req.resume();
        return;
      }

      if (pathname === '/api/state') {
        if (req.method !== 'GET') {
          sendJson(res, 405, { errors: ['method not allowed'] }, { Allow: 'GET' });
          return;
        }
        const defaults = await readDefaults(resolvedSkillDir);
        const result = await loadBricks(resolvedSkillDir, resolvedProjectDir, {
          userDir: resolvedUserDir,
        });
        sendJson(res, 200, {
          phases: PHASES,
          moments: MOMENTS,
          defaults: defaults.data,
          bricks: result.bricks,
          personal: result.personal,
          personalBricks: resolveBricks(defaults.data, null, result.personal),
          project: result.project,
          errors: result.errors,
          installed,
        });
        return;
      }

      if (pathname === '/api/bricks') {
        if (req.method !== 'PUT') {
          sendJson(res, 405, { errors: ['method not allowed'] }, { Allow: 'PUT' });
          return;
        }
        await putBricks(req, res);
        return;
      }

      sendError(res, 404, 'not found');
      return;
    }

    const entry = STATIC_FILES.get(pathname);
    if (!entry) {
      sendError(res, 404, 'not found');
      return;
    }

    let body;
    try {
      body = await readFile(path.join(resolvedSkillDir, 'editor', entry.file));
    } catch (error) {
      if (error.code === 'ENOENT') {
        sendError(res, 404, 'not found');
        return;
      }
      throw error;
    }

    res.writeHead(200, {
      'Content-Type': entry.type,
      'Content-Length': body.length,
      ...CONTENT_SECURITY_HEADERS,
    });
    res.end(body);
  }

  const server = createServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) sendError(res, 500, 'internal error');
      else res.destroy();
    });
  });

  await new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen({ host: HOST, port });
  });

  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  expectedHost = `${HOST}:${actualPort}`;

  let closing = null;
  function close() {
    if (closing) return closing;
    closing = new Promise((resolve) => {
      server.close(() => resolve());
      if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    });
    return closing;
  }

  return {
    url: `http://${HOST}:${actualPort}/#${token}`,
    token,
    close,
  };
}

async function main() {
  const [projectDir] = process.argv.slice(2);
  if (!projectDir) {
    process.stderr.write('usage: node editor.mjs <projectDir>\n');
    process.exitCode = 2;
    return;
  }

  const skillDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const editor = await startEditor({ skillDir, projectDir: path.resolve(projectDir) });
  process.stdout.write(`${editor.url}\n`);

  const stop = () => {
    editor.close().finally(() => process.exit(0));
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await main();
}
