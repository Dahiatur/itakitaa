# Claude Code skills

Vetted copies of public skills (D057, D058 in `docs/DECISIONS.md`). Claude Code loads every folder here as a project skill, and `.claude/agents` holds the subagents pstack and Caveman use. No hooks are installed: nothing here runs on its own at session start, after edits, or at the end of a turn.

| Source | Skills | Licence |
|---|---|---|
| github.com/mattpocock/skills | 40, including grilling, handoff, to-spec, triage, prototype, domain-modeling. `code-review` is renamed `matt-code-review` so it doesn't shadow the built-in `/code-review`. | MIT |
| github.com/michael-denyer/pstack-claude (pstack by Lauren Tan, same skills as cursor/plugins pstack) | 69, including poteto-mode, the principle-* skills, unslop, deslop, architect, swarm. `tdd` and `teach` are renamed `pstack-tdd` and `pstack-teach` because Matt Pocock's set uses those names. | MIT |
| github.com/JuliusBrussee/caveman | 27 caveman skills | Apache 2.0 |
| github.com/dietrichgebert/ponytail | ponytail, -review, -audit, -debt, -gain, -help | MIT |
| github.com/ComposioHQ/awesome-claude-skills | 26 top-level skills | per folder |
| github.com/pbakaus/impeccable | impeccable (telemetry off in `.impeccable/config.json`) | Apache 2.0 |
| github.com/leonxlnx/taste-skill | taste-skill | see its LICENSE |
| github.com/VoltAgent/awesome-design-md | `design-md`: 134 brand DESIGN.md files in one skill | MIT |
| github.com/vercel-labs/skills | find-skills | MIT |
| github.com/ayghri/i-have-adhd | i-have-adhd (manual `/i-have-adhd`) | MIT |

Superpowers is not vendored here because it is installed on the account as a plugin.

Some scripts reach the network when you run their skill: Impeccable downloads its checksum-verified engine from GitHub releases, taste-skill fetches fonts, icons and stock photos, caveman-compress sends the file you ask it to compress to the Anthropic API or a local model, and video-downloader installs yt-dlp.

`.claude` is excluded from ESLint, TypeScript and Tailwind's source scan.

To update one, copy the upstream folder over it and re-read the diff for hooks, scripts and network calls before merging.
