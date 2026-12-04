import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(here, '..');

const manifests = [
  '.claude-plugin/plugin.json',
  '.claude-plugin/marketplace.json',
  '.codex-plugin/plugin.json',
  '.agents/plugins/marketplace.json',
];

async function readJson(relative) {
  return JSON.parse(await readFile(path.join(repo, relative), 'utf8'));
}

test('the four plugin manifests are readable JSON objects', async () => {
  for (const manifest of manifests) {
    const data = await readJson(manifest);
    assert.ok(data !== null && typeof data === 'object' && !Array.isArray(data), `${manifest}: must be a JSON object`);
  }
});

test('name and version are the same everywhere', async () => {
  const pkg = await readJson('package.json');
  const plugin = await readJson('.claude-plugin/plugin.json');
  const marketplace = await readJson('.claude-plugin/marketplace.json');
  const codex = await readJson('.codex-plugin/plugin.json');
  const agents = await readJson('.agents/plugins/marketplace.json');

  assert.equal(pkg.name, 'software-factory');
  assert.deepEqual(
    [plugin.name, marketplace.name, codex.name, agents.name],
    ['software-factory', 'software-factory', 'software-factory', 'software-factory'],
  );
  assert.deepEqual([pkg.version, plugin.version, codex.version], ['0.2.1', '0.2.1', '0.2.1']);
  assert.deepEqual(marketplace.plugins.map((entry) => entry.name), ['software-factory']);
  assert.deepEqual(agents.plugins.map((entry) => entry.name), ['software-factory']);
});

test('declared paths exist', async () => {
  const plugin = await readJson('.claude-plugin/plugin.json');
  const marketplace = await readJson('.claude-plugin/marketplace.json');
  const codex = await readJson('.codex-plugin/plugin.json');
  const agents = await readJson('.agents/plugins/marketplace.json');

  assert.equal(plugin.skills, './skills/');
  assert.equal(codex.skills, './skills/');

  const declared = [plugin.skills, codex.skills, codex.interface.composerIcon, codex.interface.logo];
  for (const relative of declared) {
    assert.ok(existsSync(path.join(repo, relative)), `missing ${relative}`);
  }
  assert.ok(existsSync(path.join(repo, plugin.skills, 'software-factory', 'SKILL.md')));

  for (const entry of [...marketplace.plugins, ...agents.plugins]) {
    const relative = typeof entry.source === 'string' ? entry.source : entry.source.path;
    assert.ok(existsSync(path.join(repo, relative)), `missing plugin source ${relative}`);
  }
});

test('every third-party brick is listed in both READMEs with its source', async () => {
  const defaults = await readJson('skills/software-factory/bricks.json');

  const pairs = [];
  for (const brick of defaults.bricks) {
    const url = brick.source?.url;
    if (typeof url !== 'string') continue;
    if (!pairs.some((pair) => pair.skill === brick.skill && pair.url === url)) {
      pairs.push({ skill: brick.skill, url });
    }
  }
  assert.ok(pairs.length > 0, 'bricks.json must hold third-party bricks with a url source');

  for (const readme of ['README.md', 'README.fr.md']) {
    const lines = (await readFile(path.join(repo, readme), 'utf8')).replace(/\r\n/g, '\n').split('\n');
    for (const { skill, url } of pairs) {
      const listed = lines.some((line) => line.includes(`\`${skill}\``) && line.includes(url));
      assert.ok(listed, `${readme}: "\`${skill}\`" and ${url} must appear on the same line`);
    }
  }
});
