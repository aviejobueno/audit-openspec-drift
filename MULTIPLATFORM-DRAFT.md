# Multiplatform installation draft

This document describes work in progress. It does not replace the versioned release guides.

The cross-platform installer requires Node.js and the exact skill release. Run it from a downloaded release with one of these agent values.

| Agent | Project skill path |
| --- | --- |
| GitHub Copilot | `.github/skills/audit-openspec-drift/` |
| Codex | `.agents/skills/audit-openspec-drift/` |
| Claude Code | `.claude/skills/audit-openspec-drift/` |

```text
node Install-Skill.mjs --project PROJECT_PATH --release v1.0.1 --agent copilot
node Install-Skill.mjs --project PROJECT_PATH --release v1.0.1 --agent codex
node Install-Skill.mjs --project PROJECT_PATH --release v1.0.1 --agent claude
```

Replace `PROJECT_PATH` with the project root. Add `--dry-run` to preview or `--update` to replace an installed skill. The selected version must match the source metadata. A Git checkout must match its release tag and have clean managed source files. Restart the agent or open a fresh session after installation.

Historical audits require OpenSpec 2.3.0 and Node.js. The TRX reader additionally requires Python 3 on PATH. Running the project's existing tests requires that project's test runner and dependencies. Windows, macOS and Linux support remains under validation.
