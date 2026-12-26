# OpenSpec Drift Audit

**Find mismatches between the specs in `openspec/specs/` and the code that implements them.**

<!-- release-status:start -->
**Latest supported release on main — [v1.2.0](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.2.0)** · [Download ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.2.0.zip) · [All versions and their documentation](VERSIONS.md)

Viewing a tagged snapshot? Check the [live version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) for the latest supported release and any obsolete versions.
<!-- release-status:end -->

<!-- obsolete-notices:start -->
> [!WARNING]
> Obsolete releases. Check the [live version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).
> - **v1.1.2 is obsolete.** Recommended release: **v1.2.0**. Recorded reason: Superseded by v1.2.0 with branch, commit and tracked-file recovery checks.
> - **v1.0.1 is obsolete.** Recommended release: **v1.1.0**. Recorded reason: Superseded by v1.1.0 with cross-platform installation and Python TRX processing.
> - **v1.0.0 is obsolete.** Recommended release: **v1.1.0**. Recorded reason: Superseded by v1.0.1, which fixes Windows path resolution when comparing the project root with the OpenSpec root.
<!-- obsolete-notices:end -->

**Compatible with OpenSpec 2.3.0. The first audit uses `baseline-01`.**

This [agent skill](.github/skills/audit-openspec-drift/SKILL.md) takes each current Git-tracked OpenSpec requirement and scenario, follows the relevant code and runs approved local tests to check the required effects. For each discrepancy, the report shows what the spec says, what the product does, where to look in the code and what evidence supports the finding.

**A cancellation that leaves the slot blocked**

- **Spec** — When a customer cancels and nobody is waiting, another customer can immediately book that time.
- **Code** — The cancellation updates the appointment. The availability check still sees the slot as occupied.
- **Observed result** — In a repeatable test, the next eligible customer cannot book the slot.
- **Impact** — The customer sees no availability even though the appointment was cancelled.

That is a confirmed case of drift in this illustration. If the only test checks the word “Cancelled,” the team still needs to test the second booking.

**Multiplatform installation and first audit** · [Step-by-step guide in English](audit-openspec-drift-guide-en.md) · [Guía paso a paso en español](audit-openspec-drift-guide-es.md)

## Release versioning

Use the [version catalogue](VERSIONS.md) to choose a download. It preserves supported releases and their own documentation. Obsolete releases have no download link in the catalogue. The [live catalogue on main](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) is authoritative when browsing an older tag.

[Choose a supported download](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) · [Browse v1.2.0 source](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.2.0)

**v1.2.0 is the current release.** Install a specific release tag. The supported installation commands set `$Release = 'v1.2.0'`, clone that tag and pass `-Release $Release` to the installer. The installer checks the requested version against `metadata.version` in `SKILL.md` before copying files. A Git checkout must also match the release tag with clean managed source files. `main` contains development work and is not the installation target.

| Part of `MAJOR.MINOR.PATCH` | When it changes |
| --- | --- |
| `MAJOR` | A large change. Increase the first number and reset the other two to zero. |
| `MINOR` | An improvement or other change to the skill's behavior. Increase the middle number and reset the last number to zero. |
| `PATCH` | A bug fix. Increase the last number. |

Every release has an immutable Git tag matching its skill version. Never move or replace a published tag. To update in the future, explicitly choose the required tag, review its changes and install that release. A new clone checks out the selected tag in detached HEAD state, which is expected.

The skill release (`v1.2.0`), OpenSpec CLI version (`2.3.0`), plan schema (`format: 1`) and audit name (`baseline-01`) are separate identifiers. `node .\.github\skills\audit-openspec-drift\scripts\audit.mjs --version` prints the installed skill release without starting an audit. Plans and reports store it as `skillVersion`.

Download the tag archive if you prefer a ZIP. Extract it, open the repository's root and run `Install-Skill.ps1` with `-ProjectPath` and `-Release v1.2.0`. Git commands in this guide apply to clones. Keep the requested release explicit when installing from an archive.

## Publish a version

Maintainers can use [GitHub Actions → Publish version](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/publish-version.yml) to prepare and publish a new tag. Enter the exact next version and an English summary. Use dry_run for a preview, or disable it to publish after validation. The workflow updates the skill version, README and catalogue, preserves the guides in each tag and pushes main and the new tag together.

Follow [Publishing versions](RELEASING.md) for the full procedure. Publication uses the built-in GitHub token and respects branch and tag protection. Adding this workflow does not publish a new skill version.

## Declare a version obsolete

Use [GitHub Actions → Declare version obsolete](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/obsolete-version.yml) with the version, a supported replacement and a reason. Start with dry_run to preview the catalogue and README changes. Disable it to publish the support-status commit on main. Tags and their English and Spanish guides stay intact.

The catalogue removes the withdrawn version's download link and recalculates the latest supported release. See [the full procedure](RELEASING.md#declare-a-version-obsolete). This automation does not withdraw any version until you run it with explicit inputs.

## Choose where to start

| I want to… | Start here |
| --- | --- |
| Understand what to ask before an audit | [For Product](audit-openspec-drift-guide-en.md#understand-the-result-before-you-start) · [Para Producto](audit-openspec-drift-guide-es.md#entiende-el-resultado-antes-de-empezar) |
| Install the skill and run it with my team | [First installation](audit-openspec-drift-guide-en.md#1-prepare-the-project-and-tools) · [Primera instalación](audit-openspec-drift-guide-es.md#1-prepara-el-proyecto-y-las-herramientas) |
| Update and audit with Copilot, Codex or Claude Code | [Step-by-step guide in English](audit-openspec-drift-guide-en.md#1-prepare-the-project-and-tools) · [Guía paso a paso en español](audit-openspec-drift-guide-es.md#1-prepara-el-proyecto-y-las-herramientas) |
| Prepare an installed skill for its first audit | [Update walkthrough in English](audit-openspec-drift-guide-en.md#3-install-or-update-the-skill) · [Actualización paso a paso en español](audit-openspec-drift-guide-es.md#3-instala-o-actualiza-la-skill) |
| Copy the full Copilot audit prompt | [Full prompt in English](audit-openspec-drift-guide-en.md#5-start-the-agent-and-request-the-audit) · [Prompt completo en español](audit-openspec-drift-guide-es.md#5-inicia-el-agente-y-solicita-la-auditoría) |
| Understand a report I received | [Read the findings](audit-openspec-drift-guide-en.md#8-confirm-completion-and-read-the-reports) · [Interpretar los resultados](audit-openspec-drift-guide-es.md#8-confirma-la-finalización-y-lee-los-informes) |
| Continue after an interruption | [Resume an audit](audit-openspec-drift-guide-en.md#7-resume-an-interrupted-audit) · [Reanudar una auditoría](audit-openspec-drift-guide-es.md#7-reanuda-una-auditoría-interrumpida) |
| Publish a new tagged version | [Publishing versions](RELEASING.md) · [Run the workflow](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/publish-version.yml) |
| Declare a version obsolete | [Support-status procedure](RELEASING.md#declare-a-version-obsolete) · [Run the workflow](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/obsolete-version.yml) |
| Find out what each file does | [Repository map](#repository-map) · [Mapa del repositorio](audit-openspec-drift-guide-es.md#archivos-del-repositorio) |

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

For Windows, macOS and Linux, follow the multiplatform steps in the [English guide](audit-openspec-drift-guide-en.md#3-install-or-update-the-skill) or [Spanish guide](audit-openspec-drift-guide-es.md#3-instala-o-actualiza-la-skill). They cover GitHub Copilot, Codex and Claude Code. The Windows/Copilot walkthrough below is also available. Python 3 is required for .NET TRX observations.

The [full walkthrough](audit-openspec-drift-guide-en.md#1-prepare-the-project-and-tools) explains each command and what you should see. The short version below assumes an existing OpenSpec 2.3.0 application, Windows, PowerShell 7, Git, Node.js 22.20.0 or later and GitHub Copilot in VS Code.

> [!IMPORTANT]
> Use only an approved Copilot environment. Local report storage does not guarantee local model processing. Keep reports and test evidence within your organization's approved workspace.

<details>
<summary>First installation from GitHub in PowerShell</summary>

Open the application folder containing `openspec\`. Run these commands in its terminal. Keep the skill download outside the application.

```powershell
$Project = (Get-Location).Path
$Release = 'v1.2.0'
$Source = Join-Path $HOME 'src\audit-openspec-drift'
$Installer = Join-Path $Source 'Install-Skill.ps1'
git clone --branch $Release --single-branch https://github.com/aviejobueno/audit-openspec-drift.git $Source
git -C $Source remote get-url origin
git -C $Source describe --tags --exact-match HEAD
```

Confirm the repository is `aviejobueno/audit-openspec-drift`. Review the [installer](Install-Skill.ps1) and preview the destination.

```powershell
& $Installer -ProjectPath $Project -Release $Release -WhatIf
```

Continue only when the target is `.github\skills\audit-openspec-drift` inside your application.

```powershell
& $Installer -ProjectPath $Project -Release $Release
openspec --version
openspec context --json
openspec list --specs --json
openspec validate --all --strict --json
```

Check for version `2.3.0` and the expected list of product areas. Investigate missing specs. Complete any installation commit before starting the audit so the revision stays stable.

</details>

## Run an audit

Start at the Git repository root on an attached branch and commit, with no tracked or staged changes. The controller snapshots supported tracked files, verifies the same branch and commit and restores tracked changes after tests or an interrupted batch. Untracked and ignored files are outside this protection. Stop if the branch, commit, Git index, backup or restoration cannot be verified. Do not edit the local checkout during an audit: detected tracked changes will be restored. The protected backups can contain confidential source; secure the run directory. This is post-execution recovery, not write prevention, and cannot undo changes outside tracked files or to external systems. Separate stores, tracked symbolic links, submodules and special Git index flags are not yet supported.

The installer and TRX reader have passed basic checks on Windows, macOS and Linux. A historical audit has been exercised with Codex on a synthetic project; interactive end-to-end checks with Copilot and Claude Code remain pending.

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

This version supports .NET with VSTest, compatible Angular CLI workspaces using Vitest, and direct Vitest runs. Copilot still needs to judge whether each assertion exercises the required behavior. See the [walkthrough and runner requirements](audit-openspec-drift-guide-en.md#5-start-the-agent-and-request-the-audit).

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

The controller reconstructs a run from `plan.json`, `batches\*.json` and the referenced `evidence\*.json` execution records. Keep the complete run folder private and backed up. See [progress and recovery](audit-openspec-drift-guide-en.md#6-monitor-progress) for status and recovery guidance.

## Repository map

The multiplatform release also includes [Install-Skill.mjs](Install-Skill.mjs), the installer for the three agents; [.github/workflows/multiplatform-validation.yml](.github/workflows/multiplatform-validation.yml), the per-system validation matrix; [tests/multiplatform.test.mjs](tests/multiplatform.test.mjs), the installation tests; and [tests/test_trx_reader.py](tests/test_trx_reader.py), the TRX reader tests. [scripts/read-trx.ps1](.github/skills/audit-openspec-drift/scripts/read-trx.ps1) remains in the repository as a historical reference and is no longer installed or used to read TRX.

The [GitHub download](https://github.com/aviejobueno/audit-openspec-drift) contains the skill and its supporting files. Nine managed files travel to your application; the remaining files help people install, understand and maintain it. Your private audit reports appear later, in the application.

<details>
<summary>Show the full folder tree</summary>

```text
audit-openspec-drift/
├── README.md
├── VERSIONS.md
├── RELEASING.md
├── releases.json
├── audit-openspec-drift-guide-en.md
├── audit-openspec-drift-guide-es.md
├── Install-Skill.ps1
├── .gitattributes
├── .gitignore
├── .github/
│   ├── workflows/
│   │   ├── obsolete-version.yml
│   │   └── publish-version.yml
│   └── skills/
│       └── audit-openspec-drift/
│           ├── SKILL.md
│           ├── references/
│           │   ├── historical.md
│           │   └── multitenant.md
│           └── scripts/
│               ├── audit.mjs
│               ├── baseline.mjs
│               ├── behavior.mjs
│               ├── read_trx.py
│               ├── plan.mjs
│               └── reports.mjs
├── scripts/
│   ├── obsolete-version.mjs
│   ├── publish-version.mjs
│   └── update-versions.mjs
├── tests/
│   ├── audit.test.mjs
│   ├── obsolete.test.mjs
│   ├── publish.test.mjs
│   └── releases.test.mjs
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
<summary>At the top level · Nine files for readers, installation and Git</summary>

| File | What it does and when you need it |
| --- | --- |
| [README.md](README.md) | Introduces the audit and helps you choose a starting point. GitHub displays it on the project home page. |
| [VERSIONS.md](VERSIONS.md) | Generated catalogue of the latest supported release, downloads and version-specific guides. |
| [RELEASING.md](RELEASING.md) | Explains how to run publication, inspect a dry run and publish a version with its tag and documentation. |
| [releases.json](releases.json) | Source registry of the latest release and each tag's supported or obsolete status. |
| [audit-openspec-drift-guide-en.md](audit-openspec-drift-guide-en.md) | Walks an English-speaking team through installation, its first review and decisions about the results. |
| [audit-openspec-drift-guide-es.md](audit-openspec-drift-guide-es.md) | Gives the same instructions in Spanish. Commands and report names stay identical so both groups can work together. |
| [Install-Skill.ps1](Install-Skill.ps1) | Checks the application folder and copies the nine files below. Run this PowerShell script to preview, install or update the skill. |
| [.gitattributes](.gitattributes) | Tells Git how to handle line endings, including Windows line endings for the installer. This prevents a change of editor from making every line look different. |
| [.gitignore](.gitignore) | Tells Git which local files to skip here, including audit output and build files. The controller creates a separate ignore rule in the application. |

</details>

<details>
<summary>Inside .github/skills/audit-openspec-drift/ · The nine files installed in your application</summary>

The `.md` files are instructions people and Copilot can read. The `.mjs` files are JavaScript programs run by Node.js. The agent uses them for you.

| File | What it does and why it matters |
| --- | --- |
| [SKILL.md](.github/skills/audit-openspec-drift/SKILL.md) | Tells Copilot when to use the skill, how to assess evidence and when to review a single change or the whole product. |
| [references/historical.md](.github/skills/audit-openspec-drift/references/historical.md) | Explains how Copilot should examine, save and resume batches so a long audit can survive an interrupted chat. |
| [references/multitenant.md](.github/skills/audit-openspec-drift/references/multitenant.md) | Guides checks for applications shared by several organizations. It asks whether one organization could see or change another's data. |
| [scripts/audit.mjs](.github/skills/audit-openspec-drift/scripts/audit.mjs) | Starts and resumes runs, saves accepted batches and answers progress requests. It prevents two processes from writing the same run at once. |
| [scripts/baseline.mjs](.github/skills/audit-openspec-drift/scripts/baseline.mjs) | Records the branch, commit and tracked-file backups and verifies recovery. |
| [scripts/behavior.mjs](.github/skills/audit-openspec-drift/scripts/behavior.mjs) | Runs approved tests, identifies cases and assertions and checks each verdict against the recorded results. |
| [scripts/read_trx.py](.github/skills/audit-openspec-drift/scripts/read_trx.py) | Uses Python 3 to read .NET VSTest reports and extract individual outcomes and failure lines without copying the entire log. |
| [scripts/plan.mjs](.github/skills/audit-openspec-drift/scripts/plan.mjs) | Finds specs, flags missing documents, groups scenarios and records the starting revision. This helps prevent mixing findings from different versions. |
| [scripts/reports.mjs](.github/skills/audit-openspec-drift/scripts/reports.mjs) | Checks that every entry has a consistent result and builds the readable reports. An incomplete batch cannot count as finished. |

</details>

<details>
<summary>Inside .github/workflows/ · Publication and Windows validation</summary>

[.github/workflows/publish-version.yml](.github/workflows/publish-version.yml) validates the repository on Windows and provides manual publication for an exact version from Actions. Dry runs do not publish. It uses the built-in GitHub token to push main and the tag together.

[.github/workflows/obsolete-version.yml](.github/workflows/obsolete-version.yml) validates and publishes support-status changes on main with an optional dry run. It shares the publisher queue and preserves all tags.

</details>

<details>
<summary>Inside scripts/ · Release catalogue maintenance</summary>

[scripts/update-versions.mjs](scripts/update-versions.mjs) generates VERSIONS.md and the README release banner from releases.json. Use `node scripts/update-versions.mjs render` to generate them and `node scripts/update-versions.mjs check` to validate them. It verifies tags and their guides. It is not installed into the application.

[scripts/publish-version.mjs](scripts/publish-version.mjs) prepares one release commit and tag, updates its documents and publishes both atomically. The publication workflow runs it. It is not installed into the application.

[scripts/obsolete-version.mjs](scripts/obsolete-version.mjs) prepares and publishes support-status changes, recalculates the latest supported release and removes catalogue download links. It verifies tag preservation and publishes only support-status files on main.

</details>

<details>
<summary>Inside tests/ · Four files for skill maintainers</summary>

[tests/audit.test.mjs](tests/audit.test.mjs) uses the tool's own specification in temporary folders to check inventory, assertion evidence, repeated failures and recovery. The suite also checks documentation links, PowerShell syntax, UTF-8 batch submissions and Windows-style TRX paths. With PowerShell 7 and OpenSpec 2.3.0 on PATH, run `node --test tests/audit.test.mjs` from the download root. The installer leaves this test file in the source repository.

[tests/releases.test.mjs](tests/releases.test.mjs) checks the catalogue, semantic version order and preservation of documentation without download links for obsolete versions. Run `node --test tests/releases.test.mjs` from the repository root.

[tests/publish.test.mjs](tests/publish.test.mjs) checks preparation, documentation preservation, duplicate rejection and atomic publication using temporary Git repositories. Run `node --test` for all repository checks.

[tests/obsolete.test.mjs](tests/obsolete.test.mjs) checks replacements, latest-version recalculation, download withdrawal, tag and guide preservation, and rejection of concurrent changes.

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

Follow the update and audit walkthrough in [English](audit-openspec-drift-guide-en.md#3-install-or-update-the-skill) or [Spanish](audit-openspec-drift-guide-es.md#3-instala-o-actualiza-la-skill). It covers selecting a release, installing its files and starting the first historical audit.

Already updated? Copy the complete GitHub Copilot prompt in [English](audit-openspec-drift-guide-en.md#5-start-the-agent-and-request-the-audit) or [Spanish](audit-openspec-drift-guide-es.md#5-inicia-el-agente-y-solicita-la-auditoría).

<details>
<summary>Refresh the installed files from a selected release</summary>

The current skill release is v1.2.0. Use the selected release tag to refresh its installed files before the first audit. Review and preserve local customizations before replacing managed files.

From your application root, check the source repository and review local edits. Adjust `$Source` if you downloaded it elsewhere.

```powershell
$Project = (Get-Location).Path
$Release = 'v1.2.0'
$Source = Join-Path $HOME 'src\audit-openspec-drift'
git -C $Source remote get-url origin
git -C $Source describe --tags --exact-match HEAD
git -C $Source status --short
```

Check that the source is at tag `v1.2.0` with no local edits. Once the source is trusted and local work is safe, update the download and preview the installation.

```powershell
git -C $Source fetch origin tag $Release --no-tags
if ($LASTEXITCODE -ne 0) { throw 'Cannot fetch the selected release.' }
git -C $Source switch --detach $Release
if ($LASTEXITCODE -ne 0) { throw 'Cannot select the requested release.' }
git -C $Source describe --tags --exact-match HEAD
$Installer = Join-Path $Source 'Install-Skill.ps1'
& $Installer -ProjectPath $Project -Release $Release -Update -WhatIf
```

If the preview is correct, run `& $Installer -ProjectPath $Project -Release $Release -Update`. This replaces the nine managed files with the selected release. Preserve custom copies separately. Use `baseline-01` for the first audit.

</details>
