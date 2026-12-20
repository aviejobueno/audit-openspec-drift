# OpenSpec Drift Audit

A [GitHub Copilot agent skill](.github/skills/audit-openspec-drift/SKILL.md) for comparing OpenSpec requirements with application behavior and test evidence. Audit every current capability in resumable batches or review the impact of a single change before archiving it.

**Windows · PowerShell 7 · GitHub Copilot · OpenSpec 2.3.0**

[Install the skill](#install-the-skill) · [Run an audit](#run-an-audit) · [Configure OpenSpec](#configure-openspec) · [Recover a run](#recover-a-run)

**Step-by-step guides** · [English](audit-openspec-drift-guide-en.md) · [Español](audit-openspec-drift-guide-es.md)

## What the skill checks

- Traces requirements and scenarios to implementation paths, test assertions, and observed results.
- Reviews public behavior for missing requirements and distinguishes approved changes from suspected regressions.
- Records evidence gaps separately from confirmed discrepancies. A completed review can still have unverified scenarios.
- Saves historical reviews as local Markdown reports with prioritized remediation actions. A focused review returns its findings in chat.

The skill leaves product code, specifications, and archived changes untouched. GitHub Copilot performs the review. The included Node.js controller inventories specs, validates batch submissions, and saves progress.

## Install the skill

Use **PowerShell 7** on Windows. You'll need Git, GitHub Copilot in VS Code with agent skills enabled, Node.js, and the OpenSpec CLI on your `PATH`. The audit controller requires **OpenSpec 2.3.0**. Its npm distribution requires Node.js 22.20.0 or later.

### 1. Prepare the target project

Open PowerShell at the root of the application repository you want to audit.

```powershell
$Project = (Get-Location).Path
node --version
openspec --version
```

If the pinned CLI is missing, install it in your active Node environment.

```powershell
npm.cmd install --global '@fission-ai/openspec@2.3.0'
```

For an **existing OpenSpec project**, keep your configuration and continue to step 2. For a new project, initialize the project-scoped OpenSpec workflows for GitHub Copilot first.

```powershell
openspec init --scope project --tools github-copilot --no-copilot-cloud
```

The historical audit needs current specifications under `openspec/specs/` or a configured OpenSpec store.

### 2. Install from GitHub

Keep the skill source checkout outside your application. These commands create a separate checkout under your Windows user profile and install only the skill files into the target project.

```powershell
$Source = Join-Path $HOME 'src\audit-openspec-drift'
git clone https://github.com/aviejobueno/audit-openspec-drift.git $Source
& (Join-Path $Source 'Install-Skill.ps1') -ProjectPath $Project
```

The [installer](Install-Skill.ps1) copies the skill to `.github\skills\audit-openspec-drift\`. Your application keeps its own Git remote, OpenSpec configuration, and requirements. Use `-WhatIf` to preview the operation. For a manual installation, copy the complete [skill folder](.github/skills/audit-openspec-drift/) into the target's `.github\skills\` directory.

Open the target project in VS Code. In Copilot Chat, type `/` and select `audit-openspec-drift`. If the skill is missing, verify that `.github\skills\audit-openspec-drift\SKILL.md` exists and reload the VS Code window. See [GitHub Copilot project skills](https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills) and [VS Code skill discovery](https://code.visualstudio.com/docs/agent-customization/agent-skills).

### 3. Check the workspace

Run these commands from the target project's root before starting a historical audit.

```powershell
openspec context --json
openspec list --specs --json
openspec validate --all --strict --json
```

Check the resolved root and the list of capabilities. Investigate unexpected omissions. Structural validation alone cannot establish that the application behaves as specified.

## Run an audit

Use the following instructions in **GitHub Copilot Chat** in agent mode. Start from a stable revision and choose a distinct run ID for each baseline.

```text
/audit-openspec-drift Run a full historical audit with ID baseline-01.
Review every current capability in batches of up to eight entries.
Use permitted local tests, save the English Markdown reports after each batch,
and continue through the final cross-capability review.
```

| Task | Copilot Chat instruction |
| --- | --- |
| Check progress | `/audit-openspec-drift Show the status of baseline-01 without processing another batch.` |
| Resume after an interruption | `/audit-openspec-drift Resume baseline-01 from disk and continue through the final review.` |
| Review one pull request | `/audit-openspec-drift Review the current pull request against its base and report affected requirements in chat.` |
| Inspect a migration | `/audit-openspec-drift Compare the available OpenSpec inventories before and after the migration on the same revision.` |

The default batch size is eight entries per capability. The controller splits larger capabilities and schedules a final review. Active changes provide context for work in progress. Archived changes help reconstruct earlier decisions.

## Configure OpenSpec

Historical audits work independently of lifecycle actions. To review a selected change before archiving, merge the `lifecycle` section below into the target project's `openspec/config.yaml` or the selected store's configuration. Preserve existing actions and append the trigger once. If an earlier installation already runs this review under a different action ID, keep the existing registration or rename its action and trigger together to avoid duplicate reviews.

```yaml
lifecycle:
  actions:
    audit-drift:
      title: Audit the selected change
      instructions: |
        Use the audit-openspec-drift skill in change review mode for the selected change.
        Report discrepancies, affected requirements, and missing evidence in chat.
        If the skill is unavailable, state that the review did not run.
        During the review, leave files unchanged and do not sync or archive.
  triggers:
    - on: change.archive.before
      action: audit-drift
      mode: auto
```

Use `auto` to run the check during the agent's archive workflow or `suggest` to ask first. Verify the registration in PowerShell.

```powershell
openspec lifecycle actions --at change.archive.before --json
openspec validate --all --strict --json
openspec list --json
```

Look for `audit-drift` in the returned actions. If an active change exists, inspect its instructions without archiving it.

```powershell
$Change = Read-Host 'Active change ID'
openspec instructions archive --change $Change --json
```

The result should include the action under `lifecycle.before` and have no `lifecycleError`. The hook runs a focused review in chat. Keep mandatory release checks in CI. See [OpenSpec 2.3.0 lifecycle actions](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.3.0).

## Reports and privacy

Historical audit results live in `.audit-openspec-runs\<run-id>\` under the target project. The controller creates a local Git ignore rule for that directory. Reports can reveal internal paths, requirements, and test evidence. Use an approved Copilot environment and keep reports within your organization's data boundary.

| File | Contents |
| --- | --- |
| `summary.md` | Coverage, high-priority actions, and review limitations |
| `plan.md` | Batch order, progress, and active and archived changes |
| `coverage.md` | Scenario-level findings and inventory gaps |
| `batches\B0001.md` | Expected behavior, observed results, references, and recommended action for a batch |
| `remediation.md` | Follow-up actions sorted by severity |
| `batches\final-review.md` | Cross-capability findings and unresolved questions |

The controller uses English filenames, report headings, JSON fields and status labels. Copilot writes the review in English and can answer in the user's language in chat. Source titles, identifiers and paths retain their original spelling. `Verified` indicates supporting evidence and `Confirmed drift` indicates a reproduced discrepancy. `Suspected drift`, `Insufficient evidence`, and `Decision required` identify suspected discrepancies, evidence gaps, and decisions that need review.

## Recover a run

Closing the Copilot session stops the review. Resume with the same run ID in the original project directory. The agent picks up the first unconfirmed batch. If the revision or monitored files have changed, restore the original baseline or start a new run ID.

Use PowerShell to check progress or regenerate Markdown from saved results.

```powershell
$Controller = '.\.github\skills\audit-openspec-drift\scripts\audit.mjs'
node $Controller status --id baseline-01
node $Controller rebuild --id baseline-01
```

Preserve `plan.json` and `batches\*.json`. Reconstruction replaces generated reports, so keep manual annotations separately. The [batch protocol](.github/skills/audit-openspec-drift/references/historical.md) describes how Copilot and the controller exchange results.

## Update the skill

> [!IMPORTANT]
> Finish any runs created with the original Spanish controller before updating. The new English plan and batch format requires a fresh run. The installer leaves earlier reports in place. Keep their original controller and revision if you need to resume them. Renaming a folder cannot convert a saved run.

Review local edits before updating. The installer updates the six managed files and leaves the target's OpenSpec configuration intact. On upgrade it also retires three obsolete files from the original release after checking their contents. An edited obsolete file stops the update. Preserve it separately first. Run the following in the same PowerShell session, or set `$Project` and `$Source` to their original paths.

```powershell
git -C $Source pull --ff-only
& (Join-Path $Source 'Install-Skill.ps1') -ProjectPath $Project -Update
```

## Maintaining this repository

This repository is itself an OpenSpec project. Its [specification](openspec/specs/audit-openspec-drift/spec.md) describes the skill's behavior. Its [configuration](openspec/config.yaml) registers the archive review. Keep those files in the source checkout. The installer distributes only the GitHub Copilot skill.
