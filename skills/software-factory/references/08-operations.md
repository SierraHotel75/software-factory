# Phase: Operations

## When to read
After the release, to set up monitoring and support, and whenever the user returns with feedback or an incident.

## Steps

- **S19 Monitoring, alerts, support, feedback.** Watch uptime, errors, latency, disk, backups and spend. Send each alert to a real destination with a threshold and an owner. Open a support channel, capture feedback, set log retention and keep sensitive data out of logs. In S, skipped by default unless a trigger such as public opening makes it mandatory.
- **S20 Scale-up (indexes, cache, queues, replicas, capacity).** L only. Measure before optimizing, then add indexes, cache, queues or replicas where the measurement points. Record the capacity headroom. S and M record the step as skipped by default, with the reason.

## Bricks

Resolve the phase bricks first: `node <skillDir>/scripts/bricks.mjs <projectDir> operations`. Read `bricks` and `errors`; if the command reports errors, show them, use the bricks it prints and never rewrite `docs/bricks.json`.

- No brick is mandatory in this phase.
- Optional bricks: `measure` to define success metrics, `langfuse` when the app uses AI, `firecrawl-monitor` to watch web sources, `graphify` to re-read a codebase that has grown. Call one only when its `when` matches, by name; never copy, modify or rename it.
- Any validation a brick asks for comes from the mode: a gate in A, a question in B, a Ruling in C.

## Fallback checklist

With no brick installed, cover:

- What is watched: uptime, errors, latency, disk, backups, spend.
- Where alerts go, at which threshold, and who answers.
- The support channel and how feedback is captured and reviewed.
- Log retention, and proof that logs hold no secrets or personal data they should not.
- Scale: the current limit, the measurement, the change, and the headroom left.

## Expected proof

- The alert configuration and a test alert actually received.
- The support channel, the feedback record and, for scale, the measurements behind each change.

## Gate

- **A:** no stop while setting up. Once it is set up, run the post-release health check: open the live version, check the home page, sign-in, one core action, the logs and the alerts, then record the result.
- **B:** one question at a time, each with a recommendation.
- **C:** decide and record `Ruling Rn : decision — why — cost if wrong`.

After operations are set up and the health check is recorded, stop. Resume from the sheet of the affected phase when the user returns with feedback or an incident. A gate never lifts the guardrails of `SKILL.md`.

## Closing

After the health check is recorded, the run ends: update the map with the final state by calling `floorplan` by name (never copy, modify or rename it), then offer to open it in the final message, in every mode (A, B, C) and at every size. The offer is one or two lines and opens nothing without a yes; on a yes, open the map in an available browser or preview tool the way the `floorplan` skill produces it, give its local path, and never invent its file names or commands. Never publish the map or sign up by e-mail without agreement. On an unattended or cron run, open nothing and give that local path in the final report. If `floorplan` was declined, not installed or failed, make no offer: one line says why there is no map, the step stays `[-] skipped — reason:`, and no map is claimed without checking the file it produced.
