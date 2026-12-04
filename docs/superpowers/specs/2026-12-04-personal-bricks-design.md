# Personal bricks — design (approved 2026-12-04)

## Intent
The shipped bricks are a recommended base. Each user brings their own skills and keeps them across all projects.

## Approaches
- A. Personal file layered between defaults and project (chosen): one setting, applies everywhere, project stays shareable.
- B. Editing the shipped `bricks.json`: lost on every plugin update.
- C. Copying `docs/bricks.json` into each project: manual, drifts.

## File and layering
- File: `<home>/.software-factory/bricks.json`, same shape as a project file (`version`, `add`, `move`, `disable`).
- Order: defaults, then personal, then project. The project wins.
- Personal `add` ids must start with `my-`. Default ids never do (tested).
- Personal `add` may use `{ "local": true }`: a skill installed on this machine, no public address. In a project file `local` keeps its current meaning (skill inside the project).
- Locked bricks cannot be moved or disabled by either file.
- A project may move or disable a personal brick. A project `move`/`disable` of an unknown `my-` id is ignored, not an error, so a shared project file still works for a teammate without that brick. Other unknown ids stay errors.
- A project `add` with the same id as a personal brick replaces it.
- A project `disable` or `move` of a default that the personal file already disabled stays valid.
- Known limit: a project cannot re-enable a brick disabled in the personal file.

## Errors
- Missing personal file: nothing changes.
- Invalid personal file: report its errors, ignore the whole personal layer, still apply the project file. Never rewrite it.

## Code interface
- `loadBricks(skillDir, projectDir, { userDir })`, `userDir` defaults to `path.join(os.homedir(), '.software-factory')`. Tests always pass a temp `userDir` (or a temp HOME/USERPROFILE for child processes) and never read or write the real one.
- CLI output and exit code unchanged in shape; errors name the file at fault.

## Editor
- A visible scope switch, "This project" (default) / "All my projects". It selects which file is loaded and saved. (A switch rather than a question at save time: a draft built on one file is never written into the other.)
- Switching with unsaved changes must not silently lose them.
- Scope "All my projects": base = defaults, file = personal; added bricks get the `my-` prefix; the "local" source is labelled as installed on this machine.
- Scope "This project": base = defaults plus the personal layer; behaviour otherwise as today. Saving preserves existing entries that refer to bricks hidden or absent on this machine.
- Server: scope is `project` or `user`, anything else is rejected; no path ever comes from the request. Same Host, token, Origin, content type and size checks. It writes only `<projectDir>/docs/bricks.json` or `<userDir>/bricks.json`, with the same symlink refusal (file and its directory), atomic write, and refusal to overwrite an invalid existing file.

## Docs
- `SKILL.md` (under 150 lines): resolution order, personal file, the agent edits the personal file only when the user asks, and says at the start of a run when personal changes apply (including a disabled mandatory brick). Guardrail text about what the editor writes is updated.
- `README.md` and `README.fr.md`: the shipped bricks are a recommended base; how to add your own skill for all projects or one project.
- Plugin version 0.1.0 to 0.2.0 everywhere it is declared.

## Non-goals
Sharing or syncing personal bricks, a re-enable key, importing skills, installing anything.
