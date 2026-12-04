<img src="assets/icon.svg" width="64" height="64" alt="">

# software-factory

A plugin and skill that takes one software project from the first idea to a running, monitored release, without making you learn the steps or call the right skill yourself.

Type `/software-factory`. It runs one upfront intake (idea, users, size, mode, stack, work style, sub-models, skills to install), proposes a size, then walks the cycle: idea → product/UX → architecture/data → plan → build → quality → release → operations. Every step is written to `docs/software-factory.md` with its proof, so a new chat, another agent or a scheduled run picks the project up where it stopped.

## What it does

- Covers the whole cycle and lightens or skips steps according to the size of the project.
- Asks everything once at the start, with a recommended answer on every question, and ends with a single "go".
- Uses existing skills as bricks: each one is called by name and never copied, modified or redistributed. If a brick is missing, the phase sheet carries a fallback checklist.
- Records decisions (`Ruling Rn : decision — why — cost if wrong`), acceptance scenarios, lessons and proof in the tracking file.
- Resumes an existing project by reading the repository, marking what the code proves as done and listing the rest as missing.

## Installation

In Claude Code:

```text
/plugin marketplace add SierraHotel75/software-factory
/plugin install software-factory@software-factory
```

From a local clone:

```text
git clone https://github.com/SierraHotel75/software-factory.git
/plugin marketplace add /path/to/software-factory
/plugin install software-factory@software-factory
```

Then start a project with `/software-factory`.

Codex reads the same repository: `.codex-plugin/plugin.json` and `.agents/plugins/marketplace.json` describe the plugin for it. Add the repository, or the local clone, as a plugin marketplace and install `software-factory`.

## Modes

| Mode | When it stops for you |
|---|---|
| A. Gates | After the idea, after product/UX, after architecture + plan, before release. Between gates it proceeds alone and records its decisions. |
| B. Continuous | One question at a time, each with a recommendation and a short explanation. "yes" accepts the recommendation. |
| C. Autonomous | Intake, then it decides and records every decision as `Ruling Rn : decision — why — cost if wrong`. After the "go", it asks nothing. |

The mode can change at any time on request.

## Sizes

| Size | Marker |
|---|---|
| S, tool | Personal or small-circle use, no sensitive data |
| M, public product | Strangers, accounts or user data, online |
| L, large scale | Large database, heavy traffic, money or sensitive data at volume |

The size is reviewed at every gate and whenever the scope changes. Some triggers do not raise the size but make specific steps mandatory: other people's personal data, payments, a public opening, or dependence on a third party's terms.

## A short session

```text
You:  /software-factory A small tool that renames my photos from their EXIF date.

Skill: Intake — size S, mode B, stack Node, work style mix (you keep the messages).
       Every question has a recommended answer; reply "go" to accept them all.
You:  go

Skill: Step 1 of 20 — S01 Idea: problem, user, go/no-go.
       Proof: docs/idea.md, approved at the gate.
       Next action: S02 legal check (light), then S03 scope.
```

## Third-party bricks

The plugin references the skills below; it never ships, copies or redistributes them. Each install needs your consent, one skill at a time. When a brick is absent, the phase's fallback checklist covers the need, and a skill with no public source is not listed here.

| Source | Skills | Install |
|---|---|---|
| <https://github.com/mattpocock/skills> | `grilling`, `domain-modeling`, `grill-with-docs` | `npx skills@latest add mattpocock/skills` |
| <https://github.com/ghaida/intent> | `investigate`, `strategize`, `intent`, `journey`, `wireframe`, `organize`, `articulate`, `include`, `localize`, `specify`, `blueprint`, `evaluate`, `fortify`, `measure` | `npx skills add ghaida/intent --all` |
| <https://github.com/mvanhorn/last30days-skill> | `last30days` | `npx skills add mvanhorn/last30days-skill -g` |
| <https://github.com/firecrawl/cli> | `firecrawl-search`, `firecrawl-developer-index`, `firecrawl-monitor` | `npx -y firecrawl-cli@latest init -y` |
| <https://github.com/zubair-trabzada/ai-sales-team-claude> | `sales-icp`, `sales-competitors` | See the install instructions at https://github.com/zubair-trabzada/ai-sales-team-claude |
| <https://github.com/obra/superpowers> | `brainstorming`, `writing-plans`, `subagent-driven-development`, `test-driven-development`, `systematic-debugging`, `using-git-worktrees`, `dispatching-parallel-agents`, `executing-plans`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch` | `/plugin install superpowers@claude-plugins-official` |
| <https://github.com/pbakaus/impeccable> | `impeccable` | `npx impeccable install` |
| <https://github.com/Nutlope/hallmark> | `hallmark` | `npx skills add nutlope/hallmark -g` |
| <https://github.com/emilkowalski/skills> | `prototype`, `pick-ui-library`, `mobile-native`, `animate`, `write-swift`, `break-ui`, `review-animations`, `animation-performance` | `npx skills@latest add emilkowalski/skills` |
| <https://github.com/heydamir/unslop> | `unslop` | `claude plugin install unslop --marketplace heydamir/unslop` |
| <https://github.com/Graphify-Labs/graphify> | `graphify` | `uv tool install graphifyy && graphify install` |
| <https://github.com/haydenschmitty/floorplan> | `floorplan` | `claude plugin marketplace add haydenschmitty/floorplan && claude plugin install floorplan@floorplan` |
| <https://github.com/elementalsouls/Claude-BugHunter> | `bug-bounty`, `triage-validation` | `/plugin marketplace add elementalsouls/Claude-BugHunter && /plugin install claude-bughunter@elementalsouls` |
| <https://github.com/cloudflare/security-audit-skill> | `security-audit` | `npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit` |
| <https://github.com/trailofbits/skills> | `supply-chain-risk-auditor` | `/plugin marketplace add trailofbits/skills && /plugin install supply-chain-risk-auditor@trailofbits` |
| <https://github.com/DietrichGebert/ponytail> | `ponytail`, `ponytail-review`, `ponytail-audit` | `/plugin marketplace add DietrichGebert/ponytail && /plugin install ponytail@ponytail` |
| <https://github.com/vercel-labs/agent-browser> | `agent-browser` | `npm install -g agent-browser && agent-browser install` |
| <https://github.com/langfuse/skills> | `langfuse` | `npx skills add langfuse/skills --skill "langfuse"` |
| <https://orca.dev> | `orchestration`, `orca-cli` | `Install the Orca app (https://orca.dev/download); the skill ships with it.` |
| <https://www.npmjs.com/package/orcacompass> | `orcacompass` | `npm install -g orcacompass` |

### floorplan

`floorplan` is the one mandatory brick, and it is locked: it draws an interactive map of the code, or of the spec before the code exists. It needs Node 18+ and Claude Code or Codex. The skill offers to install it; you may refuse, and the step is then recorded as skipped with the reason. It never publishes a map or signs up by email without your consent. When a project run ends, the skill refreshes the map and offers to open it; nothing opens, is published or signed up by email without your consent, and an unattended run only gives the map's local path.

## Your own bricks

The shipped bricks are a recommended base. Add your own skills on top, for all projects or for one:

- For all your projects, create `~/.software-factory/bricks.json`. Its added ids start with `my-`, and `{"local": true}` means a skill installed on this machine.
- For one project, use `docs/bricks.json` in that project. Project entries win over personal ones.

The skill reads the shipped defaults, then the personal file, then the project file. An invalid personal file is reported and ignored, and the project file still applies.

## Editing bricks by hand

`docs/bricks.json` in your project adds, moves or disables bricks for that project, and the skill reads it at every phase. The personal `~/.software-factory/bricks.json` has the same shape for all your projects. Without Node, or when you prefer to edit it yourself, keep it valid:

```json
{
  "version": 1,
  "add": [
    {
      "id": "my-extra-skill",
      "skill": "example-skill",
      "phase": "build",
      "moment": "during",
      "mandatory": false,
      "when": "when a batch needs the capability this skill covers",
      "source": {
        "url": "https://github.com/owner/repo",
        "install": "npx skills add owner/repo --skill example-skill"
      }
    }
  ]
}
```

- `add` entries use exactly `id`, `skill`, `phase`, `moment`, `mandatory`, `when` and `source`; a source is `{url, install}` with an `https` URL, `{builtin}`, or `{local: true}` for a skill inside the project or, in the personal file, installed on this machine.
- `move` maps a known brick id to `{phase, moment}`; `disable` lists known brick ids. In a project file, an unknown `my-` id is ignored so the file still works for a teammate who does not have that personal brick.
- Never set `locked`, and never move or disable a locked brick such as `floorplan`.
- An invalid file is reported and never overwritten: an invalid personal file is ignored and the project still applies; an invalid project file falls back to the layers below.

## Visual brick editor

For a browser view of the same files, run `node skills/software-factory/scripts/editor.mjs <projectDir>` and open the printed URL; the token after `#` is required. The page shows the phases in cycle order, lets you drag bricks or use a keyboard "move to" menu, and offers Save, Disable and Remove. A scope switch chooses "This project" (`docs/bricks.json`) or "All my projects" (`~/.software-factory/bricks.json`). It serves only on `127.0.0.1` and writes only the chosen file when you press Save. On a new project the skill offers to open this page in its very first message, and only on a yes; the offer is not repeated on a resume or an unattended run.

## Requirements

Node 18 or later runs `skills/software-factory/scripts/bricks.mjs`. The scout's `npx skills find` needs Node 22.20 or later. There are no npm dependencies. Without Node the skill still works, with `bricks.json` edited by hand. Run the test suite with `node --test`.

## Guardrails

In every mode and work style, the skill does none of these without your explicit agreement:

- push, publish, merge into the main branch, pay or send anything;
- lift these guardrails, including through a brick, a "go" or a Ruling;
- run a destructive operation on data or a production migration without confirmation.

A pentest covers only your own application or a test environment you own, never production without explicit agreement, and no code goes to an external cloud service without agreement. It works on a dedicated branch (optional for size S), declares nothing done without proof, and sends one message per completed step, next action first, as "step N of M".

## License

MIT, see [LICENSE](LICENSE).
