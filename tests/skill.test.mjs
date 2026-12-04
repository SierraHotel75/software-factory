import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateProject } from '../skills/software-factory/scripts/bricks.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(here, '..');
const skillDir = path.join(repo, 'skills', 'software-factory');
const skillPath = path.join(skillDir, 'SKILL.md');
const templatePath = path.join(skillDir, 'references', 'tracking-template.md');

function splitRow(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) return null;
  return trimmed
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

function parseStepTable(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const headerIndex = lines.findIndex((line) => {
    const cells = splitRow(line);
    return cells && cells.join('|') === 'id|step|S|M|L';
  });
  assert.ok(headerIndex >= 0, 'step table header "| id | step | S | M | L |" is missing');

  const rows = [];
  for (let index = headerIndex + 1; index < lines.length; index += 1) {
    const cells = splitRow(lines[index]);
    if (!cells) break;
    if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
    assert.equal(cells.length, 5, `unexpected column count in step row: ${lines[index]}`);
    rows.push(cells);
  }
  return rows;
}

async function collectFiles(dir, files = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await collectFiles(full, files);
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

test('frontmatter', async () => {
  const text = await readFile(skillPath, 'utf8');
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  assert.ok(match, 'SKILL.md must start with a frontmatter block');

  const name = match[1].match(/^name:\s*(.+)$/m)?.[1].trim();
  const description = match[1].match(/^description:\s*(.+)$/m)?.[1].trim();

  assert.equal(name, 'software-factory');
  assert.ok(description, 'description is missing');
  assert.ok(description.length <= 1024, `description is ${description.length} characters`);
  for (const word of ['idea', 'release', 'resume', 'cron']) {
    assert.ok(description.toLowerCase().includes(word), `description must contain "${word}"`);
  }
});

test('SKILL.md stays short', async () => {
  const text = await readFile(skillPath, 'utf8');
  const lineCount = text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').length;
  assert.ok(lineCount <= 150, `SKILL.md has ${lineCount} lines`);
});

test('step table matches the spec', async () => {
  const text = await readFile(skillPath, 'utf8');
  const rows = parseStepTable(text);

  const expected = [
    ['S01', '◐', '●', '●'],
    ['S02', '◐', '●', '●'],
    ['S03', '◐', '●', '●'],
    ['S04', '◐', '●', '●'],
    ['S05', '◐', '●', '●'],
    ['S06', '◐', '●', '●'],
    ['S07', '◐', '●', '●'],
    ['S08', '○', '●', '●'],
    ['S09', '◐', '●', '●'],
    ['S10', '◐', '●', '●'],
    ['S11', '●', '●', '●'],
    ['S12', '◐', '●', '●'],
    ['S13', '◐', '●', '●'],
    ['S14', '○', '◐', '●'],
    ['S15', '○', '●', '●'],
    ['S16', '○', '●', '●'],
    ['S17', '○', '●', '●'],
    ['S18', '●', '●', '●'],
    ['S19', '○', '●', '●'],
    ['S20', '○', '○', '●'],
  ];

  const actual = rows.map(([id, , small, medium, large]) => [id, small, medium, large]);
  assert.deepEqual(actual, expected);
});

test('template lists S01..S20', async () => {
  const text = await readFile(templatePath, 'utf8');
  for (let index = 1; index <= 20; index += 1) {
    const id = `S${String(index).padStart(2, '0')}`;
    assert.ok(text.includes(id), `tracking template is missing ${id}`);
  }
});

const sheets = [
  ['01-idea.md', 'idea'],
  ['02-product-ux.md', 'product-ux'],
  ['03-architecture-data.md', 'architecture-data'],
  ['04-plan.md', 'plan'],
  ['05-build.md', 'build'],
  ['06-quality.md', 'quality'],
  ['07-release.md', 'release'],
  ['08-operations.md', 'operations'],
];

async function sheetText(name) {
  return readFile(path.join(skillDir, 'references', name), 'utf8');
}

test('each sheet has the required sections', async () => {
  const headings = [
    '## When to read',
    '## Steps',
    '## Bricks',
    '## Fallback checklist',
    '## Expected proof',
    '## Gate',
  ];
  for (const [name] of sheets) {
    const lines = (await sheetText(name))
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim());
    for (const heading of headings) {
      assert.ok(lines.includes(heading), `${name}: missing "${heading}"`);
    }
  }
});

test('every step id appears in exactly one sheet', async () => {
  const counts = new Map();
  for (let index = 1; index <= 20; index += 1) {
    counts.set(`S${String(index).padStart(2, '0')}`, 0);
  }

  const unknown = [];
  for (const [name] of sheets) {
    const text = await sheetText(name);
    for (const match of text.matchAll(/\bS(\d{2})\b/g)) {
      const id = match[0];
      if (!counts.has(id)) unknown.push(`${name}: ${id}`);
      else counts.set(id, counts.get(id) + 1);
    }
  }

  assert.deepEqual(unknown, []);
  const misplaced = [...counts].filter(([, count]) => count !== 1);
  assert.deepEqual(misplaced, [], `step ids must appear in one sheet each: ${JSON.stringify(misplaced)}`);
});

test('every default brick skill is not hardcoded as the only path', async () => {
  const defaults = JSON.parse(await readFile(path.join(skillDir, 'bricks.json'), 'utf8'));
  for (const [name, phase] of sheets) {
    const text = await sheetText(name);
    const phaseBricks = defaults.bricks.filter((brick) => brick.phase === phase);
    assert.ok(phaseBricks.length > 0, `no default brick for phase ${phase}`);
    assert.ok(
      text.includes(`node <skillDir>/scripts/bricks.mjs <projectDir> ${phase}`),
      `${name}: must resolve bricks with "node <skillDir>/scripts/bricks.mjs <projectDir> ${phase}"`,
    );
  }
});

test('SKILL.md resolves bricks relative to the skill folder', async () => {
  const text = await readFile(skillPath, 'utf8');
  assert.ok(
    text.includes('node <skillDir>/scripts/bricks.mjs <projectDir> <phase>'),
    'SKILL.md must resolve bricks with "node <skillDir>/scripts/bricks.mjs <projectDir> <phase>"',
  );
  assert.ok(text.includes('folder holding `SKILL.md`'), 'SKILL.md must say what <skillDir> is');
});

test('tracking template records the new statuses and fields', async () => {
  const text = await readFile(templatePath, 'utf8');
  for (const needle of [
    '[?] awaiting validation — proof:',
    '[~] built, not validated — reason:',
    '## Bricks not run',
    'Plan file:',
  ]) {
    assert.ok(text.includes(needle), `tracking template must contain "${needle}"`);
  }
});

test('every referenced file exists', async () => {
  const text = await readFile(skillPath, 'utf8');
  const references = [...new Set([...text.matchAll(/references\/[A-Za-z0-9._-]+\.md/g)].map((match) => match[0]))];
  assert.ok(references.length > 0, 'SKILL.md must reference at least one sheet');
  for (const reference of references) {
    assert.ok(existsSync(path.join(skillDir, reference)), `missing ${reference}`);
  }
});

const executionSheets = ['execution-generic.md', 'execution-t3.md', 'execution-orca.md'];

test('orca sheet keeps resume rules', async () => {
  const text = await sheetText('execution-orca.md');
  for (const needle of ['*/30 * * * *', '--surface terminal', 'route.mjs', '.superpowers/sdd']) {
    assert.ok(text.includes(needle), `execution-orca.md must contain "${needle}"`);
  }
});

test('only the orca sheet requires a cron', async () => {
  const withCron = [];
  for (const name of executionSheets) {
    if ((await sheetText(name)).includes('*/30 * * * *')) withCron.push(name);
  }
  assert.deepEqual(withCron, ['execution-orca.md']);
});

test('no personal data', async () => {
  const files = [];
  for (const directory of ['skills', 'tests']) {
    const full = path.join(repo, directory);
    if (existsSync(full)) await collectFiles(full, files);
  }
  const manifests = [
    'package.json',
    'README.md',
    'README.fr.md',
    'LICENSE',
    '.claude-plugin/plugin.json',
    '.claude-plugin/marketplace.json',
    '.codex-plugin/plugin.json',
    '.agents/plugins/marketplace.json',
  ];
  for (const manifest of manifests) {
    const full = path.join(repo, manifest);
    if (existsSync(full)) files.push(full);
  }

  const privateFile = path.join(repo, '.private-patterns');
  const patterns = existsSync(privateFile)
    ? (await readFile(privateFile, 'utf8'))
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line !== '' && !line.startsWith('#'))
    : [];

  const findings = [];
  for (const file of files) {
    // The public repository address names its owner on purpose; anywhere else it is still private.
    const text = (await readFile(file, 'utf8')).replaceAll('SierraHotel75/software-factory', '<repository>');
    const relative = path.relative(repo, file).split(path.sep).join('/');
    if (/[A-Za-z]:[\\/]Users[\\/]/.test(text)) {
      findings.push(`${relative}: absolute user path`);
    }
    if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text)) {
      findings.push(`${relative}: email address`);
    }
    for (const pattern of patterns) {
      if (text.toLowerCase().includes(pattern.toLowerCase())) {
        findings.push(`${relative}: private pattern`);
        break;
      }
    }
  }
  assert.deepEqual(findings, []);
});

const intakePath = path.join(skillDir, 'references', '00-intake.md');
const scoutPath = path.join(skillDir, 'references', 'scout.md');

test('SKILL.md links to the intake and scout sheets', async () => {
  const text = await readFile(skillPath, 'utf8');
  assert.ok(text.includes('references/00-intake.md'), 'SKILL.md must link the intake sheet');
  assert.ok(text.includes('references/scout.md'), 'SKILL.md must link the scout sheet');
});

test('intake covers every topic', async () => {
  const text = (await readFile(intakePath, 'utf8')).toLowerCase();
  const topics = [
    'idea',
    'users',
    'size',
    'mode',
    'stack',
    'work style',
    'design references',
    'sub-models',
    'external search',
    'skills to install',
    'budgets',
  ];
  for (const topic of topics) {
    assert.ok(text.includes(topic), `intake is missing the "${topic}" topic`);
  }
  assert.ok(text.includes('correction'), 'intake must settle the correction budget');
});

test('every intake question has a recommended answer', async () => {
  const lines = (await readFile(intakePath, 'utf8')).replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let current = null;
  for (const line of lines) {
    if (line.startsWith('### Q')) {
      current = [line];
      blocks.push(current);
    } else if (current && /^#{1,3} /.test(line)) {
      current = null;
    } else if (current) {
      current.push(line);
    }
  }

  assert.ok(blocks.length >= 10, `intake has only ${blocks.length} question blocks`);
  for (const block of blocks) {
    assert.ok(block.join('\n').includes('Recommended:'), `${block[0]} has no "Recommended:" answer`);
  }
});

test('intake ends with a single go that grants no external action', async () => {
  const text = (await readFile(intakePath, 'utf8')).toLowerCase();
  assert.ok(/single\s+"?go"?/.test(text), 'intake must end with a single go');
  for (const action of ['push', 'publication', 'merge', 'payment', 'send', 'destructive']) {
    assert.ok(text.includes(action), `the go guardrail must name "${action}"`);
  }
});

test('scout order is installed, then search MCP, then npx skills find', async () => {
  const text = (await readFile(scoutPath, 'utf8')).toLowerCase();
  const installed = text.indexOf('installed skills');
  const mcp = text.indexOf('search mcp');
  const npx = text.indexOf('npx skills find');
  assert.ok(installed >= 0, 'scout must start from installed skills');
  assert.ok(mcp > installed, 'the search MCP must come after installed skills');
  assert.ok(npx > mcp, 'npx skills find must come after the search MCP');
});

test('scout states the privacy rule', async () => {
  const text = (await readFile(scoutPath, 'utf8')).toLowerCase();
  for (const needle of ['generic keywords only', 'untrusted', 'data, not orders']) {
    assert.ok(text.includes(needle), `scout must contain "${needle}"`);
  }
});

test('scout brick example passes validateProject', async () => {
  const text = await readFile(scoutPath, 'utf8');
  const blocks = [...text.replace(/\r\n/g, '\n').matchAll(/```json\n([\s\S]*?)```/g)];
  const example = blocks.map((match) => match[1]).find((block) => block.includes('"add"'));
  assert.ok(example, 'scout must show a docs/bricks.json example under "add"');

  const defaults = JSON.parse(await readFile(path.join(skillDir, 'bricks.json'), 'utf8'));
  const errors = validateProject(JSON.parse(example), defaults);
  assert.deepEqual(errors, []);
});

test('S runs one floorplan map, at release', async () => {
  const skill = await readFile(skillPath, 'utf8');
  assert.ok(skill.includes('only the release map runs'), 'SKILL.md must name the single S map');
  const architecture = await sheetText('03-architecture-data.md');
  assert.ok(architecture.includes('only the release map runs'), 'the architecture map must not run in S');
  const build = await sheetText('05-build.md');
  assert.ok(build.includes('only the release map runs'), 'the build map must not run in S');
  const release = await sheetText('07-release.md');
  assert.ok(release.includes('only map of the project'), 'the release map must be the only one in S');
});

test('floorplan status precedence is explicit', async () => {
  const architecture = await sheetText('03-architecture-data.md');
  for (const needle of ['Check the host first', 'even when floorplan is also missing', 'only when code exists']) {
    assert.ok(architecture.includes(needle), `03-architecture-data.md must contain "${needle}"`);
  }
  const build = await sheetText('05-build.md');
  assert.ok(build.includes('`skipped: incompatible tool`'), 'the build sheet must carry the unsupported-host status');
  assert.ok(build.includes('`blocked: not installed`'), 'the build sheet must carry the missing-install status');
  assert.ok(build.includes('neither stops a batch in C'), 'neither status may stop mode C');
});

test('an install is never covered by a recommended answer', async () => {
  const skill = await readFile(skillPath, 'utf8');
  assert.ok(skill.includes('except an install'), 'SKILL.md must exclude installs from accepted recommendations');
  const intake = await readFile(intakePath, 'utf8');
  assert.ok(intake.includes('except an install'), 'intake must exclude installs from accepted recommendations');
  for (const needle of ['unanswered means not installed', 'before its first use']) {
    assert.ok(intake.includes(needle), `intake must state "${needle}"`);
  }
});

test('consent to install shows the exact command first', async () => {
  const scout = (await readFile(scoutPath, 'utf8')).toLowerCase();
  for (const needle of ['show the exact command', 'remote script into a shell', 'npx -y', 'source url']) {
    assert.ok(scout.includes(needle), `scout must contain "${needle}"`);
  }
  const intake = (await readFile(intakePath, 'utf8')).toLowerCase();
  assert.ok(intake.includes('show the exact command'), 'intake Q10 must show the exact command before asking');
});

test('a delegate without orchestrator_capabilities records its model', async () => {
  const text = await sheetText('execution-t3.md');
  assert.ok(text.includes('no `orchestrator_capabilities`'));
  assert.ok(text.includes('records its own model for every role'));
  assert.ok(text.includes('delegates no further'));
});

test('resume rules are explicit', async () => {
  const template = await readFile(templatePath, 'utf8');
  for (const needle of ['step list wins over the Phase and Next action', 'Restore missing step lines', 'safe default as a Ruling']) {
    assert.ok(template.includes(needle), `tracking template must contain "${needle}"`);
  }
  const skill = await readFile(skillPath, 'utf8');
  assert.ok(skill.includes('do not offer it again'), 'SKILL.md must not re-offer /goal on resume');
  assert.ok(skill.includes('On a resume, send one status message'), 'SKILL.md must send one status message on resume');
});

test('message rules cover blockers, empty phases and pending gates', async () => {
  const skill = await readFile(skillPath, 'utf8');
  for (const needle of ['one message per new blocker', 'sends none unless blocked', 'reported at its gate', 'M counts the steps not skipped']) {
    assert.ok(skill.includes(needle), `SKILL.md must contain "${needle}"`);
  }
});

test('a thin existing project is marked built, not validated', async () => {
  const skill = await readFile(skillPath, 'utf8');
  assert.ok(skill.includes('claimed in <file>, no proof'));
  assert.ok(skill.includes('Security, legal and rollback steps stay `[ ]`'));
  assert.ok(skill.includes('done before release'));
});

test('intake recommendations are consistent', async () => {
  const text = await readFile(intakePath, 'utf8');
  for (const needle of [
    'strangers for a public product, otherwise personal or small-circle',
    'A payment need with no stated volume is M',
    "WCAG 2.2 AA and the user's languages",
    'lists the available models at every size',
    'recommended: yes',
    '5 questions',
  ]) {
    assert.ok(text.includes(needle), `intake must contain "${needle}"`);
  }
});

test('S paragraph names the fallback phases and the Bricks not run rule', async () => {
  const skill = await readFile(skillPath, 'utf8');
  for (const needle of ['idea, product-ux, architecture-data and plan phases use the fallback checklist', 'at every size', '6000 characters']) {
    assert.ok(skill.includes(needle), `SKILL.md must contain "${needle}"`);
  }
});

test('grilling runs without a sub-agent in C or as a delegate', async () => {
  const text = await sheetText('01-idea.md');
  assert.ok(text.includes('no sub-agent and no question'));
  assert.ok(text.includes('recorded as Rulings'));
  assert.ok(text.includes('before the phase documents'));
});

test('scout checks a public source before reading a candidate skill', async () => {
  const text = await sheetText('scout.md');
  const source = text.indexOf('public `https` source');
  const read = text.indexOf('read the candidate `SKILL.md`');
  assert.ok(source >= 0, 'scout must check for a public https source');
  assert.ok(read >= 0, 'scout must read the candidate SKILL.md');
  assert.ok(source < read, 'the public source check must come first');
});

test('guardrails cover destructive operations and the branch', async () => {
  const skill = await readFile(skillPath, 'utf8');
  assert.ok(skill.includes('send or destructive operation without explicit agreement'));
  assert.ok(skill.includes('right after `git init`'));
  const orca = await sheetText('execution-orca.md');
  assert.ok(orca.includes('Without a repository, in C run `git init`'));
  assert.ok(orca.includes('then create the integration branch'));
});

test('orca checks the cron with the host scheduler and reads the launch receipt', async () => {
  const text = await sheetText('execution-orca.md');
  assert.ok(text.includes('host scheduler only'));
  assert.ok(text.includes('absent value means the launch failed'));
  assert.ok(text.includes('current checkout'));
  assert.ok(!text.includes('orchestrator worktree'), 'no orchestrator worktree is created');
});

test('ADR and idea proof locations are named', async () => {
  const architecture = await sheetText('03-architecture-data.md');
  assert.ok(architecture.includes('`docs/adr.md` or `docs/adr/*.md`'));
  const idea = await sheetText('01-idea.md');
  assert.ok(idea.includes('`docs/idea.md`'));
  const build = await sheetText('05-build.md');
  assert.ok(build.includes('use the bricks it prints'));
  assert.ok(build.includes('A plan without acceptance scenarios gets them before build'));
});

test('a decision between gates is pending validation', async () => {
  const text = await readFile(templatePath, 'utf8');
  assert.ok(text.includes('pending validation'));
});

test('the first message offers the brick editor on a new run', async () => {
  const skill = await readFile(skillPath, 'utf8');
  const intake = await readFile(intakePath, 'utf8');

  for (const needle of [
    'first message',
    '`docs/software-factory.md`',
    'every mode (A, B, C) and at every size',
    'never after the go',
    'nothing starts without a yes',
    'never delays or replaces the other first questions',
    'node <skillDir>/scripts/editor.mjs <projectDir>',
    'in the background',
    'part after `#`',
    'Never write that URL or token into a file',
    'stop the server when the user is done',
    'resolve the bricks again',
    'Without Node, say so and point to editing the files by hand',
    'Never repeat it on a resume, in a later message, or on an unattended/cron run',
  ]) {
    assert.ok(skill.includes(needle), `SKILL.md must contain "${needle}"`);
  }

  assert.ok(intake.includes('brick editor'), 'the intake sheet must carry the brick editor offer');
  assert.ok(intake.includes('never after the go'), 'the intake must ask it before the go');
});

test('a closing run offers to open the map', async () => {
  const skill = await readFile(skillPath, 'utf8');
  for (const needle of [
    '### Closing: offer the map',
    'the post-release health check',
    'every mode (A, B, C) and at every size',
    'calling `floorplan` by name',
    'never copy, modify or rename it',
    'only an offer',
    'nothing is opened without a yes',
    'the way the `floorplan` skill produces it',
    'give its local path',
    'Never publish the map or sign up by e-mail without agreement',
    'On an unattended or cron run, open nothing',
    'declined, not installed or failed',
    'recorded as skipped with the reason',
    'never claim a map exists without having checked the file',
  ]) {
    assert.ok(skill.includes(needle), `SKILL.md must contain "${needle}"`);
  }

  const operations = await sheetText('08-operations.md');
  for (const needle of ['## Closing', '`floorplan` by name', 'declined, not installed or failed', 'open nothing', 'local path']) {
    assert.ok(operations.includes(needle), `08-operations.md must contain "${needle}"`);
  }
});
