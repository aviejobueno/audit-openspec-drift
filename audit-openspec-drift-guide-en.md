# OpenSpec Drift Audit: a practical guide

[Español](audit-openspec-drift-guide-es.md) · [Project overview](README.md#english) · [Version catalogue](VERSIONS.md)

This guide explains how to prepare, run and understand a historical audit of an OpenSpec project. It is for product, engineering and quality teams. The installation examples use PowerShell 7 on Windows; a cross-platform alternative is included. This guide describes skill **v1.6.1** with stable OpenSpec **2.3.0 or later**, subject to the compatibility checks explained below.

[Prepare the project](#1-prepare-the-project-and-tools) · [Prompt arguments](#5-start-the-agent-and-request-the-audit) · [Audit workflow](#how-a-complete-audit-runs) · [Check completion](#8-confirm-completion-and-read-the-reports) · [Read the output](#9-read-and-interpret-the-audit-output)

<!-- obsolete-notices:start -->
Currently supported releases: **v1.5.0**, **v1.5.1**, **v1.6.0**, **v1.6.1**.

> [!WARNING]
> Obsolete releases. Check the [live version catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md).
> - **v1.4.0 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Superseded by v1.5.0, which supports compatible stable OpenSpec versions from 2.3.0 onward and stops with clear CLI incompatibility errors.
> - **v1.3.2 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Superseded by v1.4.0 with installed prompt entry points, explicit output-language selection and saved bounded Spec/change audits.
> - **v1.3.1 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Superseded by v1.3.2, which documents tagged ZIP installation and exposes the original Git checkout verification error.
> - **v1.3.0 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Superseded by v1.3.1, which fixes misleading installer errors for missing option values and removes hidden PowerShell session dependencies from installation instructions.
> - **v1.2.0 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Superseded by v1.3.0, which requires clear report writing and preserves readable narrative structure.
> - **v1.1.2 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Superseded by v1.2.0 with branch, commit and tracked-file recovery checks.
> - **v1.1.1 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.1.0 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Only v1.2.0 is supported; upgrade for branch, commit and tracked-file recovery checks.
> - **v1.0.1 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Superseded by v1.1.0 with cross-platform installation and Python TRX processing.
> - **v1.0.0 is obsolete.** Recommended release: **v1.5.0**. Recorded reason: Superseded by v1.0.1, which fixes Windows path resolution when comparing the project root with the OpenSpec root.
<!-- obsolete-notices:end -->

## Understand the result before you start

In specification-driven development, a specification describes an agreed product behavior. A **drift** occurs when the implemented behavior differs from that agreement. For example, a rule may say that cancelling a reservation frees a slot, while the application still prevents another customer from booking it.

Saved audits can cover all current Specs, one selected Spec, or one selected change. All three produce localized Markdown with the same evidence and Git protections. A **historical audit** examines the Git-tracked specifications under `openspec/specs/` and compares each requirement and scenario with the implementation and available tests, including areas that have not changed recently. It can identify undocumented behavior, unclear rules and missing evidence. It does not by itself establish when a discrepancy was introduced, and it does not automatically repair the product or rewrite its specifications.

The agent reviews the work; a local controller organizes it into batches and saves reports. Product owners help clarify the intended behavior and decide whether a finding requires a code fix, a specification change or a new test. Engineering and QA inspect the supporting evidence. A completed audit can still leave behavior unverified.

Choose one approved agent for the first audit. The installer and TRX reader have passed basic checks on Windows, macOS and Linux. A synthetic historical audit was completed with Codex; interactive end-to-end testing with GitHub Copilot and Claude Code remains pending. Model output and coverage need human review.

## 1. Prepare the project and tools

Open the root of the application containing `openspec/specs/`. Use an account, model and environment approved for the project; a local report does not mean model processing stays on your computer. Arrange approved local tests and synthetic data before asking the agent to execute them. Tests may need the project's own toolchains and previously installed dependencies.

The following checks use PowerShell **7 or later** (`pwsh`) in the project root. Use it for the agent’s UTF-8 batch submissions too; Windows PowerShell 5.1 is not the documented submission environment. You also need Git, Node.js 22.20.0 or later and stable OpenSpec 2.3.0 or later. Python 3 is required for reading .NET VSTest TRX reports; the controller calls `python` on Windows and `python3` on macOS/Linux.

```powershell
$Project = (Get-Location).Path
$Project
$PSVersionTable.PSVersion
Test-Path -LiteralPath (Join-Path $Project 'openspec/specs') -PathType Container
git --version
node --version
openspec --version
python --version
```

The path must be your application root, the folder check must return `True`, and OpenSpec must report a stable version of `2.3.0` or later. If you already installed the skill, inspect the relevant folder before replacing its managed core and prompt files. Save customizations separately. `git status --short` shows uncommitted changes but cannot identify customizations already committed to Git.

| Agent | Core folder | Prompt file |
| --- | --- | --- |
| GitHub Copilot | `.github/skills/audit-openspec-drift/` | `.github/prompts/audit-openspec-drift.prompt.md` |
| Codex | `.agents/audit-openspec-drift/` | `.agents/prompts/audit-openspec-drift.prompt.md` |
| Claude Code | `.claude/skills/audit-openspec-drift/` | `.claude/prompts/audit-openspec-drift.prompt.md` |

### Understand OpenSpec compatibility

**2.3.0 is the minimum version, not the only permitted version.** Stable versions such as 2.3.1, 2.5.0 or a later major version may be used if they still provide the interfaces needed by this skill. Versions below 2.3.0, prereleases such as `2.4.0-rc.1` and unrecognized version strings are rejected. A higher number alone does not guarantee compatibility.

When a new audit starts, the controller:

1. Reads the installed OpenSpec version and checks the minimum.
2. Checks that `context`, the Spec and active/archived change inventories, strict validation and applicable Spec details can return the JSON fields the audit consumes. Additional fields are accepted; missing fields, changed types, invalid JSON or unavailable required commands stop planning.
3. Records the actual OpenSpec version in `plan.json` and in Markdown report metadata. It never labels a newer CLI as 2.3.0.
4. Requires that same version before further review, test execution or batch acceptance. If you change OpenSpec during an audit, restore its recorded version to resume, or start a new audit with a new ID. `status` and `rebuild` can read/regenerate existing reports without OpenSpec; they do not prove compatibility or resume review.

For example, if a later release changes a required response format, the terminal shows an error starting with `OpenSpec 3.0.0 is incompatible with Audit OpenSpec Drift`, names the failing command and explains that the audit has stopped. No batch is reviewed or accepted after that error. An interrupted attempt may leave its output folder and baseline backups; that is not a completed audit. If a command cannot execute, also check project configuration, the CLI installation and permissions before blaming the version. An invalid Spec reported by a working validator is a document issue to investigate, not an incompatible OpenSpec version.

For Product, this means: **the audit stops when its tools cannot provide reliable inputs; it does not turn a technical failure into a claim that the product complies.** Read the complete error, use a compatible stable OpenSpec version >= 2.3.0 or an updated skill, and start again with an unused ID. Do not ask the agent to bypass the controller. No automatic CLI upgrade or downgrade is performed. The runtime checks cover the interfaces actually consumed, not every OpenSpec feature or the meaning of all future responses.

## 2. Download the chosen release

A release tag fixes the skill version and its documentation. Check the [live catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md) before choosing a supported release; obsolete releases are retained for historical reference. This walkthrough uses **v1.6.1**.

Use the **ZIP for the exact release tag** as the normal installation source. It contains the versioned files without Git's internal checkout data. The installer checks the requested version against the skill metadata and checks the managed source files before copying them. It does not need to launch Git to verify a downloaded ZIP. This avoids checkout-verification problems during installation; the audit itself still requires Git to protect its baseline.

There are two different folders: **your application**, where the audit will run, and **the extracted ZIP**, which supplies the installer. Keep the download outside the application. You can perform this entire download step in a separate terminal outside the company repository.

Copy the complete block below into PowerShell 7. It downloads the tagged ZIP from GitHub into your operating system's temporary folder and extracts it. It reuses an existing extraction without overwriting it; if a previous attempt is incomplete, follow the error message rather than deleting folders automatically.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $Release = 'v1.6.1'
    $DownloadRoot = Join-Path ([System.IO.Path]::GetTempPath()) "audit-openspec-drift-$Release-zip"
    $Source = Join-Path $DownloadRoot ("audit-openspec-drift-" + $Release.Substring(1))
    $Archive = "$DownloadRoot.zip"
    $Url = "https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/$Release.zip"

    if (-not (Test-Path -LiteralPath $DownloadRoot)) {
        if (Test-Path -LiteralPath $Archive) { throw 'A previous ZIP download exists. Use a new DownloadRoot or extract that ZIP manually.' }
        Invoke-WebRequest -Uri $Url -OutFile $Archive
        Expand-Archive -LiteralPath $Archive -DestinationPath $DownloadRoot
    }
    if (-not (Test-Path -LiteralPath (Join-Path $Source 'Install-Skill.mjs') -PathType Leaf)) {
        throw 'Installer not found in the extracted ZIP. Check the extraction folder before continuing.'
    }
    Write-Host "Selected release: $Release"
    Write-Host "Source folder: $Source"
    Write-Host 'The release ZIP is ready. Continue with step 3.'
}
```

The output shows `Selected release: v1.6.1` and the extracted **Source folder** containing `Install-Skill.mjs`. The ZIP has a top-level folder named `audit-openspec-drift-1.6.1`; this is why the source folder is one level below the extraction destination. Step 3 calculates the same path independently, so it also works in a new terminal.

If browser downloads are easier or required by company policy, download the [v1.6.1 ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.6.1.zip), extract it outside the application, and open the extracted folder containing `Install-Skill.mjs`. Copy that folder's absolute path into `$Source` in step 3. Use the exact tagged download rather than the Code menu's ZIP of `main`, whose content can change.

Advanced users may use a clean Git checkout of the exact tag instead. Set `$Source` in step 3 to its root. For a Git checkout, the installer also verifies HEAD, the release tag and the managed-file status. Keep its `.git` data intact. If verification fails, the installer reports the failing command and Git's diagnostic before copying any files; use the supported tagged ZIP route if checkout verification is unavailable in your environment.

## 3. Install or update the skill and prompt

Installation copies the audit core and its prompt launcher into the application. It does not start an audit or change application code or Specs. Use the same procedure for a first install and an update.

### 3.1 Choose the application, agent and output language

Open PowerShell 7 in the application root containing `openspec/specs/`. The block below defines all its own variables, so a new terminal is fine. Review these settings:

| Setting | Meaning |
| --- | --- |
| `$Project` | Application root; defaults to the current folder. You can supply a quoted absolute path. |
| `$Release` | Exact release tag, matching the ZIP downloaded in step 2. |
| `$Agent` | `copilot`, `codex` or `claude`; installation is separate for each agent. |
| `$Language` | Required output language, for example `en`, `es-ES`, `fr` or `ja`. Choose it explicitly on every install and update. |
| `$Source` | Extracted release folder containing `Install-Skill.mjs`; the default matches step 2. |
| `$Apply` | `$false` previews; `$true` installs. |

The installer manages 19 core files and one prompt. Claude also receives a small command launcher. Save any local customizations before replacing managed files. Other application files and existing audit runs are preserved.

### 3.2 Preview, then apply

Copy the whole block, from `& {` to its closing `}`. Keep `$Apply = $false` first. Check the displayed application, core and prompt paths. Then change only `$Apply` to `$true` and rerun the complete block.

```powershell
& {
    $ErrorActionPreference = 'Stop'
    $Project = (Get-Location).Path
    $Release = 'v1.6.1'
    $Agent = 'copilot'
    $Language = 'es-ES'
    $Source = Join-Path ([System.IO.Path]::GetTempPath()) ("audit-openspec-drift-$Release-zip/audit-openspec-drift-" + $Release.Substring(1))
    $Apply = $false

    if ($PSVersionTable.PSVersion.Major -lt 7) { throw 'Use PowerShell 7 or later (pwsh).' }
    $CoreFolders = @{ copilot = '.github/skills/audit-openspec-drift'; codex = '.agents/audit-openspec-drift'; claude = '.claude/skills/audit-openspec-drift' }
    $PromptFiles = @{ copilot = '.github/prompts/audit-openspec-drift.prompt.md'; codex = '.agents/prompts/audit-openspec-drift.prompt.md'; claude = '.claude/prompts/audit-openspec-drift.prompt.md' }
    if (-not $CoreFolders.ContainsKey($Agent)) { throw 'Choose copilot, codex or claude.' }
    if (-not (Test-Path -LiteralPath (Join-Path $Project 'openspec/specs') -PathType Container)) { throw 'Project must be the application root containing openspec/specs.' }
    $Installer = Join-Path $Source 'Install-Skill.mjs'
    if (-not (Test-Path -LiteralPath $Installer -PathType Leaf)) { throw 'Complete step 2 or correct Source.' }
    $null = Get-Command node -ErrorAction Stop
    $Skill = Join-Path $Project $CoreFolders[$Agent]
    $PromptFile = Join-Path $Project $PromptFiles[$Agent]
    $Controller = Join-Path $Skill 'scripts/audit.mjs'
    Write-Host "Project: $Project"
    Write-Host "Core: $Skill"
    Write-Host "Prompt: $PromptFile"
    $InstallArgs = @('--project', $Project, '--release', $Release, '--agent', $Agent, '--language', $Language, '--update')
    if (-not $Apply) { $InstallArgs += '--dry-run' }
    & node $Installer @InstallArgs
    if ($LASTEXITCODE -ne 0) { throw 'Installation or preview failed. Read the installer message above.' }
    if (-not $Apply) { Write-Host 'Preview only. Check the paths, then set Apply to $true and rerun this entire block.'; return }
    & node $Controller --version
    if ($LASTEXITCODE -ne 0) { throw 'The installed controller could not report its version.' }
    if (-not (Test-Path -LiteralPath $PromptFile -PathType Leaf)) { throw 'The installed prompt is missing.' }
    $Settings = Get-Content -LiteralPath (Join-Path $Skill 'settings.json') -Raw | ConvertFrom-Json
    Write-Host "Output language: $($Settings.outputLanguage)"
    Write-Host 'Installation verified. Review and commit the installed files before starting an audit.'
}
```

Expect `Preview ...` without destination writes in preview mode. After applying, expect `Installed ...`, `audit-openspec-drift v1.6.1` and the selected output language. Resolve any error before auditing. Review and commit installation changes using your team's normal process before establishing the clean audit baseline.

**Updating an existing Codex installation:** with `--update`, the installer moves the old `.agents/skills/audit-openspec-drift/` folder to `.agents/audit-openspec-drift/` and preserves custom files inside it. This keeps the core outside Codex's discovered skills. A preview reports the move without performing it. If both folders already exist, installation stops for review instead of merging or deleting either copy. Commit the move with the rest of the update.

### 3.3 Understand the saved language

The choice is saved in `settings.json` next to the installed `SKILL.md`. Every new audit uses it for report headings, warnings and explanatory text. English and Spanish catalogues are included. For another language, the agent translates the controller's catalogue and prepares it before starting; a missing or incomplete catalogue stops the audit instead of falling back to English. Translation quality still requires editorial review.

Each plan freezes its language and catalogue. Changing the installation setting affects new runs; resume and rebuild retain the saved language. JSON keys, enum values, paths and filenames stay stable in English. Source titles, raw evidence and recovery backups keep their original wording or bytes. The language of the prompt or chat does not select the report language.

### 3.4 Alternative without PowerShell

On macOS or Linux, enter the extracted release folder, replace the application path, agent and language, and preview first:

```sh
node Install-Skill.mjs --project "/absolute/path/to/project" --release v1.6.1 --agent codex --language es-ES --update --dry-run
node Install-Skill.mjs --project "/absolute/path/to/project" --release v1.6.1 --agent codex --language es-ES --update
```

Run the second command after reviewing the preview. PowerShell 7 can also run the same blocks on all three systems. The optional Copilot-only `Install-Skill.ps1` wrapper requires `-ProjectPath`, `-Release` and `-Language`; `-Update` replaces managed files and `-WhatIf` previews through the same Node installer.

## 4. Establish the audit scope and baseline

Start at the Git repository root on an attached branch and commit with no tracked or staged changes. Only Git-tracked specifications are audited; excluded untracked specifications are reported as a coverage limitation. The controller records the branch and commit and backs up supported tracked files under the audit run.

This recovery happens after a change; it is not write prevention and cannot undo changes to untracked files, external databases or services. The controller stops rather than switching branches or resetting the Git index if branch, commit, index, backup integrity or restoration cannot be verified. Separate OpenSpec stores, tracked symbolic links, submodules and unsupported index flags are not supported. Use only approved tests and resources.

From the application root, compare OpenSpec's inventory with the Markdown files physically present, including supplementary documents and subfolders:

```powershell
openspec context --json
openspec list --specs --json
Get-ChildItem -LiteralPath './openspec/specs' -Recurse -File -Force |
    Where-Object Extension -In '.md', '.markdown' | Select-Object -ExpandProperty FullName
openspec validate --all --strict --json
git rev-parse --show-toplevel
git branch --show-current
git rev-parse HEAD
git status --porcelain=v1 --untracked-files=no
Test-Path -LiteralPath './.audit-openspec-runs/baseline-01'
```

Investigate missing documents and validation warnings. Structural validation alone does not establish that the code follows a requirement. The Git root must be the application root you selected in step 3, the branch must not be empty, and the tracked-status command must show nothing. Record that branch and commit and keep the baseline stable during the run. A commit does not capture ignored configuration, installed dependencies or external data: record relevant environment limitations separately.

`baseline-01` is an example run ID. For a new audit the last command must return `False`. If it returns `True`, choose another unused ID and replace it consistently in the prompt, commands and paths. Do not have multiple agents work concurrently on the same run. Use separate IDs for independent audits; a stopped run can be resumed from its saved state on the same baseline.

### What happens to tracked files in v1.6.1

The reference is the local branch and commit, not the latest remote commit. Another developer updating `origin/main` does not interrupt this audit while your local branch and commit stay unchanged.

| Situation | Controller behavior |
| --- | --- |
| Tracked or staged changes before starting | Refuses to start; the developer resolves them first. |
| A test changes or deletes a tracked file | Preserves changed contents under `recovery/`, restores the original and marks that execution inconclusive. |
| A runner fails after changing tracked files | Attempts restoration before returning the failure. |
| An active batch changes tracked files | Restores them before accepting a submission; asks for a fresh review of the affected batch. |
| Branch, commit or index changes | Stops without an automatic checkout or reset. |
| Interrupted execution | Uses its recovery marker on resume; repeats affected work after recovery. |
| Missing, damaged or unverifiable backup | Stops; it cannot safely promise restoration. |
| New untracked files or ignored build outputs | Leaves them alone; they are outside the agreed protection. |

The run folder contains `tracked-baseline/` backups, recovery markers and, when needed, a `recovery/` folder with the detected contents before restoration. These are local audit artifacts and may contain confidential source. Bounded Spec/change audits also back up all supported tracked files to preserve the same repository-wide protection; account for this storage cost. Keep the entire folder ignored and untracked; do not share it publicly. The controller does not stage, commit or push reports.

Complete any skill installation commit before this check. Reserve the local checkout for the audit: its automatic restoration cannot distinguish a test's edit from your own simultaneous edit. Only use trusted tests; recovery of tracked files cannot undo external side effects or guarantee detection of changes made and reverted between checks.

## 5. Start the agent and request the audit

The installed **prompt** is now the entry point. Its full text lives in `audit-openspec-drift.prompt.md`, so you do not need to copy a long request from this guide. The core declares `user-invocable: false`; it remains available to the agent after the prompt establishes the scope. Hiding it is a menu/discovery setting, not a security sandbox.

### 5.1 Invoke the installed prompt

- **GitHub Copilot:** reload VS Code and open a fresh local Agent chat in the application workspace. Run `/audit-openspec-drift baseline-01`. The command belongs to `.github/prompts/audit-openspec-drift.prompt.md`, not to the hidden core. Current VS Code prompt-file execution requires the **Local harness**; other harnesses need the file-reference route below. See [VS Code prompt-file support](https://code.visualstudio.com/docs/agent-customization/prompt-files).
- **Claude Code:** restart the project session after installation and run `/audit-openspec-drift-prompt baseline-01`. The installed `.claude/commands/audit-openspec-drift-prompt.md` passes the arguments to `.claude/prompts/audit-openspec-drift.prompt.md`. The suffix avoids a name conflict with the hidden core. See [Claude command and skill behavior](https://code.claude.com/docs/en/skills).
- **Codex:** start a project session and send: **Read `.agents/prompts/audit-openspec-drift.prompt.md` and execute it with scope `baseline-01`.** Attach that file if your client supports file context. The core is at `.agents/audit-openspec-drift/`, outside Codex's discovered skills; there is no project `.prompt.md` slash-command registration claimed here. See [Codex skill discovery](https://learn.chatgpt.com/docs/build-skills).

For a client without native prompt-file execution, use the same file-reference sentence with the prompt path installed for that agent. This loads the same request; do not invoke the core directly. Prompt discovery and automated installation checks do not prove that a particular client/model follows every instruction: review the agent's tool activity and reports.

### 5.2 Choose the scope and parameters

Section 5.4 explains doctor, static-only review, comparison, decisions and task export. The existing scope arguments below remain valid.

The `argument-hint` line is the short usage reminder shown by the prompt. It describes **what you want to review** and **whether you want a new review, a continuation or a progress check**. You do not need to understand code to make these choices.

These are arguments you write in the agent's **chat**, after the prompt name. They are not PowerShell commands. The examples below use Copilot's `/audit-openspec-drift` entry point from section 5.1. Example feature names are illustrative: replace them with names that exist in your project.

#### 5.2.1 Read the notation without typing its symbols

The hint offers five request forms:

```text
baseline-NN
spec TARGET [RUN_ID]
change TARGET [RUN_ID]
resume RUN_ID [spec TARGET | change TARGET]
status RUN_ID [spec TARGET | change TARGET]
```

This block explains the notation; it is not a request to paste into the chat unchanged.

| Part of the hint | Plain-language meaning | What you actually write |
| --- | --- | --- |
| `baseline-NN` | A new complete audit, with a number that names this execution. | `baseline-01`, for example. |
| `spec`, `change`, `resume`, `status` | The action you choose. These words are literal keywords. | Keep the chosen word as shown. |
| `TARGET` | The particular Spec or change you want to review. | An existing name or project-relative path, not the word `TARGET`. |
| `RUN_ID` | The name of one audit execution: its work, saved progress and results. | `review-01`, or the exact ID returned earlier by the agent. |
| `[ ... ]` | A part that can be omitted in the circumstances explained below. | Omit the brackets themselves. |
| The vertical bar between alternatives | Choose one option, rather than combining all of them. | Choose `spec TARGET` or `change TARGET` when identifying a bounded run. |
| The outer angle brackets in `argument-hint` | Enclose the list of available request forms. | Do not type the angle brackets or `argument-hint:`. |

**Important:** in `resume` and `status`, the target selector is omitted for a historical audit, but **required for an audit of one Spec or change**. The square brackets in the short hint do not mean that a bounded run can be identified by its ID alone.

#### 5.2.2 Distinguish the target from the execution ID

Think of the **target** as the subject of a review, and the **run ID** as the name on the folder for one review of that subject.

For example, `booking-cancellation` could be the Spec describing how customers cancel a reservation. You might review it today as `review-01` and again later as `review-02`. The target stays the same; the execution ID changes so both sets of results are kept.

A run ID is **not** a Spec name, change name, Git branch, commit or skill version. It does not choose which code revision is reviewed. The audit uses the current clean local branch and commit and records them. Starting another run does not automatically compare its results with a previous run.

For a new Spec or change audit, `RUN_ID` is optional. If you omit it, the workflow assigns a new ID and the agent tells you what it is. Copy that ID and the target if you will need to check or continue the review. If you supply an ID, choose one unused within that target's output folder. Use letters, digits, hyphens or underscores, start with a letter or digit, and keep it within 81 characters. A simple name such as `review-01` is enough; avoid spaces, dots and slashes.

For `resume` and `status`, the ID is mandatory: copy the **exact ID of the existing run**, not a new one. The same text, such as `review-01`, can occur under different targets; that is why a bounded request also identifies the Spec or change.

#### 5.2.3 `baseline-NN`: start a complete historical audit

Choose this when the business question is: **“How well does the implemented product match all our current Specs?”** It reviews every Git-tracked current Spec under `openspec/specs/`, including product areas that have not changed recently.

`baseline-` is a literal prefix. Replace `NN` with a number containing at least two digits. For your first complete audit, write:

```text
/audit-openspec-drift baseline-01
```

Here, `baseline-01` is both the request for a complete audit and its run ID. There is no separate `TARGET` or additional `RUN_ID` to append. Reports go to `.audit-openspec-runs/baseline-01/`; start reading with `summary.md`.

For another complete audit, choose an unused name such as `baseline-02`. The numbers distinguish executions; they are not product versions and do not request an older Git commit. The controller does not switch branches or retrieve another revision because you chose a different number.

If `baseline-01` already exists, choose another ID for new work or use `resume baseline-01` to continue the existing work. Repeating the new-audit request is not a way to overwrite its results or restart it from zero.

#### 5.2.4 `spec TARGET [RUN_ID]`: review one existing Spec

Choose this when you want to answer: **“Does this particular agreed behavior match the application?”** For example, Product might want to review cancellation rules before changing an offer, without auditing the entire platform.

`spec` selects this type of review. `TARGET` identifies one Spec. These two forms identify the same example file:

| Value for `TARGET` | What it identifies |
| --- | --- |
| `booking-cancellation` | The capability name: the product feature described in `openspec/specs/booking-cancellation/spec.md`. |
| `openspec/specs/booking-cancellation/spec.md` | The same Spec, written as an explicit path relative to the application root. |

Use the actual capability or Markdown path in your project. Keep forward slashes in paths, including on Windows. The selected file must exist and be tracked in Git. Its relevant implementation and tests may be elsewhere in the application; the review follows them as evidence, while keeping audited Spec coverage limited to the selected file.

To choose a readable execution ID yourself:

```text
/audit-openspec-drift spec booking-cancellation review-01
```

This writes the main report to `.audit-openspec-runs/specs/booking-cancellation/review-01/report.md`, alongside the supporting reports and saved progress. The review covers the requirements and scenarios in that Spec, not every Spec in the product.

To have an ID assigned instead, use `/audit-openspec-drift spec booking-cancellation`. Keep the ID and exact output path reported by the agent. The existing `capability` keyword is an alias for `spec`; if you use it to start a review, still use `spec TARGET` when later resuming or checking that run.

**Auditing the same Spec again**

A previous audit does not prevent you from reviewing the same Spec again. The distinction is between **another review of the same subject** and **continuing the same execution**:

| Request for an already reviewed Spec | What happens to the results |
| --- | --- |
| You omit `RUN_ID`. | A new execution ID is assigned. The new review has its own folder and the previous results remain intact. |
| You supply a new, unused `RUN_ID`. | A separate audit starts with that name. Earlier executions for the Spec are preserved. |
| You supply the ID of an existing audit for that Spec. | The new-audit request is rejected. It does not overwrite the saved results or implicitly resume the existing audit. |

For example, suppose `booking-cancellation` was already audited as `review-01`. To audit it again, request a different execution:

```text
/audit-openspec-drift spec booking-cancellation review-02
```

Both sets of reports are retained:

```text
.audit-openspec-runs/specs/booking-cancellation/
  review-01/
    report.md
  review-02/
    report.md
```

The new execution reviews the current clean local revision and creates its own plan and results. **It does not automatically compare its findings with the previous audit.** A new ID keeps the executions separate; it is not a request for a comparison or for a different code revision.

If `review-01` was interrupted and you want to continue that work instead of starting another review, use:

```text
/audit-openspec-drift resume review-01 spec booking-cancellation
```

This retains that execution's saved progress, scope and output language and requires its recorded Git baseline. A completed audit is not restarted by `resume`; choose a new ID when you want a fresh review. The detailed continuation rules are in [section 5.2.6](#526-resume-run_id--continue-interrupted-work).

#### 5.2.5 `change TARGET [RUN_ID]`: review one proposed or active change

Choose this when the business question is: **“How does the implementation line up with the work described in this change?”** A Spec describes current agreed behavior; a change describes an intended addition, modification, removal or rename. A proposal is not automatically approved or implemented.

`change` selects this review. `TARGET` identifies the change directory, for example:

| Value for `TARGET` | What it identifies |
| --- | --- |
| `add-free-cancellation` | The change under `openspec/changes/add-free-cancellation/`. |
| `openspec/changes/add-free-cancellation` | The same directory, written explicitly relative to the application root. |

The review covers the tracked Markdown available in that change, including proposal, design, tasks and delta specs. Here, “delta” means the requirements the change intends to add, modify, remove or rename. Current Specs can supply context; they do not become additional audited scope. Missing documents or evidence must be explained rather than treated as success.

For example:

```text
/audit-openspec-drift change add-free-cancellation review-01
```

The main report is `.audit-openspec-runs/changes/add-free-cancellation/review-01/report.md`. If you omit `review-01`, the workflow assigns a new execution ID and reports it. Reviewing the change does not apply it, synchronize Specs, archive it or edit application code.

If you deliberately want to review an archived change, supply its exact project-relative archive directory. Copy the real path from the project; do not ask the agent to guess an archive date or select among similarly named changes.

#### 5.2.6 `resume RUN_ID [...]`: continue interrupted work

Choose this when a review **already started but did not finish**, for example because the agent session ended. It continues from saved progress instead of starting another audit. Previously accepted batches are retained; unfinished work may need to be reviewed again.

The request must identify the same execution and, for a bounded audit, the same target:

| Existing review | Request in Copilot chat |
| --- | --- |
| Complete historical audit named `baseline-01` | `/audit-openspec-drift resume baseline-01` |
| Spec `booking-cancellation`, execution `review-01` | `/audit-openspec-drift resume review-01 spec booking-cancellation` |
| Change `add-free-cancellation`, execution `review-01` | `/audit-openspec-drift resume review-01 change add-free-cancellation` |

Notice the order: **`resume`, then the saved ID, then the target type and target when required**. The starting form `spec TARGET RUN_ID` uses a different order because it creates new work.

Resume keeps the saved scope and output language and requires the recorded Git branch and commit. It may recover tracked files and regenerate reports as described in [step 7](#7-resume-an-interrupted-audit). It is therefore an action that continues the review, not merely a question about progress. If the run is already complete, resume is not a request for a fresh audit; choose a new ID when you want a new review.

#### 5.2.7 `status RUN_ID [...]`: ask for progress without continuing

Choose this when the business question is simply: **“How far has this review progressed?”** It reads the saved state and answers in the chat. It does not run tests, resume batches, create reports or rebuild existing reports.

Use the same identifying information as for resume, replacing the action with `status`:

| Existing review | Request in Copilot chat |
| --- | --- |
| Historical audit `baseline-01` | `/audit-openspec-drift status baseline-01` |
| Spec audit `review-01` for `booking-cancellation` | `/audit-openspec-drift status review-01 spec booking-cancellation` |
| Change audit `review-01` for `add-free-cancellation` | `/audit-openspec-drift status review-01 change add-free-cancellation` |

Use `status` to read progress and `resume` when you want the agent to continue. Neither creates a new execution. Copy the ID and target from the agent's earlier message or the saved run folder; do not infer them from a similarly named report.

#### 5.2.8 Use the same arguments with the other agents

The scope arguments have the same meaning for all three agents. Only the entry point differs. These examples request the **same** Spec review; choose the one for your installed agent:

| Agent | What to send in its chat |
| --- | --- |
| GitHub Copilot, with native prompt execution available | `/audit-openspec-drift spec booking-cancellation review-01` |
| Claude Code | `/audit-openspec-drift-prompt spec booking-cancellation review-01` |
| Codex | Read `.agents/prompts/audit-openspec-drift.prompt.md` and execute it with scope `spec booking-cancellation review-01`. |

Use the client setup and file-reference alternatives in section 5.1. For a different mode, replace the scope portion with the desired `baseline-NN`, `change`, `resume` or `status` form; do not change the installed prompt file.

If you invoke the prompt without arguments, it asks you to choose the scope before inspecting the project or writing files. Likewise, `spec` without a target, `resume` without an ID, or a bounded continuation without its target needs clarification. Such an incomplete request must not silently become a full-product audit.

These arguments do not choose the report language, Git branch, model or OpenSpec version. The report language comes from installation for a new run and from the saved plan for a continuation, as explained in [step 3.3](#33-understand-the-saved-language). All saved audits keep the protections in step 4 and propose corrections separately from the review.

### 5.3 What to check as the audit starts

Confirm the selected scope, branch, commit, run ID and output language. The agent checks each requirement and scenario against implementation and approved execution evidence, saves batches, and completes a final review of the selected scope. A Spec or change audit uses the same evidence and Git protections as a historical audit; it does not just collect references. A change review distinguishes ADDED, MODIFIED, REMOVED and RENAMED deltas from current requirements and does not apply or archive the change.

The supplied prompt includes a multitenant Angular/.NET 10/Azure product context. Confirm that it applies to your application; if it differs, state the real context with the request. This is review context, not permission to access Azure or production. The clear-report standard applies in every output language.

### 5.4 Use the additional review tools

These tools support the same purpose: find and explain differences between agreed requirements and implemented behavior. They do not correct the application or its Specs. Use the installed prompt from step 5.1; the examples below are chat arguments, not terminal commands. Copilot uses `/audit-openspec-drift`; Claude uses `/audit-openspec-drift-prompt`; with Codex, ask it to read the installed prompt and apply the same arguments.

| Request after the prompt name | What happens |
| --- | --- |
| `doctor` | Inspect prerequisites and explain readiness without saving a diagnostic report or running application tests. |
| `doctor check-01` | Save the same assessment under `diagnostics/check-01/`. Choose an unused diagnostic ID. |
| `static baseline-03` | Start a complete saved review with project test execution disabled. |
| `static spec booking review-03` | Start the same static-only review for one Spec. `static change add-booking review-03` selects one change. |
| `compare baseline-01 baseline-02 comparison-01` | Read two completed audits and save a separate comparison. |
| `decide baseline-02` | Record a user-supplied Product clarification or follow-up decision. The agent asks for missing target/decision/rationale. |
| `export baseline-02` | Generate local Markdown task proposals from accepted findings. No issue is created remotely. |

**Readiness before a long audit.** Doctor checks Node.js, Git, the attached clean baseline, OpenSpec interfaces, output language, likely test projects and backup capacity. `ready` means the inspected prerequisites are available; it does not prove that the product complies. `ready_with_limitations` explains unavailable or unsupported test layouts. `blocked` identifies a prerequisite to resolve. Doctor does not install dependencies, change Git settings or run the tests. A diagnostic saved with an ID contains the selected report language. Other languages use the same complete catalogue preparation as an audit, with `--area diagnostics` instead of an audit scope. For a console-only diagnostic, the agent can instead supply that translated catalogue on stdin using `doctor --catalog stdin`, without saving files.

**Clear reasons for unresolved behavior.** Results distinguish no suitable test, an unsupported runner, a missing dependency, an ambiguous test, an unmapped assertion, a skipped case, an environment/report failure, conflicting runs or an unclear rule. A successful test with an unsupported layout is different from a reproducible assertion failure. Diagnostic attempts are stored separately and never count as passing business evidence. Raw test stdout/stderr are still suppressed; receipts retain the approved command, normalized outcomes and machine reason codes.

**One obligation per required effect.** If cancelling a booking must refund the payment and release capacity, the reviewer records two obligations even when both appear on one line. Each describes its condition, expected result, prohibited side effects and original source lines. A verified result needs direct passing evidence for every declared obligation and verified child scenarios for a full requirement. A reproduced failing assertion can establish a discrepancy while leaving other effects unproven. The controller checks the declared structure; the agent and team must still review whether the interpretation is complete. An older-shaped unresolved submission stays visibly unmapped, with partial coverage.

**Static-only audits with saved reports.** The `static` prefix freezes that policy in the new run. The controller rejects observations and adapters for it. The agent must also avoid running tests directly. Read code and existing assertions, save the batches and explain provisional findings; do not label them verified or confirmed drift. Resume uses the saved mode. Start a different run to choose another mode.

**Reverse review of public behavior.** The plan proposes heuristic candidates for endpoints, screen routes, background jobs and events. They can contain false positives and omissions. The reviewer reads each location, maps it to in-scope requirements or records an unspecified, uncertain or out-of-scope behavior. Missed candidates can be added from tracked source. The append-only review history and current inventory make the reasoning traceable; an unspecified behavior is a gap to investigate, not proof of a product defect.

**Compare audits without losing earlier results.** Both audits must be complete and belong to the same project. For a selected Spec, use folder references such as `compare specs/booking/review-01 specs/booking/review-02 comparison-02`. References are relative to `.audit-openspec-runs/` and use forward slashes on every operating system. The comparison reads original source backups and identities rather than sequential entry numbers. It separates new/persistent discrepancies, new passing evidence, changed rules or scope, uncertain matches and missing evidence. A previously confirmed issue followed by missing evidence is not a demonstrated fix. A renamed or removed rule is not automatically a corrected defect. Additional findings need manual comparison. Different recorded environments limit interpretation; the report does not prove what is deployed.

**A clearer Product handover.** The existing summary.md presents the main expected/observed behaviors, evidence and next decisions. It separates confirmed discrepancies, suspected issues, missing evidence and unclear rules. It does not invent business consequences, ownership or deadlines.

**Decisions and local task proposals.** Supply the saved audit, target entry/finding, decision and rationale. Decisions can request investigation, accept a follow-up action, clarify Product intent or record a reviewer's false-positive opinion. Supply an owner/action only when known. Decisions append to the run; they never erase a finding or upgrade evidence. Export creates proposals under `actions/` for separate approval. These operations can use a completed v1.6 audit after the project revision changes because they read saved records. They do not resume review or restore tracked files. v1.5.x reports remain readable and comparable; new decision/export records require a v1.6 audit.

All report prose follows the saved language. Comparisons use the installed output language and their own frozen catalogue; original titles, paths and quoted evidence keep their original text. For an additional comparison language, prepare its catalogue with `prepare-language --area comparisons --id COMPARISON_ID`. Detailed controller JSON contracts are in the installed [extended workflow reference](.github/skills/audit-openspec-drift/references/features.md).

## How a complete audit runs

This is the working sequence followed after the prompt invocation in step 5. For a bounded audit, inventory and final reconciliation stay inside its selected Spec or change; every controller call keeps the returned scope selector and run ID. Historical audits cover all current Specs. The same controller is used with all three agents. **The agent reads and reasons; the controller checks and records.** Starting the skill does not start a background service or a GitHub Actions audit. The agent must keep making the required controller calls during its session.

```mermaid
flowchart TD
    A["audit: baseline and inventory"] --> B["review: analyse the next batch"]
    B -->|Suitable approved test| C["observe: capture the execution"]
    B -->|No suitable test| D["save: validate and persist the review"]
    C --> D
    D --> E{"More review batches?"}
    E -->|Yes| B
    E -->|No| F["reconcile: final review across capabilities"]
    F --> G["save: validate the final review"]
    G --> H["complete: reports and final Git checks"]
```

The diagram shows successful progression. A failed validation, changed baseline or interrupted execution can stop it; the recovery rules in steps 4 and 7 take precedence.

| Stage | What happens and why |
| --- | --- |
| Start and protect the reference | The agent checks that the requested ID is unused and calls `audit --id baseline-01 --batch-size 8` through the installed controller. The controller checks the OpenSpec minimum version and required CLI interfaces, the root and Git baseline and saves tracked-file backups. An existing ID is rejected; resume is a separate explicit request. |
| Build the inventory and batches | The controller compares the CLI inventory with tracked `.md` and `.markdown` files recursively, including supplementary documents. Recognized scenarios and full requirements get separate entry IDs; source issues get manual entries or warnings. Each document is split into batches of at most eight entries with scenarios before their parent requirement. Capabilities are ordered using name-based priority hints, and a final review batch is appended (cross-capability for a historical audit, target-specific otherwise). The agent still checks that nothing was omitted. |
| Investigate the next task | The controller returns `action: review` and the exact entries. The agent reads the original specification, traces implementation and existing tests, checks exceptions and forbidden effects, and looks for public behavior without a corresponding rule. A task excerpt may be shortened; it never replaces reading the complete source. |
| Capture suitable executions | When an approved existing test can prove an effect, the agent calls `observe` with its runner, project and target file. This does not advance the batch. The controller runs the target, parses the result and stores a normalized execution receipt. A failure relevant to the rule must be repeated in a distinct execution. If there is no suitable test, the review continues with an explicit evidence gap. |
| Reach a supported conclusion | The agent maps each effect to the exact test and assertion and explains why that assertion would catch a defect. `Verified` requires passing evidence for all detected effect lines and, for a full requirement, verified child scenarios. `Confirmed drift` requires the same failing assertion in two executions and a justified product-behavior explanation. Static concerns, missing checks and ambiguous intent remain unresolved. |
| Validate and save the batch | The agent sends one complete JSON submission to `save --id baseline-01` on standard input, following the installed batch protocol. The controller checks entry IDs, required fields, source references and conclusive proofs against its receipts. It checks the baseline, restores tracked changes when applicable and returns an error if restoration was needed; the agent must review the affected work again before retrying. An accepted batch is saved as JSON and Markdown; aggregate reports are regenerated. A rejected submission leaves the batch pending. |
| Reconcile the whole audit | After ordinary batches, the controller returns `action: reconcile`. The agent independently compares the physical documents and their obligations with the inventory and reports, checks cross-capability contradictions, shared effects, duplicate findings and undocumented behavior, and states remaining limitations. The final submission has `results: []` plus the review and findings. `observe` cannot run new tests at this stage: missing final evidence must be reported or investigated in a new run. |
| Close and hand over | The final accepted `save` returns `action: complete`. The team performs the completion checks in step 8 and reviews the findings. Reports may say that batches are complete with partial coverage. Product corrections, new tests and specification changes require a separate approved task. |

The `save` response already contains the next task. The agent should continue without asking you to type “next” after each batch, while respecting command approvals and your instructions. Session limits, permissions or exhausted credits can still interrupt it. Only accepted batches and captured receipts survive in the run folder; unfinished reasoning in chat is not a saved review. Normal use needs no adapter or second model.

### Which tests can provide execution evidence?

The controller supports these existing local layouts. It does not install dependencies, create tests or modify the application to make a check possible.

| Runner | Selection and limits |
| --- | --- |
| `dotnet` | Existing VSTest `.csproj` and a `.cs` test file whose class matches the filename. Runs `dotnet test --no-restore` with a filename-based qualified-name filter and reads TRX using Python 3. Use a single target framework and conventional direct assertions. Native Microsoft.Testing.Platform reports are unsupported, including in .NET 10 projects that use that runner. |
| `angular` | Existing `angular.json` workspace and the chosen test file. Uses the locally installed Angular CLI with test inclusion, watch disabled and JSON output. This needs a compatible builder/workspace; it is not support for every Angular test setup. |
| `vitest` | Existing `package.json` and a direct test file. Uses locally installed Vitest with its JSON reporter. Use it only when it is the project's own runner, rather than bypassing an Angular builder the project requires. |

Each observation has a five-minute runner timeout. Filters can select several cases; they do not prove that the entire suite ran. Unsupported or ambiguous test layouts, skipped cases, missing assertions and setup failures cannot establish compliance or drift. Build output can be created outside Git tracking. Tracked-file recovery cannot reverse operations on external services or data.

### What do the automatic checks actually establish?

They establish that cited source locations exist, a receipt belongs to this run, an assertion candidate matches the named executed case, and the submitted verdict meets the controller's evidence rules. The controller cannot establish that the agent read every source or repeated its reasoning. Recognizable nested functions and callbacks in a passed case remain inconclusive because their assertion may not have run. Multiline and parameterized layouts still require supported, unambiguous mapping. Assertion locations are inferred from source text: **there is no runtime assertion-line coverage or automatic proof that the test exercises the required business effect**. The agent must inspect inputs, mocks, early exits and assertions, and the team must review important findings.

Similarly, effect-line detection is a minimum checklist, not a complete understanding of natural-language requirements. Several obligations on one line still need separate reasoning. If later executions contradict earlier ones, the controller withdraws affected conclusive verdicts in the current reports; inspect the conflict and investigate in a new run. File checksums detect damaged or changed saved records; they do not make a writable run folder tamper-proof.

### Mutation verification in v1.6.1

Before accepting an obligation as verified, the agent must demonstrate that its test detects a deliberate violation. After a passing observation, `mutate` negates a production Boolean expression in four independent temporary copies: original pass, two mutant failures at the exact cited assertion, and original pass again. Original checkout files and test expectations remain unchanged. A surviving mutation leaves the obligation unresolved; compilation/setup failures are inconclusive and never establish product drift.

The [installed protocol](.github/skills/audit-openspec-drift/references/historical.md#prove-test-sensitivity-with-isolated-mutations) describes the stdin JSON request and each verified proof's `mutation` field. The reviewer must explain why the selected expression implements the obligation and cite its production file and line. Mutation evidence is saved separately in `mutations/<id>.json`; localized `mutations.md` summarizes outcomes and batch reports link accepted evidence. Status and report reconstruction never rerun tests.

The initial operator supports single-line JavaScript/TypeScript and C# Boolean expressions. Existing support assets needed by the copies are explicitly selected with `supportPaths`, without shared links or package installation. Internal dependency links are rebound inside the copy; links outside the selected assets and absolute checkout paths can leave obligations unresolved. Budget space for four copies and four executions; each execution retains its five-minute limit. These copies isolate files, not processes or external services. Use only approved local tests and synthetic data. Static audits and read-only reviews never execute mutations. Detecting a mutation demonstrates detection of that particular defect, not all possible defects.

Finish older audits with their recorded release and start a new ID after updating. Existing verdicts retain their original evidence rules and are not retroactively called mutation-verified. See the [v1.6.1 notes](RELEASE_NOTES.md) for fixes and upgrade details; tagging still uses the existing publication workflow.

## 6. Monitor progress

The agent reports the run ID and exact output folder. For a historical audit, use the following read-only check from a separate PowerShell terminal in the application root; choose the installed agent:

```powershell
$Project = (Get-Location).Path
$Agent = 'copilot'
$CoreFolders = @{ copilot = '.github/skills/audit-openspec-drift'; codex = '.agents/audit-openspec-drift'; claude = '.claude/skills/audit-openspec-drift' }
$Controller = Join-Path $Project ($CoreFolders[$Agent] + '/scripts/audit.mjs')
$Run = Join-Path $Project '.audit-openspec-runs/baseline-01'
node $Controller status --id baseline-01
```

For a bounded audit, keep both its selector and saved ID. After setting `$Controller` as above, these are examples for runs explicitly named `review-01`:

```powershell
node $Controller status --spec tenant-isolation --id review-01
node $Controller status --change add-tenant-switch --id review-01
```

Replace targets and IDs with the returned values. `status` reads saved progress without executing tests, writing reports or resuming a batch. You can also use the prompt's `status` arguments from section 5. Inspect `savedBatches`, `totalBatches`, `nextBatch`, `outputLanguage` and `partialCoverage`; review warnings rather than treating a classified batch as verified behavior.

For a scoped run, set `$Run` to the exact returned directory before using the report-reading commands below. Do not infer completion from a partially written Markdown file or manually edit saved JSON.

## 7. Resume an interrupted audit

Open the same application baseline and invoke the installed prompt with `resume baseline-01` for a historical audit, or `resume review-01 spec tenant-isolation` / `resume review-01 change add-tenant-switch` for the corresponding bounded audit. Use the native command or file-reference route for your agent from section 5; no second long prompt is needed.

The agent uses `resume` with the exact returned `controllerArgs`. Resume can restore tracked files and regenerate reports; it is not a read-only progress check. It keeps the run's language, scope, branch, commit and accepted evidence. Review any recovery notice and repeat the affected work. If the original baseline is unavailable, stop and preserve the reports; do not modify Specs or code to force continuation. Use `status` if you only want progress.

A new audit requires a new ID. An installed release change is not a migration of saved evidence; use the recorded release for continuation or begin a new run at a reviewed clean baseline.

## 8. Confirm completion and read the reports

From the project root, reconstruct `$Controller` and set `$Run` to the exact historical, Spec or change run directory as explained in step 6. This block reads its saved ID and scope rather than assuming a historical audit:

```powershell
$Plan = (Get-Content -LiteralPath (Join-Path $Run 'plan.json') -Raw | ConvertFrom-Json).data
$StatusArgs = @('status', '--id', $Plan.id)
if ($Plan.scope.type -eq 'spec') { $StatusArgs += @('--spec', $Plan.scope.path) }
if ($Plan.scope.type -eq 'change') { $StatusArgs += @('--change', $Plan.scope.path) }
$Status = node $Controller @StatusArgs | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Cannot read audit status.' }
$Status
$Status.counts
Test-Path -LiteralPath (Join-Path $Run 'batches/final-review.md') -PathType Leaf
git branch --show-current
git rev-parse HEAD
git status --porcelain=v1 --untracked-files=no
```

Check that `baselineCheckPending` is `False`, saved and total batches match, `nextBatch` is empty, the document, requirement and scenario totals match their reviewed counts, and the final-review file check returns `True`. The branch and commit must match those recorded in step 4, and the Git status command must produce no output. Reading `status` reports saved progress; it does not restore files or replace these final Git checks. If a check fails, keep the reports and investigate before declaring completion. Read the reports using the Product-oriented walkthrough in [step 9](#9-read-and-interpret-the-audit-output).

## 9. Read and interpret the audit output

This section is a reading guide for Product, Engineering and QA. You do not need to understand the controller's JSON format to follow it. The aim is to answer four questions: **what was reviewed, what differs from the agreed behavior, how strong the evidence is, and what decision comes next**.

The skill's [required writing standard](.github/skills/audit-openspec-drift/SKILL.md#required-writing-standard) makes this a report requirement, not just advice for the reader. Each review must be self-contained, use plain language in the recorded output language and explain the product behavior, supported significance, evidence, uncertainty and next step. Technical references support the explanation. The agent must review its prose before every batch save and the final submission; the controller validates records and evidence, not natural-language clarity. See the [field guidance](.github/skills/audit-openspec-drift/references/historical.md#write-the-review-before-serializing-it).

### 9.1. Find the reports and identify the audited revision

A complete historical audit writes to `.audit-openspec-runs/<run-id>/`. A selected Spec writes to `.audit-openspec-runs/specs/<spec-name>/<run-id>/`; a selected change writes to `.audit-openspec-runs/changes/<change-name>/<run-id>/`. Open **`report.md`** first for a Spec or change. It presents the same overview as `summary.md` and links to coverage, proposed actions and batch details. The folders contain the same evidence, saved progress and baseline protection as historical runs.

Names come from the selected capability/file or change directory. Nested names retain their hierarchy; characters needing filesystem-safe encoding are encoded. Use the exact returned path instead of rebuilding it by hand. Every scoped execution gets a new ID unless you explicitly provide one; existing results are preserved. Completion and evidence counts refer only to that selected target. A change report covers its available tracked Markdown, including delta specs, rather than claiming that a proposal has been applied. Missing artifacts or evidence remain explicit.

The examples in the following subsections use the historical `baseline-01` folder. For a bounded audit, use its returned folder and `report.md`; the reading order and cautions are the same. `status` requests and an invocation without scope do not create reports.

Open the returned folder in the application checkout. Paths remain stable in English; generated headings and prose use the saved output language. Specification titles and identifiers retain their original wording for traceability. Read the `.md` files with a Markdown preview to follow their tables and links.

The main reading paths for a historical run are (a scoped run adds `report.md` beside `summary.md`):

```text
.audit-openspec-runs/<run-id>/
  summary.md
  coverage.md
  remediation.md
  plan.md
  batches/
    B0001.md
    ...
    final-review.md
  evidence/
    <execution-id>.json
```

This illustrates the layout, not the result of an actual project audit. Batch filenames depend on the plan. `evidence/` appears when tests are captured, and `final-review.md` appears when the final review is saved. The folder also contains technical state and backups, explained in 9.8.

Reports are produced during the run, rather than only at the end. An accepted batch updates the aggregate Markdown reports; a captured execution also refreshes them. An early report can therefore contain pending work and incomplete totals. Read the progress state before drawing a conclusion.

Check the audit ID, branch, code commit, skill release and OpenSpec version. The report's creation date identifies the plan's start; it is not the time of every later report refresh. Execution records have their own start times. The conclusions concern the reviewed revision and test environment, not automatically the version currently deployed to users.

Display statuses and report headings are translated. The English status names used in this guide identify the underlying concepts; machine values such as `confirmed_drift` remain unchanged in JSON.

### 9.2. Start with `summary.md` to understand the overall result

Use this as the overview for a Product review. Read it in this order:

1. **Progress at the top.** `In progress` means batches remain. `Batches complete` means all planned batches, including the final review, are saved. `Batches complete with partial coverage` means the workflow finished but evidence or scope limitations remain. Completion is not a declaration that the product is defect-free.
2. **Scope and coverage.** Check the capabilities (product areas or features), documents, requirements, scenarios and manual entries. A scenario describes a particular case; a full requirement may impose additional obligations beyond its scenarios. Manual entries identify source issues that need human interpretation.
3. **Evidence.** Compare entries with code references, entries backed by direct test results, captured test runs and effect lines with evidence. A reference to a method and a successful execution are different kinds of information. Neither proves more than the specific behavior it actually covers.
4. **Priorities.** The summary shows action counts and up to five priority actions. Follow their batch links for detail and use `remediation.md` for the complete action list.
5. **Scope and issues, then final review.** Read inventory warnings and limitations even when no drift is confirmed. Once the final batch is saved, the summary also includes the final review text and a link to its report.

The status table in the summary counts **scenarios**, not every requirement and manual entry. Use the separate totals and `coverage.md` when checking the whole review. A statement that there are no automatic inventory warnings means exactly that; it does not prove that the reviewer found every possible omission.

### 9.3. Use `coverage.md` to see what happened to each obligation

This is the traceability table. Find the capability or behavior you care about and follow its entry to the detailed batch. Requirements and scenarios have separate rows; additional document issues may have manual rows.

| Column | How to read it |
| --- | --- |
| `ID` | Identifier for this review entry within the run; use it when discussing a finding. |
| `Spec` | Specification path and source line, when available. |
| `Requirement` | The applicable rule or proposed change obligation associated with the entry; distinguish approval and intent from implemented behavior. |
| `Scenario or issue` | The particular case, the full requirement, or a source issue needing review. |
| `Type` | `scenario`, `requirement` or `document`; `(manual)` flags a need to check applicability. |
| `Status` | The review conclusion, or `Pending` before a result is saved. |
| `Implementation` | Referenced code locations. `None cited` is not proof that no implementation exists. |
| `Check` | Referenced test or assertion locations. A location alone does not establish that it ran. |
| `Batch` | Link to the saved batch report; an unsaved batch is shown by its ID. |

Interpret the conclusions as follows:

| Status | Meaning for Product | Next step |
| --- | --- | --- |
| `Verified` | Direct passing evidence supports the required effects within the reviewed scope. A full requirement also needs its applicable child scenarios verified. | Review important evidence and retain the conclusion with its scope; do not extend it to untested variants. |
| `Confirmed drift` | A relevant assertion failed reproducibly and the review attributes the discrepancy to product behavior. | Review the expected rule and evidence, then agree on a correction. |
| `Suspected drift` | The code review suggests a discrepancy, but it lacks a conclusive reproducible check. | Ask for the specific verification that would confirm or reject it. |
| `Insufficient evidence` | Available code references, tests, execution results or environment cannot support a conclusion. | Decide how to obtain the missing evidence. This is not a confirmed defect. |
| `Decision required` | The intended behavior is unclear or rules conflict. | Ask the responsible product owner to clarify the agreement. |
| `Pending` | This entry has not yet been saved as reviewed. | Continue the audit; do not interpret it as a pass or a finding. |

An incomplete source or a manual document entry cannot receive a conclusive behavior verdict merely because it was read. It can remain unresolved after the review is complete. A finding about behavior with no specification may instead appear in a batch's additional findings and in the action list, rather than as an existing scenario row.

### 9.4. Open the batch report to understand the evidence

From `coverage.md` or an action link, open `batches/B0001.md` or the corresponding batch. Start with **Review scope and limitations** and **Reverse review**. These explain what the reviewer examined, what was unavailable, and whether visible behavior lacks an agreed specification. Narrative review sections preserve paragraph breaks. Additional findings have their own IDs, such as `B0001-F1`, with separate description, evidence and next-action blocks; the same IDs appear in the action list.

Then find the entry ID. An assertion is a specific expectation checked inside a test, such as expecting a cancelled time slot to become available again.

For each entry, the report presents:

| Report item | The question it helps answer |
| --- | --- |
| Status and risk | What conclusion was reached, and how important might it be? |
| `Requirement` and `Spec` | Which agreement is being assessed and where is it written? |
| `Implementation` and `Check locations` | Which implementation and tests support the review? Engineering can inspect these paths, lines and symbols. |
| `Expected` | What should happen according to the agreed rule? |
| `Observed` | What did the review or check actually establish? Read the status to distinguish static observations from executed behavior. |
| `Evidence` and `Check` | What supports that account, what check was used, and was it passed, failed, not run or inconclusive? Display text is localized; JSON retains `pass`, `fail`, `not_run` and `inconclusive`. |
| `Next action` | What is the smallest useful follow-up or decision? It is a proposal, not an applied change. |
| `Spec lines without direct evidence` | Which detected effect lines still lack direct proof? A reproduced failure can confirm a discrepancy while leaving other effects untested. |

Where there is conclusive evidence, **Observed effect at spec line…** adds the starting conditions (`Given`), action (`When`), required effect, actual effect, the defect the assertion would catch, and the captured result. `Execution` links to the normalized JSON receipt. A confirmed failure also links to `Repeated failure`, the second execution of the same failing assertion.

The receipt records the runner, target, time and case outcomes, with candidate assertion locations and file fingerprints used to detect changes. It is not a video, full terminal transcript or retained raw TRX/JSON runner report. A passed case does not measure assertion-line coverage or automatically establish that the check exercises the intended business effect. Engineering must review that relationship. A setup failure or unavailable environment must not be interpreted as product drift.

**Illustrative business example — not an actual audit result:** a rule says that cancelling a reservation releases its time slot. The expected behavior is that another booking can then use that slot; the observed behavior is that the second booking is rejected. This can be `Confirmed drift` only with the required reproducible assertion evidence and an explanation excluding a test or environment defect. If no suitable test exists, the observation must remain provisional, for example `Suspected drift` or `Insufficient evidence`. The proposed action belongs in a separate correction task; the audit does not implement that correction in the reservation code or its specification.

### 9.5. Read `remediation.md` as a decision and action list

This report is ordered by P0–P3 risk. Each row has a risk, entry or finding ID, capability, reason, proposed action and link to its batch report. Actions include obtaining evidence and clarifying a rule, as well as investigating confirmed defects. The table is not automatically a list of implementation bugs.

| Risk | Plain-language interpretation |
| --- | --- |
| P0 | Possible exposure between customer organizations (tenants), or other critical impact; escalate immediately. |
| P1 | High impact requiring prompt assessment and prioritization. |
| P2 | Medium impact to assess in the team's normal prioritization. |
| P3 | Lower impact that still needs a proportionate decision. |

Risk describes potential impact, while status describes the conclusion and its evidence. A high-impact suspicion is still a suspicion, and an unresolved item is not harmless merely because it is unproven. The reviewer estimates risk; Product and Engineering should assess affected users, business consequences and urgency. Verified entries use `-` for risk and do not generate correction rows solely for being verified.

The controller can group a requirement and its scenario when they cite the same reproduced failure within that requirement. This reduces repetition but is not universal deduplication of root causes. Additional findings can also create action rows. Do not equate the number of rows with the number of distinct defects, or assume the report assigns owners, due dates or creates tickets. Agree those separately in step 10.

### 9.6. Use `plan.md` and `final-review.md` to check completeness

Open `plan.md` if you need to understand how the work was divided. Its table shows each batch, source document, entry count and whether it is `Saved`, `Next` or `Pending`. It also lists active and archived changes as context. Those lists do not replace the current specifications or demonstrate that a proposal has been implemented. Inventory warnings are recorded in the saved plan data and exposed in the summary's **Scope and issues** section.

The `final-review` batch has zero ordinary entries because its task is to reconcile the whole audit. Zero is expected; it does not mean there was no final work. Open `batches/final-review.md` and read its review, reverse review and additional findings. Look for an explicit comparison of the source inventory with reviewed entries, contradictions within the selected scope (across capabilities for a historical audit), duplicated findings, undocumented behavior and remaining gaps. Saving this report does not automatically resolve those gaps or prove the quality of the review text.

The existence of a final report is one completion check, not the only one. Use the branch, commit, progress and clean tracked-file checks in step 8 before accepting the audit as finished.

### 9.7. Interpret counts without overstating the result

Keep these distinctions in mind when presenting results to stakeholders:

- **Reviewed versus verified.** An entry can be fully reviewed and classified as unresolved. Matching reviewed totals establish review progress, not successful behavior.
- **Scenarios versus all entries.** The summary's status counts cover scenarios. `confirmedDriftEntries` can also include full requirements. One failed rule may therefore affect both a requirement row and a scenario row without representing two distinct defects.
- **References versus executions.** `tracedEntries` counts entries with implementation references; `behaviorCheckedEntries` counts entries with direct proofs. `testExecutions` counts captured executions, not unique test cases or distinct product behaviors.
- **Effect lines versus behavior coverage.** `checkedEffectLines` and `totalEffectLines` concern detected specification lines per entry. One line can contain several obligations, and related entries can refer to related effects. These numbers are not code coverage or a reliable percentage of product compliance.
- **Complete versus complete with limitations.** `partialCoverage: true` can remain because of warnings, unresolved entries, missing references or missing direct effect evidence even after every batch is saved. The final review explains the limitations; it does not clear the flag by declaring success.

If no confirmed drift is reported, say “no drift was confirmed within the reviewed evidence and scope,” rather than “the product fully complies.” If later executions conflict, current reports can withdraw earlier conclusions. Keep the report together with its scope and evidence instead of presenting a detached count as a permanent certification.

### 9.8. Separate reading material from recovery data and agree the handover

Product can begin with the Markdown reports and ask Engineering to inspect supporting evidence. The following files serve the controller or recovery process:

| File or directory | Purpose and handling |
| --- | --- |
| `plan.json` | Saved scope, IDs, release, output language, frozen catalogue and tracked-file backup manifest. Preserve it for resuming the same audit. |
| `localization.json` | Prepared catalogue for a language without a built-in translation, when needed before planning. Do not edit a saved run to change its language. |
| `batches/*.json` | Accepted submissions used to reconstruct Markdown. Do not rewrite them to change conclusions. |
| `evidence/*.json` | Captured execution receipts supporting conclusive results. Do not manufacture or reuse them across runs. |
| `status.json` | Generated progress snapshot. Use the controller's `status` command for current pending-marker information such as `baselineCheckPending`. |
| `tracked-baseline/` | Copies of the supported Git-tracked files, potentially including confidential source. These are recovery data, not a Product report. |
| `recovery/` | Changed contents retained before restoration, when recovery was needed. Their presence does not indicate a product defect by itself. |
| `active-batch.json`, `tracked-recovery.json`, `run.lock.json` | Markers for pending work, interrupted execution and concurrent commands. They may be absent when idle or complete; do not remove them to force progress. |

The controller can regenerate derived Markdown from saved records with `rebuild`; it does not rerun tests or reassess behavior when doing so. Request regeneration through Engineering rather than manually editing generated reports. Keep Product decisions and correction work in the team's separate approved workflow.

Before the review meeting, make sure the team can identify the audited revision, tell confirmed discrepancies from suspicions and missing evidence, trace important actions to a batch, and name the decisions that remain. Then use step 10 to agree follow-up work. The run folder remains ignored and untracked; it may contain source backups, so share reports and evidence only through approved channels. Copying a Markdown file alone can break its relative links, and sharing the whole folder can expose much more than the reports.

### 9.9 Additional v1.6 outputs

| Output under `.audit-openspec-runs/` | What it explains |
| --- | --- |
| `diagnostics/<id>/report.md`, `doctor.json` | Saved prerequisite assessment, warnings and backup estimate; no product test execution. |
| `<audit-folder>/obligations.md` | Declared conditions, required/prohibited effects, source lines and direct proof references. Unmapped obligations remain explicit. |
| `<audit-folder>/public-behavior.md`, `surface-reviews/` | Heuristic and reviewer-added public behavior, links to requirements, unresolved gaps and append-only review events. |
| `<audit-folder>/attempts/` | Failed observation diagnostics with reason codes. These do not count as behavioral proof. |
| `comparisons/<id>/report.md`, `comparison.json` | Separate comparison of two complete audits, preserving both originals. |
| `<audit-folder>/decisions.md`, `decisions/` | Product clarifications and follow-up decisions, separate from original verdicts. |
| `<audit-folder>/actions/*.md` | Explicitly exported local task proposals for independent approval. |

`<audit-folder>` is the existing historical, Spec or change run folder. New derived reports are regenerated alongside the existing reports; decisions are separate immutable events. JSON keys/codes and paths stay in English; explanatory prose follows the selected report language. Preserve source backups and share only through approved channels. The same confidential-data precautions apply to these outputs.

## 10. Agree on corrections

Product, engineering and QA decide what the correct behavior should be and whether to fix code, clarify a test or make an approved OpenSpec change. Prioritize credible cross-tenant exposure and other high-impact risks promptly. The audit proposes actions; making and reviewing corrections is a separate workflow.

<!-- release-policy:start -->
Release history and upgrade notes are maintained in [VERSIONS.md](VERSIONS.md#release-history-and-upgrade-notes). Releases from v1.5.0 onward remain supported and downloadable.
<!-- release-policy:end -->

## Repository files

The repository contains the release documents, installation tools, skill and maintenance tests. The installer copies 19 core files plus the prompt; Claude receives a command wrapper too.

| Path | Purpose |
| --- | --- |
| `README.md`, `audit-openspec-drift-guide-en.md`, `audit-openspec-drift-guide-es.md` | Bilingual overview (English and Spanish) and separate user guides. |
| `VERSIONS.md`, `releases.json`, `RELEASING.md` | Release catalogue, its source data and maintenance procedure. |
| `Install-Skill.mjs` | Cross-platform installer for all three agents. |
| `Install-Skill.ps1` | PowerShell installer for the Copilot project folder. |
| `.gitattributes`, `.gitignore` | Git line-ending and ignore settings. |
| `.github/skills/audit-openspec-drift/SKILL.md` | Hidden core workflow and review rules, loaded through the prompt. |
| `.github/prompts/audit-openspec-drift.prompt.md` | Canonical launcher based on the supplied audit request; installed with agent-specific core paths. |
| `settings.json`, `scripts/localization.mjs`, `locales/en.json`, `locales/es.json` | Saved output language, catalogue validation and built-in translations inside the skill. |
| `references/features.md` | Extended workflow contracts, obligations, diagnostics, comparisons and decisions. |
| `scripts/storage.mjs`, `scripts/insights.mjs`, `scripts/commands.mjs` | Shared output storage/locks, structured review aids and diagnostic/offline commands. |
| `tests/features.test.mjs` | Behavioral integration checks for the eight additional workflows and old saved reports. |
| `scripts/scope.mjs` | Safe Spec/change selectors and grouped output paths inside the skill. |
| `tests/compatibility.test.mjs` | Minimum OpenSpec version, incompatible CLI responses, recorded version and safe continuation checks. |
| `tests/language.test.mjs`, `tests/prompt.test.mjs`, `tests/scoped.test.mjs` | Language persistence, prompt installation/migration and scoped report generation checks. |
| `references/historical.md`, `references/multitenant.md` | Batch/recovery protocol and multitenancy review guidance within the skill. |
| `scripts/audit.mjs`, `scripts/baseline.mjs`, `scripts/plan.mjs` | Audit controller, tracked-file protection and inventory planning within the skill. |
| `scripts/behavior.mjs`, `scripts/read_trx.py`, `scripts/reports.mjs` | Test observations, TRX parsing and reports within the skill. |
| `scripts/read-trx.ps1` | Legacy script in the skill source; it is not installed for current TRX reading. |
| `.github/workflows/multiplatform-validation.yml` | Installation, required CLI contract, tracked-file restoration and TRX checks on three operating systems with OpenSpec 2.3.0 and 2.5.0. |
| `.github/workflows/publish-version.yml`, `.github/workflows/obsolete-version.yml` | Release and support-status automation. |
| `openspec/config.yaml`, `openspec/specs/audit-openspec-drift/spec.md`, `openspec/changes/archive/.gitkeep` | This repository's OpenSpec configuration, own specification and archive placeholder. |
| `scripts/publish-version.mjs`, `scripts/obsolete-version.mjs`, `scripts/update-versions.mjs` | Maintainer release and catalogue tools. |
| `tests/audit.test.mjs`, `tests/baseline.test.mjs`, `tests/multiplatform.test.mjs`, `tests/test_trx_reader.py` | Audit, tracked-file recovery, installation and TRX checks. |
| `tests/obsolete.test.mjs`, `tests/publish.test.mjs`, `tests/releases.test.mjs` | Version and publication checks. |

The Claude `.claude/commands/audit-openspec-drift-prompt.md` wrapper is generated by the installer, not a second copy of the full prompt. Paths under `references/`, `scripts/` and `locales/` in the skill rows are relative to `.github/skills/audit-openspec-drift/`; the root `scripts/` folder contains separate maintainer tools.

## Troubleshooting

- **The prompt is missing:** check the installed prompt path and restart the agent. Copilot native prompt files require the Local harness; use a file reference otherwise. Claude uses the `-prompt` command suffix. Codex loads the prompt by file reference and intentionally does not discover the core as a skill.
- **`Join-Path` says `Path` is null, or the installer says `Invalid argument: vX.Y.Z`:** an older command block was run without its required variables. Open the application root and use the complete, self-contained block in step 3. In the corrected installer, a missing option value is reported directly, for example `Missing value for --project`.
- **`Cannot verify release checkout`:** the installer could not complete a Git check on the downloaded skill repository. The diagnostic identifies the failed check (`source HEAD`, `release tag` or `managed source files`), the command, exit code or process error, and Git's original message. This happens before copying files to the application. Check the download path and the exact message; a missing tag, an inaccessible Git executable and a permission error need different remedies. If the same command works in PowerShell, retain the installer diagnostic: Git launched by Node may have a different executable or execution context. Do not remove `.git` or bypass verification to make the installation proceed. Share only the download-related diagnostic with your maintainer, following company policy.
- **The installer rejects the source:** check the selected version, exact tag, source URL and managed-file cleanliness. Do not overwrite or reset a checkout containing work you need.
- **An attempt has no plan but already has baseline backups:** preserve its folder and choose a new run ID. The controller reports incomplete initialization instead of trying to overwrite or delete those backups. An unsupported OpenSpec version is rejected before backups are created, so after correcting that prerequisite the same unused ID can be retried if no backup folder exists.
- **OpenSpec reports missing or invalid documents:** check the resolved root and compare the CLI inventory with physical Markdown files. Record unresolved gaps rather than treating them as compliance.
- **Tests cannot run or do not prove the effect:** report insufficient evidence and identify the missing direct test. Do not install dependencies or access external environments merely to force a verdict.
- **A run will not resume:** verify its ID, installed skill version and baseline. Preserve its saved files and restore the original revision or start a new run.

The command/root contract was checked against the [OpenSpec 2.3.0 agent contract](https://github.com/fission-ai/openspec/blob/@fission-ai/openspec@2.3.0/docs/agent-contract.md). The installed [batch protocol](.github/skills/audit-openspec-drift/references/historical.md) defines submissions; [controller tests](tests/audit.test.mjs) and [baseline tests](tests/baseline.test.mjs) exercise evidence validation, interruption and restoration in temporary projects. These checks do not replace a real audit of your application or an interactive trial in every agent.

For agent setup see [Copilot agent skills](https://code.visualstudio.com/docs/agent-customization/agent-skills), [Codex skills](https://developers.openai.com/codex/skills/) and [Claude Code skills](https://code.claude.com/docs/en/skills).
