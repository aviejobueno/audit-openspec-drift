# Multiplatform installation draft

This document describes unreleased work in progress. It does not replace the versioned release guides. Do not use the commands below to install v1.0.1: that release does not contain this installer. Substitute `RELEASE_TAG` with the exact tag of a future release only after it has been published and verified.

The cross-platform installer requires Node.js and the exact skill release. Run it from a downloaded release with one of these agent values.

## Obtain a supported release

Consult [VERSIONS.md](VERSIONS.md) and choose a supported tag; do not install an obsolete release. Once the multiplatform release has been verified and published, replace `RELEASE_TAG` below with its exact tag and run the following from the directory in which you keep tool downloads:

```sh
git clone --branch RELEASE_TAG --single-branch https://github.com/aviejobueno/audit-openspec-drift.git audit-openspec-drift-release
cd audit-openspec-drift-release
```

Git checks out the selected tag in detached HEAD state. This is expected: the checkout represents a fixed release. Keep your application in its own directory. Verify `node --version`, `python --version` on Windows or `python3 --version` on macOS/Linux, and `openspec --version`; the selected project must use OpenSpec 2.3.0. Python 3 is required for .NET TRX observations. Agent-specific access and the project's approved test tools are additional prerequisites.

| Agent | Project skill path |
| --- | --- |
| GitHub Copilot | `.github/skills/audit-openspec-drift/` |
| Codex | `.agents/skills/audit-openspec-drift/` |
| Claude Code | `.claude/skills/audit-openspec-drift/` |

```text
node Install-Skill.mjs --project "PROJECT_PATH" --release RELEASE_TAG --agent copilot
node Install-Skill.mjs --project "PROJECT_PATH" --release RELEASE_TAG --agent codex
node Install-Skill.mjs --project "PROJECT_PATH" --release RELEASE_TAG --agent claude
```

Replace `PROJECT_PATH` with the project root. Add `--dry-run` to preview or `--update` to replace an installed skill. The selected version must match the source metadata. A Git checkout must match its release tag and have clean managed source files. Restart the agent or open a fresh session after installation.

Historical audits require OpenSpec 2.3.0 and Node.js. The TRX reader additionally requires Python 3 on PATH. Running the project's existing tests requires that project's test runner and dependencies. Windows, macOS and Linux support remains under validation.

## Agent setup and validation

- **Codex** discovers project skills in `.agents/skills/`. Start a new session and explicitly mention `$audit-openspec-drift`. The account must have a model supported by the installed Codex CLI. Verify the configured model and account before running the audit.
- **Claude Code** discovers project skills in `.claude/skills/`. Run `claude auth status` to check authentication. When needed, run `claude auth login` and complete the sign-in using an account authorized for the project. Restart Claude Code and invoke `/audit-openspec-drift`.
- **GitHub Copilot** can discover project skills in `.github/skills/`. In VS Code, install and enable the GitHub Copilot extension, sign in with an authorized account, open the target project and choose Agent mode in Copilot Chat. Start a new chat and select `/audit-openspec-drift`.

Agent discovery, account access, terminal approvals and the model's interpretation must be validated in an actual session. A successful file-copy test alone does not demonstrate an audit.

## Historical audit: intended workflow

1. Open a project containing its current specifications under `openspec/specs/` and its implementation. Use an account and environment approved to process the project's contents. An agent's model service may process information outside the local machine.
2. Verify that OpenSpec 2.3.0, Node.js, Python 3 and the project's test tools are available. Install the same verified release in the directory for the chosen agent. Restart the agent so it discovers the skill.
3. In an agent session with permission to read the project and run approved commands, request a complete historical audit. For example: “Use the audit-openspec-drift skill to audit every requirement and scenario under openspec/specs/ against the implemented behavior. Create and run the historical batches, run the approved tests, record evidence and distinguish confirmed drift from missing evidence. Save the reports in .audit-openspec-runs/.”
4. Review the inventory and the resulting findings with the product and engineering teams. A code reference alone does not prove a behavior; missing or inadequate tests need an explicit evidence-gap outcome. Do not automatically rewrite a specification to match the code without deciding which behavior is correct.
5. If interrupted, start a new session in the same project and ask the agent to resume the existing run by its run ID. Preserve the run directory and use the same project revision. Review the final report and unresolved batches before considering the audit complete.

These are intended steps, not a claim that the unreleased implementation has passed an end-to-end audit on every agent and operating system. The agent may ask for command approval; approve only commands permitted by the project's policies.

## Checking and resuming a run

From the project root, choose the skill path for the agent you installed. The examples below use Codex; replace `.agents` with `.github` for Copilot or `.claude` for Claude Code. Replace `baseline-01` with the actual run ID.

PowerShell:

```powershell
$Controller = Join-Path (Get-Location) '.agents/skills/audit-openspec-drift/scripts/audit.mjs'
node $Controller status --id baseline-01
node $Controller resume --id baseline-01
```

macOS or Linux shell:

```sh
CONTROLLER="$PWD/.agents/skills/audit-openspec-drift/scripts/audit.mjs"
node "$CONTROLLER" status --id baseline-01
node "$CONTROLLER" resume --id baseline-01
```

`status` reports progress without advancing it. `resume` returns the next task; a human or agent must still review and submit that task. It does not carry out the review by itself. Use `summary.md`, `coverage.md` and `remediation.md` under `.audit-openspec-runs/<run-id>/` to understand the result, and distinguish completed classification from demonstrated compliance.

## Files involved

The installer copies the skill entry point `SKILL.md`, the `references/` instructions and the controller scripts under `scripts/` into the chosen agent folder. `audit.mjs` coordinates the audit, `plan.mjs` inventories specifications, `behavior.mjs` handles test observations, `read_trx.py` reads .NET test results and `reports.mjs` renders reports. The run directory contains the plan, saved batch results, evidence and Markdown reports; it stays in the audited project and can contain sensitive information. Follow your organization's storage and retention rules.

References: [Claude Code authentication](https://code.claude.com/docs/en/authentication), [VS Code agent skills](https://code.visualstudio.com/docs/agent-customization/agent-skills), [Codex skills](https://developers.openai.com/codex/skills/).
