// Brick editor client.
//
// The page is served by scripts/editor.mjs on 127.0.0.1. It reads the access
// token from location.hash and sends it as X-Bricks-Token. Every piece of
// dynamic text is set with textContent: the page never builds HTML from data.
//
// The functions below the constants are pure project-file helpers, so the test
// suite can exercise them without a browser.

const PHASES = [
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

const MOMENTS = ['start', 'during', 'gate'];

const PHASE_LABELS = {
  idea: 'Idea',
  'product-ux': 'Product / UX',
  'architecture-data': 'Architecture / Data',
  plan: 'Plan',
  build: 'Build',
  quality: 'Quality',
  release: 'Release',
  operations: 'Operations',
  execution: 'Execution',
};

const MOMENT_LABELS = { start: 'Start', during: 'During', gate: 'Gate' };

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const SKILL_PATTERN = /^[a-z0-9][a-z0-9-]*(:[a-z0-9][a-z0-9-]*)?$/;
const HTTPS_PATTERN = /^https:\/\/\S+$/;

function cloneBrick(brick) {
  const copy = { ...brick };
  if (brick && typeof brick.source === 'object' && brick.source !== null) {
    copy.source = { ...brick.source };
  }
  return copy;
}

/**
 * Turn a project object (or null) into an editable draft. Every untouched
 * entry is copied as-is, so saving gives the same file back.
 */
export function normalizeDraft(project) {
  const source = project && typeof project === 'object' ? project : {};
  const add = Array.isArray(source.add) ? source.add.map(cloneBrick) : [];
  const move = {};
  if (source.move && typeof source.move === 'object' && !Array.isArray(source.move)) {
    for (const [id, position] of Object.entries(source.move)) {
      if (position && typeof position === 'object') {
        move[id] = { phase: position.phase, moment: position.moment };
      }
    }
  }
  const disable = Array.isArray(source.disable) ? [...source.disable] : [];
  return { version: 1, add, move, disable };
}

/** Serialize a draft, omitting empty collections like the hand-written file. */
export function projectForSave(draft) {
  const result = { version: 1 };
  if (draft.add.length > 0) result.add = draft.add;
  if (Object.keys(draft.move).length > 0) result.move = draft.move;
  if (draft.disable.length > 0) result.disable = draft.disable;
  return result;
}

function defaultsById(defaults) {
  const map = new Map();
  const bricks = defaults && Array.isArray(defaults.bricks) ? defaults.bricks : [];
  for (const brick of bricks) {
    if (brick && typeof brick.id === 'string') map.set(brick.id, brick);
  }
  return map;
}

function addedById(draft, id) {
  return draft.add.find((brick) => brick.id === id) || null;
}

function validPhase(phase) {
  return PHASES.includes(phase);
}

function validMoment(moment) {
  return MOMENTS.includes(moment);
}

/**
 * Move a default brick (recorded in project.move) or an added brick (edited in
 * place). Locked bricks never move. Returns false when nothing was changed.
 */
export function moveBrick(draft, id, phase, moment, defaults) {
  if (!validPhase(phase) || !validMoment(moment)) return false;

  const original = defaultsById(defaults).get(id);
  if (original) {
    if (original.locked === true) return false;
    if (original.phase === phase && original.moment === moment) delete draft.move[id];
    else draft.move[id] = { phase, moment };
    return true;
  }

  const brick = addedById(draft, id);
  if (!brick) return false;
  brick.phase = phase;
  brick.moment = moment;
  return true;
}

/** Disable or re-enable a default brick. Locked bricks never change. */
export function toggleDisabled(draft, id, defaults) {
  const original = defaultsById(defaults).get(id);
  if (!original || original.locked === true) return false;

  const index = draft.disable.indexOf(id);
  if (index === -1) draft.disable.push(id);
  else draft.disable.splice(index, 1);
  return true;
}

/** Remove a brick the project itself added. Default bricks are only disabled. */
export function removeAdded(draft, id) {
  const index = draft.add.findIndex((brick) => brick.id === id);
  if (index === -1) return false;
  draft.add.splice(index, 1);
  return true;
}

function normalizeSource(source) {
  if (!source || typeof source !== 'object') {
    return { errors: ['A source is required: an https URL and an install command, a built-in skill, or the local skill choice.'] };
  }
  if (source.local === true) return { value: { local: true } };

  if (typeof source.builtin === 'string' && source.builtin.trim() !== '') {
    return { value: { builtin: source.builtin.trim() } };
  }

  const url = typeof source.url === 'string' ? source.url.trim() : '';
  const install = typeof source.install === 'string' ? source.install.trim() : '';
  const errors = [];
  if (!HTTPS_PATTERN.test(url)) errors.push('The source URL must start with https://.');
  if (install === '') errors.push('The install command is required for a sourced skill.');
  if (errors.length > 0) {
    errors.push('Choose "Local skill (not shareable)" if the skill lives inside this project.');
    return { errors };
  }
  return { value: { url, install } };
}

function uniqueId(skill, phase, defaults, draft, idPrefix) {
  const base = `${idPrefix}${skill.replace(/:/g, '-')}-${phase}`;
  const used = new Set();
  for (const id of defaultsById(defaults).keys()) used.add(id);
  for (const brick of draft.add) used.add(brick.id);

  let candidate = base;
  if (!ID_PATTERN.test(candidate)) candidate = `${idPrefix}brick-${phase}`;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/**
 * Validate and append a brick to the draft. A skill with no known source needs
 * an https URL and an install command, or the explicit local choice. Returns
 * { errors, id } and leaves the draft untouched on error.
 */
export function addBrick(draft, input, defaults, { idPrefix = '' } = {}) {
  const errors = [];
  const skill = typeof input.skill === 'string' ? input.skill.trim().toLowerCase() : '';
  if (!SKILL_PATTERN.test(skill)) {
    errors.push('The skill name must look like "skill-name" or "plugin:skill-name".');
  }
  if (!validPhase(input.phase)) errors.push('Choose a valid phase.');
  if (!validMoment(input.moment)) errors.push('Choose a valid moment.');
  const when = typeof input.when === 'string' ? input.when.trim() : '';
  if (when === '') errors.push('Say when this brick applies.');

  const source = normalizeSource(input.source);
  if (source.errors) errors.push(...source.errors);

  if (errors.length > 0) return { errors, id: null };

  const id = uniqueId(skill, input.phase, defaults, draft, idPrefix);
  draft.add.push({
    id,
    skill,
    phase: input.phase,
    moment: input.moment,
    mandatory: input.mandatory === true,
    when,
    source: source.value,
  });
  return { errors: [], id };
}

/**
 * Everything the board shows: default bricks with their project moves and
 * disable marks, then the bricks the project added. Disabled bricks stay
 * visible so they can be re-enabled.
 */
export function displayedBricks(defaults, draft) {
  const secure = normalizeDraft(draft);
  const defaultBricks = defaults && Array.isArray(defaults.bricks) ? defaults.bricks : [];
  const entries = defaultBricks.map((brick, index) => ({
    brick: cloneBrick(brick),
    added: false,
    locked: brick.locked === true,
    disabled: false,
    seq: index,
  }));

  for (const entry of entries) {
    const position = secure.move[entry.brick.id];
    if (position && !entry.locked) {
      entry.brick.phase = position.phase;
      entry.brick.moment = position.moment;
    }
    entry.disabled = secure.disable.includes(entry.brick.id);
  }

  secure.add.forEach((brick, index) => {
    const existing = entries.find((entry) => entry.brick.id === brick.id);
    if (existing) {
      existing.brick = cloneBrick(brick);
      existing.added = true;
      existing.locked = false;
      existing.disabled = false;
      return;
    }
    entries.push({
      brick: cloneBrick(brick),
      added: true,
      locked: false,
      disabled: false,
      seq: defaultBricks.length + index,
    });
  });

  return entries.sort((left, right) => {
    const phase = PHASES.indexOf(left.brick.phase) - PHASES.indexOf(right.brick.phase);
    if (phase !== 0) return phase;
    const moment = MOMENTS.indexOf(left.brick.moment) - MOMENTS.indexOf(right.brick.moment);
    if (moment !== 0) return moment;
    return left.seq - right.seq;
  });
}

// ---------------------------------------------------------------------------
// Browser page
// ---------------------------------------------------------------------------

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sourceText(source, scope = 'project') {
  if (!source || typeof source !== 'object') return 'No source declared.';
  if (source.local === true) {
    return scope === 'user'
      ? 'Installed on this machine (not shareable).'
      : 'Local skill inside this project (not shareable).';
  }
  if (typeof source.builtin === 'string' && source.builtin !== '') {
    return `Built into ${source.builtin}.`;
  }
  if (typeof source.url === 'string') {
    return `${source.url} — ${source.install ?? ''}`;
  }
  return 'No source declared.';
}

function startPage() {
  const token = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash;

  const board = document.getElementById('board');
  const saveButton = document.getElementById('save');
  const status = document.getElementById('status');
  const errorsBox = document.getElementById('errors');
  const searchInput = document.getElementById('skill-search');
  const skillCount = document.getElementById('skill-count');
  const installedList = document.getElementById('installed');
  const projectScope = document.getElementById('scope-project');
  const userScope = document.getElementById('scope-user');
  const localSourceLabel = document.getElementById('local-source-label');

  const addPanel = document.getElementById('add-panel');
  const addForm = document.getElementById('add-form');
  const addErrors = document.getElementById('add-errors');
  const addSkillName = document.getElementById('add-skill-name');
  const addPhase = document.getElementById('add-phase');
  const addMoment = document.getElementById('add-moment');
  const addMandatory = document.getElementById('add-mandatory');
  const addWhen = document.getElementById('add-when');
  const addUrl = document.getElementById('add-url');
  const addInstall = document.getElementById('add-install');
  const urlFields = document.getElementById('url-fields');
  const knownRadio = document.getElementById('source-known');
  const urlRadio = document.getElementById('source-url');
  const localRadio = document.getElementById('source-local');
  const knownSourceText = document.getElementById('known-source-text');
  const cancelButton = document.getElementById('add-cancel');

  let state = null;
  let scope = 'project';
  let draft = normalizeDraft(null);
  let dirty = false;
  let saving = false;
  let pendingSkill = null;
  let knownSource = null;
  let draggedId = null;

  function setStatus(text) {
    status.textContent = text;
  }

  function showErrors(messages) {
    errorsBox.textContent = '';
    if (!Array.isArray(messages) || messages.length === 0) {
      errorsBox.hidden = true;
      return;
    }
    errorsBox.hidden = false;
    for (const message of messages) errorsBox.appendChild(element('p', null, String(message)));
  }

  function showAddErrors(messages) {
    addErrors.textContent = '';
    if (!messages || messages.length === 0) {
      addErrors.hidden = true;
      return;
    }
    addErrors.hidden = false;
    for (const message of messages) addErrors.appendChild(element('p', null, String(message)));
  }

  function updateSave() {
    saveButton.disabled = !dirty || saving;
  }

  function markDirty(message) {
    dirty = true;
    updateSave();
    setStatus(message);
  }

  function baseDefaults() {
    if (scope === 'user') {
      return state && state.defaults ? state.defaults : { version: 1, bricks: [] };
    }
    if (state && Array.isArray(state.personalBricks)) {
      return { version: 1, bricks: state.personalBricks };
    }
    return state && state.defaults ? state.defaults : { version: 1, bricks: [] };
  }

  function fillSelect(select, values, labels) {
    select.textContent = '';
    for (const value of values) {
      const option = element('option', null, labels ? labels[value] : value);
      option.value = value;
      select.appendChild(option);
    }
  }

  function focusCard(id, selector) {
    const card = Array.prototype.find.call(
      board.querySelectorAll('.card'),
      (node) => node.dataset.id === id,
    );
    if (!card) return;
    const target = selector ? card.querySelector(selector) : null;
    if (target) target.focus();
    else card.focus();
  }

  function buildMoveMenu(entry) {
    const details = element('details', 'move-menu');
    details.appendChild(element('summary', null, 'Move to'));

    const phaseLabel = element('label', 'field', 'Phase');
    const phaseSelect = element('select', 'move-phase');
    phaseSelect.setAttribute('aria-label', `Phase for ${entry.brick.skill}`);
    fillSelect(phaseSelect, PHASES, PHASE_LABELS);
    phaseSelect.value = entry.brick.phase;
    phaseLabel.appendChild(phaseSelect);

    const momentLabel = element('label', 'field', 'Moment');
    const momentSelect = element('select', 'move-moment');
    momentSelect.setAttribute('aria-label', `Moment for ${entry.brick.skill}`);
    fillSelect(momentSelect, MOMENTS, MOMENT_LABELS);
    momentSelect.value = entry.brick.moment;
    momentLabel.appendChild(momentSelect);

    const apply = element('button', 'apply-move', 'Apply move');
    apply.type = 'button';
    apply.addEventListener('click', () => {
      if (!moveBrick(draft, entry.brick.id, phaseSelect.value, momentSelect.value, baseDefaults())) return;
      markDirty(`Moved ${entry.brick.skill}. Press Save to keep it.`);
      renderBoard(entry.brick.id);
      focusCard(entry.brick.id, 'summary');
    });

    details.append(phaseLabel, momentLabel, apply);
    return details;
  }

  function buildCard(entry) {
    const { brick } = entry;
    const card = element('article', 'card');
    card.dataset.id = brick.id;
    card.tabIndex = -1;
    if (entry.disabled) card.classList.add('is-disabled');
    if (entry.locked) card.classList.add('is-locked');

    const heading = element('h5', 'card-skill', brick.skill);
    card.appendChild(heading);

    const badges = element('ul', 'badges');
    badges.appendChild(element('li', 'badge badge-moment', MOMENT_LABELS[brick.moment] ?? brick.moment));
    badges.appendChild(element('li', 'badge', brick.mandatory ? 'Required' : 'Optional'));
    if (entry.locked) badges.appendChild(element('li', 'badge badge-locked', 'Locked'));
    if (entry.disabled) badges.appendChild(element('li', 'badge badge-disabled', 'Disabled'));
    card.appendChild(badges);

    card.appendChild(element('p', 'card-when', brick.when));
    card.appendChild(element('p', 'card-source', sourceText(brick.source, scope)));
    card.appendChild(element('p', 'card-id', `id: ${brick.id}`));

    const actions = element('div', 'card-actions');
    if (entry.locked) {
      actions.appendChild(element('p', 'locked-note', 'Locked: this brick cannot be moved or disabled.'));
    } else {
      card.draggable = true;
      card.addEventListener('dragstart', (event) => {
        draggedId = brick.id;
        card.classList.add('dragging');
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', brick.id);
        }
      });
      card.addEventListener('dragend', () => {
        draggedId = null;
        card.classList.remove('dragging');
      });

      actions.appendChild(buildMoveMenu(entry));

      if (entry.added) {
        const remove = element('button', 'danger', 'Remove');
        remove.type = 'button';
        remove.setAttribute('aria-label', `Remove ${brick.skill} from this project`);
        remove.addEventListener('click', () => {
          if (!removeAdded(draft, brick.id)) return;
          markDirty(`Removed ${brick.skill}. Press Save to keep it.`);
          renderBoard();
        });
        actions.appendChild(remove);
      } else {
        const toggle = element('button', null, entry.disabled ? 'Enable' : 'Disable');
        toggle.type = 'button';
        toggle.setAttribute(
          'aria-label',
          `${entry.disabled ? 'Enable' : 'Disable'} ${brick.skill}`,
        );
        toggle.addEventListener('click', () => {
          if (!toggleDisabled(draft, brick.id, baseDefaults())) return;
          markDirty(`${entry.disabled ? 'Enabled' : 'Disabled'} ${brick.skill}. Press Save to keep it.`);
          renderBoard();
        });
        actions.appendChild(toggle);
      }
    }

    card.appendChild(actions);
    return card;
  }

  function renderBoard(focusId) {
    board.textContent = '';
    const entries = displayedBricks(baseDefaults(), draft);

    for (const phase of PHASES) {
      const column = element('section', 'phase');
      const titleId = `phase-${phase}`;
      column.setAttribute('aria-labelledby', titleId);
      const title = element('h3', 'phase-title', PHASE_LABELS[phase] ?? phase);
      title.id = titleId;
      column.appendChild(title);

      for (const moment of MOMENTS) {
        const cell = element('section', 'cell');
        cell.dataset.phase = phase;
        cell.dataset.moment = moment;
        cell.setAttribute('aria-label', `${PHASE_LABELS[phase] ?? phase}, ${MOMENT_LABELS[moment]}`);
        cell.appendChild(element('h4', 'cell-title', MOMENT_LABELS[moment]));

        const cards = element('div', 'cards');
        for (const entry of entries) {
          if (entry.brick.phase === phase && entry.brick.moment === moment) {
            cards.appendChild(buildCard(entry));
          }
        }
        cell.appendChild(cards);

        cell.addEventListener('dragover', (event) => {
          if (!event.dataTransfer) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          cell.classList.add('drop-target');
        });
        cell.addEventListener('dragleave', (event) => {
          if (event.target === cell) cell.classList.remove('drop-target');
        });
        cell.addEventListener('drop', (event) => {
          event.preventDefault();
          cell.classList.remove('drop-target');
          const id = event.dataTransfer?.getData('text/plain') || draggedId;
          if (!id) return;
          if (!moveBrick(draft, id, phase, moment, baseDefaults())) return;
          const moved = entries.find((entry) => entry.brick.id === id);
          markDirty(`Moved ${moved ? moved.brick.skill : 'the brick'}. Press Save to keep it.`);
          renderBoard(id);
          focusCard(id, 'summary');
        });

        column.appendChild(cell);
      }

      board.appendChild(column);
    }

    if (focusId) focusCard(focusId);
  }

  function editionSource(skill) {
    const bricks = baseDefaults().bricks || [];
    return bricks.find((brick) => brick.skill === skill) || null;
  }

  function updateSourceFields() {
    const kind = addForm.querySelector('input[name="source-kind"]:checked');
    urlFields.hidden = !kind || kind.value !== 'url';
  }

  function openAddForm(skill) {
    pendingSkill = skill;
    knownSource = editionSource(skill);
    addSkillName.textContent = skill;
    addPanel.hidden = false;
    showAddErrors([]);

    addPhase.value = 'build';
    addMoment.value = 'during';
    addMandatory.checked = false;
    addWhen.value = '';
    addUrl.value = '';
    addInstall.value = '';

    const source = knownSource ? knownSource.source : null;
    if (source && (typeof source.url === 'string' || typeof source.builtin === 'string')) {
      knownSourceText.textContent = sourceText(source, scope);
      knownRadio.disabled = false;
      knownRadio.checked = true;
      addUrl.value = source.url ?? '';
      addInstall.value = source.install ?? '';
    } else {
      knownSourceText.textContent = 'No source is known for this skill.';
      knownRadio.disabled = true;
      knownRadio.checked = false;
      urlRadio.checked = true;
    }
    updateSourceFields();
    addWhen.focus();
  }

  function closeAddForm() {
    pendingSkill = null;
    knownSource = null;
    addPanel.hidden = true;
    showAddErrors([]);
  }

  function renderInstalled() {
    installedList.textContent = '';
    const skills = state && Array.isArray(state.installed) ? state.installed : [];
    const query = searchInput.value.trim().toLowerCase();
    const filtered = skills.filter((skill) => {
      const name = typeof skill.name === 'string' ? skill.name.toLowerCase() : '';
      const description = typeof skill.description === 'string' ? skill.description.toLowerCase() : '';
      return name.includes(query) || description.includes(query);
    });

    skillCount.textContent = `${filtered.length} of ${skills.length} installed skills`;
    if (filtered.length === 0) {
      installedList.appendChild(
        element(
          'li',
          'empty',
          skills.length === 0
            ? 'No installed skill was found in the scanned folders.'
            : 'No skill matches this search.',
        ),
      );
      return;
    }

    for (const skill of filtered) {
      const row = element('li', 'installed-row');
      const info = element('div', 'installed-info');
      info.appendChild(element('span', 'installed-name', skill.name));
      if (skill.description) info.appendChild(element('span', 'installed-description', skill.description));

      const add = element('button', 'add-skill', 'Add');
      add.type = 'button';
      add.setAttribute('aria-label', `Add ${skill.name} as a brick`);
      add.addEventListener('click', () => openAddForm(skill.name));

      row.append(info, add);
      installedList.appendChild(row);
    }
  }

  function updateScopeLabels() {
    if (!localSourceLabel) return;
    localSourceLabel.textContent = scope === 'user'
      ? 'Installed on this machine (not shareable)'
      : 'Local skill inside this project';
  }

  function applyScope(next) {
    scope = next;
    const radio = next === 'user' ? userScope : projectScope;
    if (radio && !radio.checked) radio.checked = true;
    updateScopeLabels();
  }

  async function switchScope(next) {
    if (next === scope) return;
    if (dirty && !window.confirm('Discard the unsaved changes in this scope?')) {
      applyScope(scope);
      return;
    }
    closeAddForm();
    lockScope(true);
    // The scope only changes once its draft has loaded, so a failed load can
    // never leave one file's draft to be saved into the other.
    await loadState(next);
    applyScope(scope);
    lockScope(false);
  }

  function lockScope(locked) {
    projectScope.disabled = locked;
    userScope.disabled = locked;
    saveButton.disabled = locked || !dirty || saving;
  }

  async function loadState(target = scope) {
    setStatus('Loading…');
    try {
      const response = await fetch('/api/state', {
        headers: { 'X-Bricks-Token': token },
        cache: 'no-store',
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        showErrors(payload && Array.isArray(payload.errors) ? payload.errors : [`Could not load the editor state (${response.status}).`]);
        setStatus('Not connected.');
        return;
      }

      state = payload;
      scope = target;
      draft = normalizeDraft(scope === 'user' ? payload.personal : payload.project);
      dirty = false;
      updateSave();
      showErrors(Array.isArray(payload.errors) ? payload.errors : []);
      fillSelect(addPhase, PHASES, PHASE_LABELS);
      fillSelect(addMoment, MOMENTS, MOMENT_LABELS);
      updateScopeLabels();
      renderBoard();
      renderInstalled();
      setStatus(
        Array.isArray(payload.errors) && payload.errors.length > 0
          ? 'A bricks file has errors. Fix it before saving.'
          : scope === 'user'
            ? 'Loaded all my projects.'
            : 'Loaded this project.',
      );
    } catch {
      showErrors(['Could not reach the editor server. Is scripts/editor.mjs still running?']);
      setStatus('Not connected.');
    }
  }

  async function save() {
    if (saving) return;
    saving = true;
    lockScope(true);
    // Cleared before the request so an edit made while saving stays dirty.
    dirty = false;
    updateSave();
    showErrors([]);
    setStatus('Saving…');

    try {
      const response = await fetch('/api/bricks', {
        method: 'PUT',
        headers: {
          'X-Bricks-Token': token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ scope, bricks: projectForSave(draft) }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        dirty = true;
        showErrors(payload && Array.isArray(payload.errors) ? payload.errors : [`Save failed (${response.status}).`]);
        setStatus('Save failed. Nothing was written.');
        return;
      }
      setStatus(dirty ? 'Saved. Newer changes are not saved yet.' : 'Saved.');
    } catch {
      dirty = true;
      showErrors(['Could not reach the editor server. Nothing was written.']);
      setStatus('Save failed. Nothing was written.');
    } finally {
      saving = false;
      lockScope(false);
    }
  }

  window.addEventListener('beforeunload', (event) => {
    if (dirty || saving) event.preventDefault();
  });

  saveButton.addEventListener('click', () => {
    save();
  });

  projectScope.addEventListener('change', () => {
    if (projectScope.checked) switchScope('project');
  });

  userScope.addEventListener('change', () => {
    if (userScope.checked) switchScope('user');
  });

  searchInput.addEventListener('input', () => {
    renderInstalled();
  });

  for (const radio of [knownRadio, urlRadio, localRadio]) {
    radio.addEventListener('change', updateSourceFields);
  }

  cancelButton.addEventListener('click', closeAddForm);

  addForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!pendingSkill) return;

    const kind = addForm.querySelector('input[name="source-kind"]:checked');
    let source;
    if (kind && kind.value === 'known' && knownSource) {
      source = { ...knownSource.source };
    } else if (kind && kind.value === 'local') {
      source = { local: true };
    } else {
      source = { url: addUrl.value, install: addInstall.value };
    }

    const result = addBrick(
      draft,
      {
        skill: pendingSkill,
        phase: addPhase.value,
        moment: addMoment.value,
        mandatory: addMandatory.checked,
        when: addWhen.value,
        source,
      },
      // Every shipped id stays reserved, including those the personal file hides.
      { bricks: [...(state?.defaults?.bricks ?? []), ...baseDefaults().bricks] },
      { idPrefix: scope === 'user' ? 'my-' : '' },
    );

    if (result.errors.length > 0) {
      showAddErrors(result.errors);
      return;
    }

    const addedSkill = pendingSkill;
    closeAddForm();
    markDirty(`Added ${addedSkill}. Press Save to keep it.`);
    renderBoard(result.id);
    focusCard(result.id, 'summary');
  });

  if (!token) {
    showErrors(['Missing access token: open the full URL printed by node skills/software-factory/scripts/editor.mjs, including the part after #.']);
    setStatus('Not connected.');
    return;
  }

  loadState();
}

if (typeof document !== 'undefined') {
  startPage();
}
