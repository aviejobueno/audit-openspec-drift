# Install OpenSpec Drift Audit and run your first historical audit

[Español](audit-openspec-drift-guide-es.md) · [Repository overview](README.md) · [Skill instructions](.github/skills/audit-openspec-drift/SKILL.md)

**Windows · PowerShell 7 · VS Code with GitHub Copilot · OpenSpec 2.3.0**

This walkthrough starts with an existing OpenSpec application and ends with a review of every current capability, including those with no active changes. You will save progress and reports under `.audit-openspec-runs\baseline-01\` in the application repository.

Copilot writes reports and findings in English. Original source titles, identifiers and paths are preserved for traceability. Chat responses can use your preferred language.

**Where to work.** Run each PowerShell block in the same terminal at the root of your application. Paste the blocks that start with `/audit-openspec-drift` into Copilot Chat. The skill source and the application stay in separate Git repositories.

> [!IMPORTANT]
> Use a Copilot account, model, and workspace approved for your code. Running commands on Windows does not guarantee local model processing. Keep the reports inside your organization's data boundary. They can contain internal requirements, paths, and test evidence.

## 1. Open the application and check prerequisites

In VS Code, choose **File → Open Folder** and select the application folder containing `openspec\`. Sign in to GitHub Copilot. Open **Terminal → New Terminal** with the [PowerShell 7](https://learn.microsoft.com/en-us/powershell/scripting/install/installing-powershell-on-windows) profile.

```powershell
$Project = (Get-Location).Path
$Project
Test-Path -LiteralPath (Join-Path $Project 'openspec') -PathType Container
$PSVersionTable.PSVersion
git --version
node --version
openspec --version
```

Check the following before continuing.

- The displayed directory is your application root and `Test-Path` returns `True`. If it returns `False`, reopen the correct folder. An existing project needs no new `openspec init`.
- PowerShell is version 7 or later. Git and Node.js are available. The npm distribution of OpenSpec 2.3.0 requires Node.js 22.20.0 or later.
- `openspec --version` returns **2.3.0**. The historical controller checks this exact version.

If you need the pinned CLI and your team uses npm, run the following in the active Node environment. This changes its global CLI installation. Skip this block if the correct version is already present.

```powershell
npm.cmd install --global '@fission-ai/openspec@2.3.0'
openspec --version
```

## 2. Download the skill from GitHub

Keep the source checkout outside your application. The following commands clone the [public repository](https://github.com/aviejobueno/audit-openspec-drift) into your user profile without changing the terminal's current directory.

```powershell
$Source = Join-Path $HOME 'src\audit-openspec-drift'
$Installer = Join-Path $Source 'Install-Skill.ps1'
git clone https://github.com/aviejobueno/audit-openspec-drift.git $Source
git -C $Source remote get-url origin
git -C $Source rev-parse HEAD
```

Verify that `origin` points to `aviejobueno/audit-openspec-drift`. Record the commit for reproducibility. If that directory already contains your trusted checkout, skip the clone and run the two checks. To update the source, review local changes first, then use `git -C $Source pull --ff-only`. If it belongs to another project, choose a different source folder and set `$Installer` again.

Review the [installer](Install-Skill.ps1) and the [skill files](.github/skills/audit-openspec-drift/) before running them. Stop if the clone or the checks fail.

## 3. Preview, install, and verify

> [!IMPORTANT]
> **Upgrading from the Spanish controller?** Finish ongoing audits with the original version before updating. The English plan and batch format requires a fresh run. Older reports stay in their original directory. Renaming the directory cannot convert them. On an explicit update the installer retires three obsolete files only if unchanged. Preserve custom copies separately before proceeding. If the skill is already installed, add `-Update` to **both** installer calls below, including the preview.

Preview the destination with `-WhatIf`. This step does not copy files. It should end in `.github\skills\audit-openspec-drift` **inside your application**.

```powershell
& $Installer -ProjectPath $Project -WhatIf
```

If the path is correct, install the skill and list the copied files.

```powershell
& $Installer -ProjectPath $Project
$Skill = Join-Path $Project '.github\skills\audit-openspec-drift'
Get-ChildItem -LiteralPath $Skill -File -Recurse | Select-Object -ExpandProperty FullName
git status --short
```

A fresh installation contains six files.

```text
.github\skills\audit-openspec-drift\
├── SKILL.md
├── references\
│   ├── historical.md
│   └── multitenant.md
└── scripts\
    ├── audit.mjs
    ├── reports.mjs
    └── plan.mjs
```

The installer leaves the application's Git remote, OpenSpec configuration, and existing specs unchanged. Review local edits before an update. The `-Update` option replaces the six managed files.

If your team versions project skills, finish the installation commit **before** starting the audit. Keep the same checkout and revision throughout the run.

## 4. Check what the audit will cover

```powershell
git rev-parse HEAD
git status --short
openspec context --json
openspec list --specs --json
openspec list --json
openspec list --archived --json
openspec validate --all --strict --json
```

| Check | What to confirm |
| --- | --- |
| Git | Record the commit and any uncommitted changes. Avoid editing or switching branches during the audit. |
| `context` | The resolved root contains the intended specifications. |
| `list --specs` | The capability IDs and requirement counts match the current specs. Investigate an empty or unexpectedly short list before proceeding. |
| `list` and `list --archived` | Active changes can explain intentional differences. Archived changes provide historical context. Counting all past deltas again would duplicate requirements. |
| `validate --all --strict` | Record structural issues. Review readable specs even if some documents need repair. Passing validation alone cannot demonstrate application behavior. |

For a registered external store, use `--store STORE_ID` on the relevant [OpenSpec commands](https://openspec.dev/docs/cli), replacing `STORE_ID` with the registered ID. Name that same store in the audit prompt. Use a separate run ID for each root or store.

## 5. Start the full audit in GitHub Copilot

1. Open **Copilot Chat** in the application workspace. Select **Agent** and use a session that can read the current checkout, run PowerShell commands, and write local reports. A separate cloud workspace will not see this checkout's progress.
2. Start a fresh chat. Type `/` and select `audit-openspec-drift`. Follow the [VS Code agent skills guide](https://code.visualstudio.com/docs/agent-customization/agent-skills) if the skill is missing.
3. Send the following prompt once. If you have already used `baseline-01`, choose a new ID for a fresh audit and use it consistently below. Keep the agent session open while the review runs.

```text
/audit-openspec-drift Run a complete historical audit with ID baseline-01.
Cover every current OpenSpec capability, including those with no active changes.
Use batches of up to 8 entries per capability. Do not sample.
Compare each scenario with the implementation and test assertions.
Check for public behavior missing from the specs. Use active changes and
archived decisions to explain differences. Run only approved local tests
with synthetic data. Report P0 findings immediately.
Write all reports and findings in English. Save each batch and its Markdown
reports, then continue through the final cross-capability review.
Do not edit product code, specs, or configuration.
Do not sync or archive changes. Return the report paths and any coverage gaps.
```

Review any terminal permissions Copilot requests. Confirm the commands match the project and the permitted tests. If a check cannot run, ask Copilot to record the missing evidence.

The controller creates the inventory and plan. Copilot investigates each batch and submits its findings. After the first saved batch, look for `batches\B0001.md`. The `final-review` batch checks for omissions and inconsistencies across capabilities.

> [!TIP]
> The first historical audit needs no archive action. The optional [OpenSpec configuration](openspec/config.yaml) uses `change.archive.before` for a focused review of one active change. Leave the target configuration unchanged for this walkthrough. See [Configure OpenSpec](README.md#configure-openspec) for future reviews.

## 6. Check progress or resume after an interruption

From PowerShell at the application root, run the following once the plan exists. This also works in a new terminal.

```powershell
$Controller = Join-Path (Get-Location).Path '.github\skills\audit-openspec-drift\scripts\audit.mjs'
node $Controller status --id baseline-01
```

`savedBatches` and `totalBatches` count batches, including the final review. `reviewedScenarios` and `totalScenarios` count classified and detected scenarios. `nextBatch` identifies the next batch. `warningCount` counts inventory warnings.

The controller stores a snapshot of these counters in `status.json`. Closing the session pauses the review. In a new Copilot Chat session with the same project open, send this prompt.

```text
/audit-openspec-drift Resume historical audit baseline-01 from disk.
Keep the existing plan and confirmed batches. Continue from the first
unconfirmed batch through the final review. Keep all reports in English.
Return the report paths.
```

An interrupted batch may run again. A confirmed batch is preserved. If the controller detects a changed baseline, resume on the original revision in the original directory or start a separate run such as `baseline-02`. Never edit the saved plan to force a resume.

## 7. Check the results and decide what to fix

After Copilot finishes, repeat the status check in step 6. Then read the summary and check that the final report exists.

```powershell
$Run = Join-Path (Get-Location).Path '.audit-openspec-runs\baseline-01'
Get-Content -LiteralPath (Join-Path $Run 'summary.md') -Encoding utf8
Test-Path -LiteralPath (Join-Path $Run 'batches\final-review.md')
```

| Report | How to use it |
| --- | --- |
| `summary.md` | Read scope warnings and urgent findings first. |
| `plan.md` | Compare scheduled capabilities with the inventory from step 4. |
| `coverage.md` | Check each scenario, unresolved document, and requirement without scenarios. |
| `batches\B0001.md` and subsequent reports | Inspect expected and observed behavior, code references, and test evidence. |
| `remediation.md` | Assign owners and prioritize actions from P0 to P3. |
| `batches\final-review.md` | Review cross-capability conflicts and the limits of the conclusions. |

**Confirm completion.** Expect `nextBatch` to be `null`, `savedBatches` to equal `totalBatches`, `reviewedScenarios` to equal `totalScenarios`, and the final file check to return `True`. Reconcile inventory warnings and missing documents before claiming full coverage.

**Assess compliance separately.** A classified scenario can still lack evidence. Use the English status labels in the reports to decide what to do next.

| Status | Next action |
| --- | --- |
| `Verified` | Keep the link to the passing check and revision. |
| `Confirmed drift` | Reproduce the discrepancy and confirm which requirement applies before changing code or specs. |
| `Suspected drift` | Design a check that can confirm or rule out the suspected difference. |
| `Insufficient evidence` | Obtain the missing assertion, execution result, or test environment. |
| `Decision required` | Ask the responsible owner to resolve conflicting intent. |

For a confirmed discrepancy, add a regression test if the requirement still applies. If an approved decision changed the intended behavior, update the spec through the team’s change process. Track corrections in separate OpenSpec changes. Rerun affected checks against the corrected revision under a new ID. Keep the original reports for comparison.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| PowerShell blocks the installer | Follow your organization's script policy. If permitted, copy the complete skill folder manually to the destination in step 3. |
| Copilot cannot find the skill | Check for a duplicated folder level. Run **Developer: Reload Window** in VS Code, open the target project, and start a fresh chat. |
| The controller rejects the CLI | Run `Get-Command openspec -All` and `openspec --version` in the agent's terminal. Check that the selected installation is 2.3.0. |
| A terminal command only prints a JSON task | The controller returns work to the agent. Use the Copilot prompt in step 5 or 6 to perform the review. |
| Markdown is missing | With `$Controller` defined as in step 6, run `node $Controller rebuild --id baseline-01`. Reconstruction replaces generated Markdown. Keep personal notes separately. |
| A saved JSON file is missing or damaged | Restore a trusted copy of `plan.json` and `batches\*.json` or start a new run. These files preserve the confirmed work. |

The controller creates a local `.gitignore` under `.audit-openspec-runs\`. Keep the whole directory private and backed up according to your organization's policy.
