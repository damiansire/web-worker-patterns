# Copilot instructions

Read `AGENTS.md` first (golden rule, gates, commits and pull requests), then `CLAUDE.md` (code
conventions). In short: `core/` never imports from `themes/`, worker logic lives in
`core/domain/workers/`, templates go inside the component file, styles are SCSS, and there is no em
dash (U+2014) anywhere: CI fails if there is one.

For Angular itself, follow `node_modules/@angular/core/resources/best-practices.md`: it comes with
the installed version. Where it disagrees with this repo, this repo wins.
