# OpenSpec Drift Audit

**Find mismatches between the specs in `openspec/specs/` and the code that implements them.**

This [GitHub Copilot skill](.github/skills/audit-openspec-drift/SKILL.md) takes each current OpenSpec requirement and scenario, follows the relevant code and runs approved local tests to check the required effects. For each discrepancy, the report shows what the spec says, what the product does, where to look in the code and what evidence supports the finding.

**A cancellation that leaves the slot blocked**

- **Spec** — When a customer cancels and nobody is waiting, another customer can immediately book that time.
- **Code** — The cancellation updates the appointment. The availability check still sees the slot as occupied.
- **Observed result** — In a repeatable test, the next eligible customer cannot book the slot.
- **Impact** — The customer sees no availability even though the appointment was cancelled.

That is a confirmed case of drift in this illustration. If the only test checks the word “Cancelled,” the team still needs to test the second booking.

**First audit on Windows** · [Step-by-step guide in English](audit-openspec-drift-guide-en.md) · [Guía paso a paso en español](audit-openspec-drift-guide-es.md)

## Choose where to start

| I want to… | Start here |
| --- | --- |
| Understand what to ask before an audit | [For Product](audit-openspec-drift-guide-en.md#for-product) · [Para Producto](audit-openspec-drift-guide-es.md#para-producto) |
| Install the skill and run it with my team | [First installation](audit-openspec-drift-guide-en.md#1-open-the-application) · [Primera instalación](audit-openspec-drift-guide-es.md#1-abre-la-aplicación) |
| Update an installed skill and run a new audit | [Update walkthrough in English](audit-openspec-drift-guide-en.md#update-the-skill-and-run-a-new-historical-audit) · [Actualización paso a paso en español](audit-openspec-drift-guide-es.md#actualiza-la-skill-y-ejecuta-una-nueva-auditoría-histórica) |
| Copy the full Copilot audit prompt | [Full prompt in English](audit-openspec-drift-guide-en.md#phase-3-run-the-audit-with-github-copilot) · [Prompt completo en español](audit-openspec-drift-guide-es.md#fase-3-ejecuta-la-auditoría-con-github-copilot) |
| Understand a report I received | [Read the findings](audit-openspec-drift-guide-en.md#read-the-findings) · [Interpretar los resultados](audit-openspec-drift-guide-es.md#interpretar-los-resultados) |
| Continue after an interruption | [Resume an audit](audit-openspec-drift-guide-en.md#resume-an-audit) · [Reanudar una auditoría](audit-openspec-drift-guide-es.md#reanudar-una-auditoría) |
| Find out what each file does | [Repository map](#repository-map) · [Mapa del repositorio](audit-openspec-drift-guide-es.md#mapa-del-repositorio) |

## What is drift?

In **spec-driven development (SDD)**, Product, Engineering and Quality Assurance (QA) agree on a rule and describe situations in which a user should see a particular result. They write those agreements in a **specification**, or **spec**. [OpenSpec](https://github.com/Fission-AI/OpenSpec/blob/main/docs/concepts.md) organizes the current specs and proposed changes.

**Drift** is a difference between the applicable rule and the way the product behaves. A rule can be missed during implementation, a later change can break it, or a team decision can make the spec outdated. The finding helps the team decide which one happened.

A **historical audit** checks all current areas of the product, including ones nobody has changed recently. It uses earlier decisions to understand why a difference might exist. It can also reveal behavior the team never documented. It cannot establish when a problem started without evidence from an earlier version.

## What happens during a review?

1. **Product defines the outcome.** Agree on who should be able to do what and any exceptions. For cancellations, does a waiting list get the slot first?
2. **The reviewer starts the audit.** A local program lists every document, requirement and scenario and splits the work into small batches so progress can be saved.
3. **Copilot investigates.** It reads the specs, follows the code and checks what the tests actually demonstrate. It records gaps when a check cannot run.
4. **The team decides.** Open `summary.md` for scope and urgent risks. Open `remediation.md` for proposed actions. Follow a batch link to inspect the evidence before agreeing to a fix.

An audit leaves the product, its specs and its configuration unchanged. **A completed audit can still contain unverified scenarios.** Product and QA can take part using the reports alone.

## Install the skill

The [full walkthrough](audit-openspec-drift-guide-en.md#1-open-the-application) explains each command and what you should see. The short version below assumes an existing OpenSpec 2.3.0 application, Windows, PowerShell 7, Git, Node.js 22.20.0 or later and GitHub Copilot in VS Code.

> [!IMPORTANT]
> Use only an approved Copilot environment. Local report storage does not guarantee local model processing. Keep reports and test evidence within your organization's approved workspace.

<details>
<summary>First installation from GitHub in PowerShell</summary>

Open the application folder containing `openspec\`. Run these commands in its terminal. Keep the skill download outside the application.

```powershell
$Project = (Get-Location).Path
$Source = Join-Path $HOME 'src\audit-openspec-drift'
$Installer = Join-Path $Source 'Install-Skill.ps1'
git clone --branch main https://github.com/aviejobueno/audit-openspec-drift.git $Source
git -C $Source remote get-url origin
```

Confirm the repository is `aviejobueno/audit-openspec-drift`. Review the [installer](Install-Skill.ps1) and preview the destination.

```powershell
& $Installer -ProjectPath $Project -WhatIf
```

Continue only when the target is `.github\skills\audit-openspec-drift` inside your application.

```powershell
& $Installer -ProjectPath $Project
openspec --version
openspec context --json
openspec list --specs --json
openspec validate --all --strict --json
```

Check for version `2.3.0` and the expected list of product areas. Investigate missing specs. Complete any installation commit before starting the audit so the revision stays stable.

</details>

## Run an audit

In the application's VS Code window, open **Copilot Chat** in **Agent** mode. Use a session that can access your local files and terminal. For a first run, send this message once.

```text
/audit-openspec-drift Run a full historical audit with ID baseline-01.
Compare every spec in openspec/specs/ with the implemented code and tests.
Review all current capabilities in batches of up to eight entries.
Use observe for each approved direct check. Match assertions to each effect.
Repeat relevant failures once. Leave unproven effects open.
For each mismatch, cite the scenario, code location, user impact and evidence.
Separate confirmed drift from suspected drift and missing evidence.
Use only approved local tests with synthetic data. Report P0 risks immediately.
Save English reports after each batch and continue through the final review.
Leave product code, tests, specs and configuration unchanged. Do not install
dependencies, sync or archive. Tell me what remains unproven.
```

The reports appear in `.audit-openspec-runs\baseline-01\` inside the application. Keep the session open. To start another independent review, choose a new ID.

## Find the code behind a mismatch

The controller scans Markdown recursively under `openspec/specs/` and compares what it finds with OpenSpec's inventory. It creates a separate entry for each full requirement and each scenario. This matters when all the examples pass but one part of the rule was never implemented. Extra Markdown, unreadable files and discrepancies with the CLI stay visible for manual review.

**Which behavior was actually tested?** Copilot traces each expected effect to the production code and the specific assertion that would catch a defect. The controller runs approved tests through `observe` and saves each case result in `evidence/`. A historical verdict needs both the code reference and an execution record for the exact check.

**Verified** requires direct passing evidence for every required effect and all child scenarios. **Confirmed drift** requires a relevant assertion to fail twice in separate executions after ruling out test and setup errors. Missing tests, indirect checks and inconsistent outcomes stay open. The report separates entries with code references (`tracedEntries`) from those backed by executed checks (`behaviorCheckedEntries`). Both a pass and a reproduced failure count as checked.

This version supports .NET with VSTest, compatible Angular CLI workspaces using Vitest, and direct Vitest runs. Copilot still needs to judge whether each assertion exercises the required behavior. See the [walkthrough and runner requirements](audit-openspec-drift-guide-en.md#5-start-the-audit-in-copilot-chat).

1. Open `coverage.md` in the run folder. Find the requirement and scenario from `openspec/specs/<capability>/spec.md`.
2. Follow the batch link to compare **Expected** and **Observed**. Use **Implementation** and **Check locations** to find the code and the check. Read **Evidence** and **Check** for the observed result.
3. Use **Next action** to agree on a fix, clarify a decision or request the missing test. Track the correction separately. Repeat the check on the corrected revision under a new ID.

## Recover a run

Reopen the same application at the same revision. Send this in a fresh Copilot chat.

```text
/audit-openspec-drift Resume baseline-01 from disk. Load the plan, saved batches and execution evidence. Continue from the first
unconfirmed batch through the final review. Keep reports in English and
leave code, tests, configuration and specs unchanged. Return the report paths.
```

The controller reconstructs a run from `plan.json`, `batches\*.json` and the referenced `evidence\*.json` execution records. Keep the complete run folder private and backed up. See [progress and recovery](audit-openspec-drift-guide-en.md#6-check-progress) for status checks and rebuilding reports.

## Repository map

The [GitHub download](https://github.com/aviejobueno/audit-openspec-drift) contains **18 files**. Eight travel to your application. The other ten help people install, understand and maintain the skill. Your private audit reports appear later, in the application.

<details>
<summary>Show the full folder tree</summary>

```text
audit-openspec-drift/
├── README.md
├── audit-openspec-drift-guide-en.md
├── audit-openspec-drift-guide-es.md
├── Install-Skill.ps1
├── .gitattributes
├── .gitignore
├── .github/
│   └── skills/
│       └── audit-openspec-drift/
│           ├── SKILL.md
│           ├── references/
│           │   ├── historical.md
│           │   └── multitenant.md
│           └── scripts/
│               ├── audit.mjs
│               ├── behavior.mjs
│               ├── read-trx.ps1
│               ├── plan.mjs
│               └── reports.mjs
├── tests/
│   └── audit.test.mjs
└── openspec/
    ├── config.yaml
    ├── specs/
    │   └── audit-openspec-drift/
    │       └── spec.md
    └── changes/
        └── archive/
            └── .gitkeep
```

</details>

<details>
<summary>At the top level · Six files for readers, installation and Git</summary>

| File | What it does and when you need it |
| --- | --- |
| [README.md](README.md) | Introduces the audit and helps you choose a starting point. GitHub displays it on the project home page. |
| [audit-openspec-drift-guide-en.md](audit-openspec-drift-guide-en.md) | Walks an English-speaking team through installation, its first review and decisions about the results. |
| [audit-openspec-drift-guide-es.md](audit-openspec-drift-guide-es.md) | Gives the same instructions in Spanish. Commands and report names stay identical so both groups can work together. |
| [Install-Skill.ps1](Install-Skill.ps1) | Checks the application folder and copies the eight files below. Run this PowerShell script to preview, install or update the skill. |
| [.gitattributes](.gitattributes) | Tells Git how to handle line endings, including Windows line endings for the installer. This prevents a change of editor from making every line look different. |
| [.gitignore](.gitignore) | Tells Git which local files to skip here, including audit output and build files. The controller creates a separate ignore rule in the application. |

</details>

<details>
<summary>Inside .github/skills/audit-openspec-drift/ · The eight files installed in your application</summary>

The `.md` files are instructions people and Copilot can read. The `.mjs` files are JavaScript programs run by Node.js. The agent uses them for you.

| File | What it does and why it matters |
| --- | --- |
| [SKILL.md](.github/skills/audit-openspec-drift/SKILL.md) | Tells Copilot when to use the skill, how to assess evidence and when to review a single change or the whole product. |
| [references/historical.md](.github/skills/audit-openspec-drift/references/historical.md) | Explains how Copilot should examine, save and resume batches so a long audit can survive an interrupted chat. |
| [references/multitenant.md](.github/skills/audit-openspec-drift/references/multitenant.md) | Guides checks for applications shared by several organizations. It asks whether one organization could see or change another's data. |
| [scripts/audit.mjs](.github/skills/audit-openspec-drift/scripts/audit.mjs) | Starts and resumes runs, saves accepted batches and answers progress requests. It prevents two processes from writing the same run at once. |
| [scripts/behavior.mjs](.github/skills/audit-openspec-drift/scripts/behavior.mjs) | Runs approved tests, identifies cases and assertions and checks each verdict against the recorded results. |
| [scripts/read-trx.ps1](.github/skills/audit-openspec-drift/scripts/read-trx.ps1) | Uses PowerShell 7 to read .NET VSTest reports and extract individual outcomes and failure lines without copying the entire log. |
| [scripts/plan.mjs](.github/skills/audit-openspec-drift/scripts/plan.mjs) | Finds specs, flags missing documents, groups scenarios and records the starting revision. This helps prevent mixing findings from different versions. |
| [scripts/reports.mjs](.github/skills/audit-openspec-drift/scripts/reports.mjs) | Checks that every entry has a consistent result and builds the readable reports. An incomplete batch cannot count as finished. |

</details>

<details>
<summary>Inside tests/ · One file for skill maintainers</summary>

[tests/audit.test.mjs](tests/audit.test.mjs) uses the tool's own specification in temporary folders to check inventory, assertion evidence, repeated failures and recovery. The suite also checks documentation links, PowerShell syntax, UTF-8 batch submissions and Windows-style TRX paths. With PowerShell 7 and OpenSpec 2.3.0 on PATH, run `node --test tests/audit.test.mjs` from the download root. The installer leaves this test file in the source repository.

</details>

<details>
<summary>Inside openspec/ · Three files that describe the skill itself</summary>

This repository uses OpenSpec to define how the audit tool should behave. The installer leaves the application's own `openspec/` folder in place.

| File | What it does and why it matters |
| --- | --- |
| [config.yaml](openspec/config.yaml) | Selects the spec-driven workflow, disables the Copilot cloud agent setting here and registers a focused review before archiving a change. |
| [specs/audit-openspec-drift/spec.md](openspec/specs/audit-openspec-drift/spec.md) | Describes the skill's own requirements and scenarios. Read it to see the promises maintainers check when changing the tool. |
| [changes/archive/.gitkeep](openspec/changes/archive/.gitkeep) | An empty placeholder that keeps the archive folder in Git before the first archived change. It contains no audit results. |

</details>

## After the first audit

<details>
<summary>Review one proposed change or investigate a migration</summary>

For a smaller question, ask Copilot for a focused review in chat. Choose one request.

- `/audit-openspec-drift Review the current pull request against its base and report affected requirements in chat.`
- `/audit-openspec-drift Compare the available OpenSpec inventories before and after the migration on the same revision.`

A focused review helps you assess a specific change. The historical review also covers areas outside that change.

</details>

## Configure OpenSpec

The first audit works with your existing configuration. The optional action below is for teams that want a focused review before archiving each change.

<details>
<summary>Register and verify the optional archive action in OpenSpec 2.3.0</summary>

Merge this section into the application's `openspec/config.yaml` or the selected store's configuration. Keep existing actions. If the review is already registered, avoid a second trigger. When renaming an action, update the trigger's reference as well.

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

Choose `auto` to run the check during the agent's archive workflow or `suggest` to ask first. Check the registration in PowerShell.

```powershell
openspec lifecycle actions --at change.archive.before --json
openspec validate --all --strict --json
openspec list --json
```

Look for `audit-drift`. If a change is active, inspect its instructions without archiving it.

```powershell
$Change = Read-Host 'Active change ID'
openspec instructions archive --change $Change --json
```

The action should appear under `lifecycle.before` without a `lifecycleError`. It reviews that change in chat. Keep mandatory release checks in your delivery pipeline. See [OpenSpec 2.3.0 lifecycle actions](https://github.com/Fission-AI/OpenSpec/releases/tag/v2.3.0).

</details>

## Update the skill

Follow the 18-step update and audit walkthrough in [English](audit-openspec-drift-guide-en.md#update-the-skill-and-run-a-new-historical-audit) or [Spanish](audit-openspec-drift-guide-es.md#actualiza-la-skill-y-ejecuta-una-nueva-auditoría-histórica). It covers preserving earlier runs, updating the installed files and starting a new historical audit.

Already updated? Copy the complete GitHub Copilot prompt in [English](audit-openspec-drift-guide-en.md#phase-3-run-the-audit-with-github-copilot) or [Spanish](audit-openspec-drift-guide-es.md#fase-3-ejecuta-la-auditoría-con-github-copilot).

<details>
<summary>Update an existing installation without losing track of earlier audits</summary>

Finish active runs before updating. New audits use plan format 4 to capture test results. Earlier English plans (formats 2 and 3) support status and report reconstruction only. Use the original version and revision to finish the earlier audit, or start a new ID to use the new checks. Runs made with the original Spanish controller still require their original version. The installer preserves their files. Renaming the directory cannot convert them to the new format.

From your application root, check the source repository and review local edits. Adjust `$Source` if you downloaded it elsewhere.

```powershell
$Project = (Get-Location).Path
$Source = Join-Path $HOME 'src\audit-openspec-drift'
git -C $Source remote get-url origin
git -C $Source branch --show-current
git -C $Source status --short
```

Check that the source is on `main` with no local edits. Once the source is trusted and local work is safe, update the download and preview the installation.

```powershell
git -C $Source pull --ff-only origin main
if ($LASTEXITCODE -ne 0) { throw 'Update failed. Check the source checkout.' }
$Installer = Join-Path $Source 'Install-Skill.ps1'
& $Installer -ProjectPath $Project -Update -WhatIf
```

If the preview is correct, run `& $Installer -ProjectPath $Project -Update`. This replaces eight managed files and retires three obsolete files from the original release only if unchanged. Preserve custom copies separately. Start a new audit with a new ID.

</details>
