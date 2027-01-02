# Audit OpenSpec Drift Specification

## Purpose

Define how the repository skill reviews OpenSpec requirements against the implementation and test evidence in a target project.

## Requirements

### Requirement: Project installation
The installer SHALL copy the audit core, references, controller scripts and audit-openspec-drift.prompt.md to the selected agent's project locations while preserving the target's OpenSpec artifacts. Copilot and Claude cores SHALL declare user-invocable: false; the Codex core SHALL reside outside discovered skill folders. Claude SHALL receive a distinct command launcher for the installed prompt.

#### Scenario: Install in an existing OpenSpec project
- **WHEN** a developer installs the skill in a project with an openspec directory
- **THEN** the skill is available at .github/skills/audit-openspec-drift/SKILL.md
- **AND** the project's configuration, specifications, changes and other skills are unchanged

#### Scenario: Protect an existing installation
- **WHEN** an installation already exists and an update was not requested
- **THEN** the installer stops before overwriting the skill

#### Scenario: An installer option has no value
- **WHEN** a required installer option is followed by another option, an empty value or the end of the command
- **THEN** the installer identifies the missing option value and stops before reading or writing the target project

#### Scenario: A downloaded checkout cannot be verified
- **WHEN** Git cannot execute a source-checkout verification command
- **THEN** the installer reports the failed check, command, process error or exit code and original Git diagnostic before copying any files
- **AND** an official tagged source ZIP remains an installation route checked against the requested skill version without invoking Git

### Requirement: Prompt entry point
The installed audit-openspec-drift.prompt.md SHALL be the user entry point and SHALL establish an unambiguous scope before project inspection or output writes. It SHALL preserve the supplied behavioral-verification, Git protection and report-quality instructions while using the configured output language. Guides SHALL explain invocation and parameters instead of duplicating its full text.

#### Scenario: No scope is supplied
- **WHEN** the prompt is invoked without a scope or with incomplete or ambiguous arguments
- **THEN** the agent asks for clarification before using project tools or creating reports

#### Scenario: Install for each agent
- **WHEN** the installer selects Copilot, Codex or Claude
- **THEN** the installed prompt references the actual installed core location
- **AND** the Claude command has a distinct name to avoid shadowing by the hidden core

#### Scenario: Update a legacy Codex installation
- **WHEN** an update finds only the old discovered project skill directory
- **THEN** it previews or moves that directory to the non-discovered core location without deleting custom files
- **AND** conflicting old and new directories stop the update without merging them

### Requirement: Saved bounded audits
A selected Spec or change audit SHALL use the same behavioral-evidence and tracked-file protection rules as a historical audit, limit planned entries to the selected tracked Markdown, and persist localized Markdown under a target-named folder within .audit-openspec-runs. It SHALL retain independent run IDs and preserve previous results.

#### Scenario: Audit one Spec
- **WHEN** the prompt selects a capability or Markdown Spec path
- **THEN** the controller plans every detected requirement and scenario only in that Spec
- **AND** saves report.md, summary.md, coverage.md, remediation.md, plan.md and batch reports under .audit-openspec-runs/specs/<spec>/<run-id>/

#### Scenario: Audit one change
- **WHEN** the prompt selects an OpenSpec change directory
- **THEN** the controller plans its tracked Markdown documents, including available proposal, design, tasks and delta specs
- **AND** saves the same report set under .audit-openspec-runs/changes/<change>/<run-id>/ without applying, syncing or archiving the change
- **AND** missing artifacts and delta semantics remain explicit rather than being treated as current approved specifications

#### Scenario: Continue or inspect a bounded run
- **WHEN** a scoped run is resumed or inspected
- **THEN** its exact target selector, run ID and saved output language are retained
- **AND** status is read-only and does not create, resume or regenerate reports

#### Scenario: Reject scope escapes
- **WHEN** a target is untracked, missing, outside its allowed root, or combines Spec and change selectors
- **THEN** the controller refuses to create report contents for that request

### Requirement: Historical inventory
The controller SHALL inventory current capabilities in compatible stable OpenSpec versions >= 2.3.0, identify active changes and archived context separately, and plan review batches by capability.

#### Scenario: Plan a complete audit
- **WHEN** an audit starts on a project with readable specifications
- **THEN** each detected scenario receives a unique identifier within the plan
- **AND** no review batch exceeds the configured entry limit
- **AND** a cross-capability review follows the capability batches

#### Scenario: Missing evidence or unreadable specifications
- **WHEN** a document cannot be read or a requirement has no detected scenarios
- **THEN** the plan records a review entry and a scope warning

#### Scenario: An obligation is absent from the CLI output
- **WHEN** a Markdown file, requirement or scenario under openspec/specs is missing from the OpenSpec inventory
- **THEN** the controller schedules the physical content or a manual review of the affected source
- **AND** the report identifies the scope warning and the original source location

#### Scenario: A requirement has several examples
- **WHEN** a requirement contains obligations and more than one scenario
- **THEN** the plan assigns a separate entry to the whole requirement and each scenario, preserving source line numbers
- **AND** the reviewer checks conditions beyond the individual examples

### Requirement: Evidence and coverage
The skill SHALL distinguish verified behavior, confirmed divergence, indications, missing evidence and unresolved decisions. The controller SHALL reject incomplete or inconsistent batch submissions.

#### Scenario: A batch is incomplete
- **WHEN** a submission omits, repeats or adds an entry ID
- **THEN** the batch remains pending

#### Scenario: A test did not run
- **WHEN** a submission labels a scenario as verified without a passing check
- **THEN** the controller rejects the submission

#### Scenario: Review an implementation discrepancy
- **WHEN** a reproducible check demonstrates behavior inconsistent with an applicable rule
- **THEN** the skill reports confirmed drift with expected and observed behavior, the spec location, implementation references, check references and a corrective action
- **AND** a suspected conflict without a reproducible failure remains unconfirmed

#### Scenario: Untraceable verdict
- **WHEN** a conclusive result lacks distinct implementation and check references or a cited symbol is absent from its local file and line
- **THEN** the controller rejects the batch without advancing progress

#### Scenario: Incomplete coverage
- **WHEN** all batches have been classified but warnings or unresolved entries remain
- **THEN** the controller reports partial coverage separately from completion and shows the remaining issues

### Requirement: Behavioral checks
The skill SHALL compare the initial state, action and observable effects of every requirement and scenario with the implementation and the checks that exercise it. The controller SHALL require captured execution evidence before accepting a conclusive historical verdict.

#### Scenario: An assertion only demonstrates part of the rule
- **WHEN** a passing assertion checks a different effect or leaves an obligation untested
- **THEN** the reviewer identifies the missing check and leaves the rule unresolved
- **AND** the controller rejects verification with missing effect lines or an assertion reused for different scenarios

#### Scenario: Verify a requirement across batches
- **WHEN** a requirement has scenarios in different batches
- **THEN** the controller schedules the scenarios before their parent
- **AND** the controller accepts verification of the full requirement only when its required effects and all its scenarios have passing evidence

#### Scenario: Run an approved local test
- **WHEN** the reviewer explicitly requests an approved local execution through observe
- **THEN** the controller records the selected test source, report digest, run identity and individual case results in the run's evidence directory
- **AND** only an assertion associated with the named case and referenced test line can support a verdict

#### Scenario: Distinguish product failures from missing evidence
- **WHEN** the check was skipped, failed during setup, was ambiguous or gave contradictory results
- **THEN** the reviewer keeps the affected result unresolved
- **AND** current reports withdraw previous conclusions invalidated by conflicting reruns while retaining the original submissions

#### Scenario: Report a reproducible counterexample
- **WHEN** the agreed behavior fails in two distinct approved executions of the same test at the same assertion
- **THEN** the reviewer checks the expectation and attributes the failure to the product before confirming drift
- **AND** the report links both executions and groups the same failing assertions for a scenario and its parent into one proposed action

### Requirement: Scenario-to-test signal
For scenarios with recognizable Given, When and Then steps, the controller SHALL compare scenario title words with test declarations in tracked supported test source files and show possible links or missing links in the task and reports. The signal SHALL remain a search aid: a title match SHALL NOT count as test evidence, and no title match SHALL NOT establish confirmed drift. Reviewers SHALL be able to resolve a missing title link by identifying and checking a differently named test.

#### Scenario: An executable-looking scenario has no title match
- **WHEN** a tracked scenario has recognizable Given, When and Then steps and the complete supported test-source index finds no matching test title
- **THEN** the task and coverage report show a possible test coverage gap
- **AND** the review remains insufficient evidence unless an appropriate test is identified and checked
- **AND** the controller does not label the behavior as confirmed drift

#### Scenario: A test title may match a scenario
- **WHEN** one or more test declarations contain the scenario's title words
- **THEN** the controller shows their tracked source locations as possible leads
- **AND** the reviewer inspects the test and assertion before using it as evidence

#### Scenario: A scenario is not in recognizable executable form
- **WHEN** a scenario does not contain recognizable Given, When and Then steps
- **THEN** the controller does not report a missing-test signal for that scenario
- **AND** the reviewer may still assess its test coverage manually

#### Scenario: Test-source indexing is incomplete
- **WHEN** a tracked test source file cannot be safely indexed or a scan limit is reached
- **THEN** the report labels unmatched scenarios as an incomplete search
- **AND** the reviewer does not infer that no test exists

### Requirement: Demonstrated test sensitivity
New v1.6.2 audits SHALL require controller-captured mutation evidence for every verified business obligation. The controller SHALL negate a reviewer-selected production Boolean expression only in independent temporary copies of the recorded baseline and approved existing support assets. The original checkout, test assertions and expectations SHALL remain unchanged.

#### Scenario: A test detects the deliberately broken condition
- **WHEN** an approved original test passes and the reviewer selects the production condition implementing an in-scope obligation
- **THEN** the controller runs four independent snapshots: original, mutant, mutant again and original again
- **AND** accepts the mutation only when both originals pass and both mutants fail at the same named test and exact cited assertion
- **AND** a verified proof identifies the matching mutation, entry, obligation, original execution, effect line and production reference

#### Scenario: The test passes with the condition negated
- **WHEN** the same selected assertion passes in both mutant executions
- **THEN** the mutation is recorded as survived and cannot support verification
- **AND** the obligation remains unresolved with a specific missing-evidence reason

#### Scenario: A mutation cannot produce reliable evidence
- **WHEN** copying, compilation, preparation, reporting or original execution fails, outcomes disagree, or tracked snapshot files change during a test
- **THEN** the mutation is inconclusive and cannot support verification or confirmed drift
- **AND** mutant failures remain separate from normal execution conflicts and product failures

#### Scenario: Isolated mutation resources and saved evidence
- **WHEN** a mutation is requested
- **THEN** the controller copies regular tracked files and explicit existing support paths without shared links and rejects test, configuration, specification and dependency mutation targets
- **AND** removes its temporary workspaces after completion or a handled error and saves source hashes, the mutation operator and captured execution reports separately
- **AND** static mode rejects the request before execution, status remains read-only and report reconstruction does not rerun mutations

### Requirement: Local progress and recovery
The controller SHALL persist confirmed results separately from generated Markdown reports and resume only against the recorded baseline.

#### Scenario: Resume after interruption
- **WHEN** the user resumes a run with confirmed batches on the same baseline
- **THEN** the controller presents the first unconfirmed batch or reports completion
- **AND** existing confirmed results remain unchanged

#### Scenario: Detect a changed baseline
- **WHEN** the recorded revision or monitored file fingerprint differs from the current project
- **THEN** the controller stops before accepting new results for that run

#### Scenario: Rebuild reports
- **WHEN** a developer requests report reconstruction with valid stored results
- **THEN** the controller regenerates Markdown reports from the plan, accepted batches and referenced execution evidence without running tests again

### Requirement: Git-tracked baseline protection
The controller SHALL start only on a clean attached Git branch at a committed revision, record the branch and commit, and preserve the original bytes of every supported Git-tracked file. Untracked and ignored files are outside this protection.

#### Scenario: Dirty start
- **WHEN** a tracked file or Git index is modified before the audit starts
- **THEN** the controller rejects the audit without changing the branch, commit or staged work

#### Scenario: Branch or commit changes
- **WHEN** the current branch or commit differs from the recorded baseline
- **THEN** the controller stops without checking out or resetting the repository

#### Scenario: Test modifies a tracked file
- **WHEN** a test changes or deletes a tracked file while the branch and commit remain unchanged
- **THEN** the controller preserves the changed content in the run recovery directory and restores the original tracked content
- **AND** the test result is inconclusive and cannot be accepted as evidence

#### Scenario: Interrupted execution
- **WHEN** an execution is interrupted before tracked-file recovery completes
- **THEN** resuming attempts to verify and restore the recorded tracked baseline before another batch runs
- **AND** damaged backups or changes to the branch, commit or index stop automatic recovery

#### Scenario: Unsupported tracked file
- **WHEN** the tracked baseline contains a symbolic link, submodule or unsupported index flag
- **THEN** the controller stops without claiming that the repository is protected

### Requirement: Change review
The skill SHALL review only the selected change and its affected obligations when invoked by the archive lifecycle action.

#### Scenario: Review before archive
- **WHEN** OpenSpec delivers the change.archive.before action to GitHub Copilot
- **THEN** the skill reports findings in chat without starting a historical audit, changing files, syncing specifications or archiving the change

### Requirement: Audit output language
Every installation and update SHALL require an explicit BCP 47 output language and persist it in the installed skill settings. New audits SHALL record that language and a complete localized controller catalogue. The agent SHALL write report narrative and proof descriptions in the recorded language, and the controller SHALL localize generated headings, display labels and warnings. Machine filenames, paths, JSON keys, enum values, identifiers and original evidence SHALL remain unchanged.

#### Scenario: Review a project with a selected output language
- **WHEN** the installed output language is Spanish and a new audit starts
- **THEN** generated report text and explanatory JSON values use Spanish independently of the chat language
- **AND** the controller stores results under `.audit-openspec-runs/<run-id>/`
- **AND** the run includes `plan.json`, `status.json`, `plan.md`, `summary.md`, `coverage.md`, `remediation.md` and a `batches/` directory
- **AND** after completion the final review is available at `batches/final-review.md`

#### Scenario: An installation omits the language
- **WHEN** an installation, preview or update omits the language or supplies an invalid language tag
- **THEN** the installer rejects the request before changing any destination files

#### Scenario: A language has no built-in catalogue
- **WHEN** the selected language has no built-in controller catalogue
- **THEN** the agent translates every template value and prepares the catalogue through the controller before starting the audit
- **AND** a missing, incomplete or structurally invalid catalogue stops the audit without an English fallback

#### Scenario: Resume or rebuild after an installation language change
- **WHEN** an existing audit is resumed or rebuilt after another output language is selected for the installation
- **THEN** the saved audit retains its original language and catalogue and still requires its original Git baseline before review resumes
- **AND** legacy runs without a language field retain their original English output

#### Scenario: Preserve evidence and recovery data
- **WHEN** a report is generated in a different language from its source material
- **THEN** source titles, exact identifiers, raw execution evidence and tracked-file backups retain their original bytes or wording and the agent explains them in the selected output language

### Requirement: Report writing quality
The skill SHALL write clear, concise and coherent reports in the recorded output language for Product and technical readers. It SHALL explain expected and observed behavior, supported significance, evidence, uncertainty and an actionable follow-up without sacrificing precise technical references. The reviewer SHALL check this writing standard before each batch submission and the final review; schema validation alone SHALL NOT be described as a readability or semantic-quality assessment.

#### Scenario: Write a finding for both audiences
- **WHEN** the reviewer reports a discrepancy or an evidence gap
- **THEN** the account explains the product behavior, what was established, its supported or uncertain consequence and the next decision or action
- **AND** technical references support the explanation rather than replacing it with paths, identifiers or unexplained jargon

#### Scenario: Review writing before saving
- **WHEN** the reviewer prepares a batch or final submission
- **THEN** the reviewer checks clarity, completeness and consistency between the rule, observation, evidence, status, risk and action before saving
- **AND** missing evidence remains explicit rather than being replaced with an invented impact, cause or assurance

#### Scenario: Preserve readable report structure
- **WHEN** narrative review text contains paragraph breaks or a batch contains additional findings
- **THEN** generated Markdown preserves narrative paragraph boundaries and separates each additional finding's description, evidence and next action
- **AND** source text remains escaped so paragraph formatting does not introduce executable markup or unintended links

### Requirement: Skill release identity
The skill SHALL identify its current release as v1.7.0 using metadata.version in SKILL.md. The installer, controller, audit plan and reports SHALL expose that release independently of the OpenSpec CLI version and audit run ID.

#### Scenario: Identify the installed release
- **WHEN** a developer runs the controller with --version
- **THEN** it prints audit-openspec-drift v1.7.0 without creating audit files

#### Scenario: Record the first audit
- **WHEN** the developer starts the first historical audit with baseline-01
- **THEN** the plan and reports record skillVersion as 1.7.0
- **AND** the plan schema starts at format 1

#### Scenario: Install a selected release
- **WHEN** a developer requests installation with -Release v1.7.0
- **THEN** the installer verifies that the source metadata identifies version 1.7.0 before writing files
- **AND** a Git source checkout must match the v1.7.0 tag with unchanged managed source files
- **AND** a mismatch stops installation

### Requirement: OpenSpec minimum version and runtime compatibility
The controller SHALL require stable OpenSpec >= 2.3.0, check consumed CLI/JSON interfaces, allow extra fields and record the actual version. It SHALL stop with an actionable version-specific error for unsupported versions or incompatible interfaces. Resumed reviews SHALL retain their recorded CLI version. Offline status and rebuilding SHALL not require OpenSpec.

#### Scenario: Compatible later version
- **WHEN** a stable OpenSpec version later than 2.3.0 returns the required compatible command responses
- **THEN** the controller can create an audit plan and records that actual version in the plan and Markdown reports
- **AND** extra JSON fields do not cause rejection

#### Scenario: Unsupported or incompatible version
- **WHEN** OpenSpec is older than 2.3.0, is not a recognized stable semantic version, or a required CLI interface is incompatible
- **THEN** the controller stops planning or accepting further batches and explains the installed version, minimum or failing interface and recovery action
- **AND** it does not disguise a failed contract check as a successful partial audit

#### Scenario: Invalid source and unchanged execution version
- **WHEN** a compatible validator reports an invalid Spec
- **THEN** that source problem remains an audit warning instead of a version incompatibility
- **AND** changing the installed OpenSpec version later stops further review until the recorded version is restored or a new run is started

### Requirement: Conservative assertion candidates
The controller SHALL keep a passed case inconclusive when recognizable nested functions or callbacks prevent its source assertions from proving direct execution. It SHALL preserve the existing requirements for captured failing assertions and repeated failures.

#### Scenario: An assertion exists in an uncalled helper
- **WHEN** a passed case contains an assertion inside a recognizable nested function
- **THEN** that source assertion alone cannot establish a passing behavioral result

### Requirement: Incomplete initialization diagnostics
The controller SHALL reject unsupported OpenSpec versions before creating tracked-file backups and explain a prior incomplete initialization without overwriting its backups.

#### Scenario: A prerequisite is corrected before a plan exists
- **WHEN** an unsupported CLI prevents initialization before backups exist
- **THEN** the same unused run ID can be retried after correcting the prerequisite

#### Scenario: A failed attempt already has backups but no plan
- **WHEN** a new audit request encounters an existing baseline backup folder without a plan
- **THEN** the controller explains the incomplete initialization and asks for a new ID while preserving existing artifacts

### Requirement: Retained releases and bilingual release history
The catalogue and publication tools SHALL retain supported releases covered by the retention policy, preserve existing tags and historical catalogue entries, and require English and Spanish notes for every new publication.

#### Scenario: A correction release is published
- **WHEN** a new patch release is prepared with both translations
- **THEN** its English and Spanish notes are added to VERSIONS.md and earlier history entries keep their original version numbers
- **AND** preceding protected releases retain their download links and documentation

#### Scenario: A protected release is selected for obsolescence
- **WHEN** a catalogue edit or legacy support-status operation attempts to retire a protected release
- **THEN** validation rejects the change before public files or tags are altered

#### Scenario: Publish through a protected main branch
- **WHEN** an approved publication is prepared for a branch protected by pull request and status-check rules
- **THEN** the workflow pushes a separate release branch and opens a pull request instead of updating main directly
- **AND** the release pull request runs the required checks using a local-only candidate tag without publishing it
- **AND** after the pull request is merged the workflow creates the release tag at the actual merged commit without replacing an existing different tag

#### Scenario: A release tag cannot be created
- **WHEN** a merged release cannot be tagged because of a permission error, incompatible catalogue or conflicting tag
- **THEN** the tagging job fails without force-updating the tag
- **AND** maintainers can investigate and rerun the tagging job after correcting the cause

### Requirement: Readiness diagnostic
The controller SHALL inspect prerequisites without executing application tests or editing tracked files, return ready, ready_with_limitations or blocked, and optionally save localized diagnostic reports under the ignored audit root.

#### Scenario: Assess a project before auditing
- **WHEN** a user explicitly requests doctor with an unused report ID
- **THEN** the controller records tool, baseline, installation, language, test-layout and capacity checks in a separate diagnostic folder
- **AND** readiness does not establish product compliance

### Requirement: Structured obligations and unresolved reasons
New audits SHALL record declared business obligations and reason codes for unresolved evidence. Verification SHALL require direct passing proofs for every declared obligation and detected effect line. The agent SHALL split compound outcomes and review completeness rather than infer it from line counts.

#### Scenario: Two outcomes occur on one source line
- **WHEN** a scenario requires two separately declared effects
- **THEN** a verified result needs distinct direct assertions covering both obligations
- **AND** an unresolved legacy-shaped submission remains explicitly unmapped

### Requirement: Saved static-only execution policy
The controller SHALL freeze observed or static execution mode in each new plan. A static audit SHALL retain reports and recovery progress while rejecting observations, adapters and conclusive behavior verdicts.

#### Scenario: Continue a static review
- **WHEN** a static audit is resumed or submitted
- **THEN** its execution policy remains static and project tests cannot be invoked through the controller

### Requirement: Review public behavior explicitly
New plans SHALL record heuristic public-behavior candidates. Reviewers SHALL classify candidates against in-scope entries, add missed tracked locations and preserve earlier mapping events. Unreviewed, uncertain and unspecified behavior SHALL remain visible as limitations.

#### Scenario: Review an unrecognized entry point
- **WHEN** a reviewer adds a valid tracked source candidate and records a classification
- **THEN** the current public-behavior report includes it without replacing the original plan or previous reviews

### Requirement: Compare completed saved audits
The controller SHALL compare completed format-1 audits of the same project in a separate localized output folder, using source identities and preserved text rather than sequential IDs. Changed rules, ambiguous matches and missing evidence SHALL not be called demonstrated fixes.

#### Scenario: A discrepancy loses its execution evidence
- **WHEN** an earlier confirmed discrepancy has insufficient evidence in the later completed audit
- **THEN** the comparison reports that it was not reconfirmed and does not declare it resolved
- **AND** both original audit submissions remain unchanged

### Requirement: Product summary and decision history
The summary SHALL explain expected and observed behavior, supported impact, evidence and next decisions. Explicit user clarifications and follow-up decisions SHALL be appended separately without altering original conclusions or inventing owners.

#### Scenario: Product challenges a finding
- **WHEN** a valid decision and rationale target an existing audit entry
- **THEN** an immutable decision record and a readable decision log are produced
- **AND** the original verdict and execution evidence remain unchanged

### Requirement: Export local task proposals
The controller SHALL export accepted findings as local Markdown task proposals with evidence and report links. Export SHALL not create remote issues or modify application files.

#### Scenario: Hand over a completed review
- **WHEN** the user explicitly requests task export
- **THEN** proposals are written only under the run output folder for separate approval

### Requirement: Diagnostic evidence and repository coordination
Failed observations SHALL produce separate diagnostic attempts and normalized cases SHALL expose unresolved reason codes. Diagnostics SHALL not substitute for direct behavior proofs. Baseline-sensitive controller operations SHALL coordinate across run IDs in the same repository.

#### Scenario: A test environment fails
- **WHEN** an approved observation cannot produce a usable result
- **THEN** a diagnostic reason is stored separately without adding passing or failing business evidence
