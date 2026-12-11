# Claude Code skills

Vetted copies of public skills (D057 in `docs/DECISIONS.md`). Claude Code loads every folder here as a project skill.

| Skill | Source | Licence | How it runs |
|---|---|---|---|
| `impeccable` | github.com/pbakaus/impeccable | Apache 2.0 | Design work: `/impeccable audit`, `polish`, `critique` and others. No auto hooks. The launcher downloads its checksum-verified engine from GitHub releases on first use; telemetry is off via `.impeccable/config.json`. |
| `ponytail` | github.com/dietrichgebert/ponytail | MIT | Smallest complete change. Auto on coding tasks, or `/ponytail lite\|full\|ultra`. |
| `i-have-adhd` | github.com/ayghri/i-have-adhd | MIT | Manual only: `/i-have-adhd`, off with "stop adhd mode". |
| `unslop` | github.com/michael-denyer/pstack-claude (pstack by Lauren Tan) | MIT | Cuts AI tells from prose and UI copy. |
| `caveman` | github.com/JuliusBrussee/caveman | Apache 2.0 | Terse replies on request: `/caveman`, off with "normal mode". Never applies to code, commits, docs or PRs. |
| `grilling`, `grill-me` | github.com/mattpocock/skills | MIT | Stress-test a plan with rounds of questions. |
| `handoff` | github.com/mattpocock/skills | MIT | Manual: `/handoff` writes a summary for the next session. |

To update one, copy the upstream folder over it and re-read the diff for hooks, scripts and network calls before merging.
