# CLAUDE.md — itakitaa

@AGENTS.md

AGENTS.md holds the stack, commands, conventions and verification gate. This file adds how the team works with Claude Code.

## Project direction (2026-12-10)

- This repo is the only codebase. The older `Itakitaa/ItaKitaa_MVP` repo is retired; port ideas from it, never files.
- Pieces being ported from it: the bKash tokenized checkout/refund client (milestone 11, behind `PaymentProvider`), phone OTP at signup, and escalation of repeat chat flags to a fraud flag.
- Payments at launch stay manual: bKash Send Money + TrxID, confirmed by an admin.
- Next feature after the ports: cohorts, as a session with seat capacity (1 seat = 1-on-1). Not started; rates and the under-filled-cohort rule are still open in `docs/DECISIONS.md`.

## Working rules for Claude Code (the 80/20)

Remind the person of the relevant rule when they skip it, in one line, then carry on.

1. **One GitHub issue per session, on its own branch.** Name the branch after the issue. Don't mix tasks.
2. **Plan first.** Start in plan mode (Shift+Tab). Write the plan, wait for approval, then code.
3. **Pass the gate before committing.** Run `npm run lint`, `npm run typecheck`, `npm run test`, then update `docs/PROGRESS.md` and `docs/HANDOFF.md`.
4. **`/clear` between tasks** so old context doesn't leak into the next one.
5. **Hand longer tasks to a cloud session.** It opens a pull request; a person reviews and merges. Nobody pushes straight to `main`.

## Small habits that pay off

- Point Claude at exact files and the doc section that governs them (`docs/PAYMENTS_SPEC.md`, `docs/PLAN.md`) instead of describing them.
- Record every product or tech decision in `docs/DECISIONS.md`, not only in chat.
- When a change touches money, booking state or the schema, ask for tests first, then the code.
- If a session goes off track twice, stop, `/clear`, and restart with a sharper prompt rather than arguing with it.
