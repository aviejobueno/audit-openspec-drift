# OpenSpec Drift Audit

[Español](README-es.md) · [English guide](audit-openspec-drift-guide-en.md) · [Guía en español](audit-openspec-drift-guide-es.md)

Find discrepancies between the product behavior agreed in Git-tracked OpenSpec specifications and its implementation. The skill guides an AI coding agent through every tracked requirement and scenario, reviews existing code and tests, captures approved test results, and produces evidence-based findings for Product, Engineering and QA.

<!-- release-status:start -->
**Latest supported release on main — [v1.2.0](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.2.0)** · [Download ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.2.0.zip) · [All versions and their documentation](VERSIONS.md)

Viewing a tagged snapshot? Check the [live version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) for the latest supported release and any obsolete versions.
<!-- release-status:end -->

<!-- obsolete-notices:start -->
Currently supported releases: **v1.2.0**.

> [!WARNING]
> Obsolete releases. Check the [live version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).
> - **v1.1.2 is obsolete.** Recommended release: **v1.2.0**. Recorded reason: Superseded by v1.2.0 with branch, commit and tracked-file recovery checks.
> - **v1.1.1 is obsolete.** Recommended release: **v1.2.0**. Recorded reason: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.1.0 is obsolete.** Recommended release: **v1.2.0**. Recorded reason: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.0.1 is obsolete.** Recommended release: **v1.2.0**. Recorded reason: Superseded by v1.1.0 with cross-platform installation and Python TRX processing.
> - **v1.0.0 is obsolete.** Recommended release: **v1.2.0**. Recorded reason: Superseded by v1.0.1, which fixes Windows path resolution when comparing the project root with the OpenSpec root.
<!-- obsolete-notices:end -->

## What v1.2.0 does

The audit starts only at the Git repository root, on an attached branch and commit, with no tracked or staged changes. It records that branch and commit and backs up the supported tracked files. It checks the baseline before tests and batches, restores tracked modifications or deletions after executions, and verifies it again when saving batches. Interrupted executions leave a recovery marker so recovery can be attempted before continuing.

A test that changes tracked files is inconclusive: restoring the files does not make that test result valid. Changed content is retained under the run's `recovery/` directory. Branch, commit or index changes, damaged backups and unverifiable restoration stop the audit; the controller does not switch branches or reset the index.

**This is recovery after execution, not write prevention or a sandbox.** A file may change temporarily. Untracked and ignored files, databases, services and files outside the tracked baseline are not restored. Reserve the local checkout for the audit: do not edit it concurrently. A remote `origin/main` update alone does not affect the local baseline.

## Read the walkthrough

| I need to… | English | Español |
| --- | --- | --- |
| Understand the purpose and results | [Before starting](audit-openspec-drift-guide-en.md#understand-the-result-before-you-start) | [Antes de empezar](audit-openspec-drift-guide-es.md#entiende-el-resultado-antes-de-empezar) |
| Install or update for any agent | [Installation](audit-openspec-drift-guide-en.md#3-install-or-update-the-skill) | [Instalación](audit-openspec-drift-guide-es.md#3-instala-o-actualiza-la-skill) |
| Prepare the clean branch and commit | [Audit baseline](audit-openspec-drift-guide-en.md#4-establish-the-audit-scope-and-baseline) | [Referencia de auditoría](audit-openspec-drift-guide-es.md#4-fija-el-alcance-y-la-referencia-de-la-auditoría) |
| Copy the full audit prompt | [Prompt and agents](audit-openspec-drift-guide-en.md#5-start-the-agent-and-request-the-audit) | [Prompt y agentes](audit-openspec-drift-guide-es.md#5-inicia-el-agente-y-solicita-la-auditoría) |
| Resume an interrupted audit | [Recovery](audit-openspec-drift-guide-en.md#7-resume-an-interrupted-audit) | [Recuperación](audit-openspec-drift-guide-es.md#7-reanuda-una-auditoría-interrumpida) |
| Check completion and read findings | [Reports](audit-openspec-drift-guide-en.md#8-confirm-completion-and-read-the-reports) | [Informes](audit-openspec-drift-guide-es.md#8-confirma-la-finalización-y-lee-los-informes) |

## Requirements and installation

Use OpenSpec **2.3.0**, Git, Node.js **22.20.0 or later**, and an approved GitHub Copilot, Codex or Claude Code environment. Python 3 is needed for .NET VSTest TRX results. Test execution requires the project's installed dependencies and an approved local test target. Source access by the AI must comply with your organization's policies.

Open PowerShell at the application root. The following installs a specific release outside the application. If `$Source` already exists, use a new path or inspect the existing checkout before proceeding.

```powershell
$Project = (Get-Location).Path
$Release = 'v1.2.0'
$Source = Join-Path $env:TEMP 'audit-openspec-drift-v1.2.0'
git clone --branch $Release --single-branch https://github.com/aviejobueno/audit-openspec-drift.git $Source
if ($LASTEXITCODE -ne 0) { throw 'Could not clone the selected release.' }
$Agent = 'copilot'  # copilot, codex or claude
node (Join-Path $Source 'Install-Skill.mjs') --project $Project --release $Release --agent $Agent --update --dry-run
if ($LASTEXITCODE -ne 0) { throw 'The preview failed.' }
```

Check the displayed destination, then install:

```powershell
node (Join-Path $Source 'Install-Skill.mjs') --project $Project --release $Release --agent $Agent --update
if ($LASTEXITCODE -ne 0) { throw 'Installation failed.' }
```

Use `.github/skills/audit-openspec-drift/` for Copilot, `.agents/skills/audit-openspec-drift/` for Codex and `.claude/skills/audit-openspec-drift/` for Claude Code. The installer selects the folder from `--agent`. macOS/Linux instructions and verification commands are in the guides. Installation and updates deliberately replace the nine managed skill files; complete that step before recording the clean audit baseline.

## Run and interpret an audit

Start a fresh session in the project root and invoke the skill: `/audit-openspec-drift` for Copilot or Claude Code, `$audit-openspec-drift` in Codex chat. Use the complete prompt linked above and a new run ID such as `baseline-01`. The agent reviews batches, uses `observe` for approved tests and saves the final cross-capability review. Do not have agents work concurrently on the same run.

Reports and backups stay under `.audit-openspec-runs/<run-id>/`, which must remain untracked and ignored by Git. The controller creates an internal ignore rule and rejects tracked audit artifacts. The folder can contain confidential source and evidence; apply your organization's storage and retention rules.

Start with `summary.md`, use `coverage.md` for each requirement and scenario, and read `remediation.md` for proposed actions. `batches/` holds detailed reviews, `evidence/` captured executions and `tracked-baseline/` the recovery copies. A completed audit may still have missing evidence or decisions. It does not automatically implement product fixes.

**Completion requires both reviewed batches and a verified tracked baseline.** Check matching reviewed totals, no `nextBatch`, `baselineCheckPending: false` and `batches/final-review.md`. Verify the original branch and commit and a clean tracked Git status using the guide's final commands. Do not infer completion from an agent message alone.

## Scope and limitations

- Only tracked specifications are included; excluded untracked specs are reported as a coverage limitation.
- Separate OpenSpec stores, submodules, tracked symbolic links and special Git index flags are rejected when safe restoration cannot be established.
- Test runners cover .NET VSTest, compatible Angular CLI/Vitest workspaces and direct Vitest. Unsupported runners or missing assertions leave evidence gaps.
- The restoration/installation matrix passed Windows, macOS and Linux checks before release. A synthetic historical audit was completed with Codex. Interactive end-to-end testing with Copilot and Claude Code remains pending.
- No snapshot can reverse network operations or changes to external data. Only trusted, approved tests with synthetic data should run; never production or real Azure operations.

## Repository map

The [English guide](audit-openspec-drift-guide-en.md#repository-files) and [Spanish guide](audit-openspec-drift-guide-es.md#archivos-del-repositorio) explain every source group. The skill entry point is [SKILL.md](.github/skills/audit-openspec-drift/SKILL.md); [historical.md](.github/skills/audit-openspec-drift/references/historical.md) describes the saved batch protocol and [baseline.mjs](.github/skills/audit-openspec-drift/scripts/baseline.mjs) implements tracked-file backup and recovery. Installers copy nine managed files, while repository tests and release tools remain in this repository.

## Release versioning

The current skill release is **v1.2.0**. Always select an exact supported tag from [VERSIONS.md](VERSIONS.md). `main` contains current development documentation; each immutable tag preserves its own documents. Existing tags are never moved or rewritten. OpenSpec 2.3.0, skill v1.2.0 and the audit ID `baseline-01` are separate identifiers.

Versions follow `MAJOR.MINOR.PATCH`: major changes increase the first number, functional improvements the middle number, and bug fixes the last. [RELEASING.md](RELEASING.md) explains publication and declaring a release obsolete. [releases.json](releases.json) is the catalogue source. Obsolete versions lose catalogue download links while their tags and documentation are retained. The live catalogue is authoritative when reading an older snapshot.
