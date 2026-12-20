# Audit OpenSpec Drift Specification

## Purpose

Define how the repository skill reviews OpenSpec requirements against the implementation and test evidence in a target project.

## Requirements

### Requirement: Project installation
The installer SHALL copy the skill entry point, references and controller scripts to the target project's GitHub Copilot skill directory while preserving the target's OpenSpec artifacts.

#### Scenario: Install in an existing OpenSpec project
- **WHEN** a developer installs the skill in a project with an openspec directory
- **THEN** the skill is available at .github/skills/audit-openspec-drift/SKILL.md
- **AND** the project's configuration, specifications, changes and other skills are unchanged

#### Scenario: Protect an existing installation
- **WHEN** an installation already exists and an update was not requested
- **THEN** the installer stops before overwriting the skill

### Requirement: Historical inventory
The controller SHALL inventory current capabilities in OpenSpec 2.3.0, identify active changes and archived context separately, and plan review batches by capability.

#### Scenario: Plan a complete audit
- **WHEN** an audit starts on a project with readable specifications
- **THEN** each detected scenario receives a unique identifier within the plan
- **AND** no review batch exceeds the configured entry limit
- **AND** a cross-capability review follows the capability batches

#### Scenario: Missing evidence or unreadable specifications
- **WHEN** a document cannot be read or a requirement has no detected scenarios
- **THEN** the plan records a review entry and a scope warning

### Requirement: Evidence and coverage
The skill SHALL distinguish verified behavior, confirmed divergence, indications, missing evidence and unresolved decisions. The controller SHALL reject incomplete or inconsistent batch submissions.

#### Scenario: A batch is incomplete
- **WHEN** a submission omits, repeats or adds an entry ID
- **THEN** the batch remains pending

#### Scenario: A test did not run
- **WHEN** a submission labels a scenario as verified without a passing check
- **THEN** the controller rejects the submission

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
- **THEN** the controller regenerates Markdown reports without asking the agent to repeat its reviews

### Requirement: Change review
The skill SHALL review only the selected change and its affected obligations when invoked by the archive lifecycle action.

#### Scenario: Review before archive
- **WHEN** OpenSpec delivers the change.archive.before action to GitHub Copilot
- **THEN** the skill reports findings in chat without starting a historical audit, changing files, syncing specifications or archiving the change

### Requirement: English audit artifacts
The skill SHALL use English for managed filenames, generated directory names, CLI commands, JSON fields, status labels and report prose. It SHALL preserve source identifiers, original titles, paths and commands for traceability.

#### Scenario: Review a project in another language
- **WHEN** a user requests an audit in Spanish
- **THEN** the agent can respond in Spanish in chat and writes the review in English
- **AND** the controller stores results under `.audit-openspec-runs/<run-id>/`
- **AND** the run includes `plan.json`, `status.json`, `plan.md`, `summary.md`, `coverage.md`, `remediation.md` and a `batches/` directory
- **AND** after completion the final review is available at `batches/final-review.md`

#### Scenario: Update an original installation
- **WHEN** a developer requests an update of the original installation
- **THEN** the installer preserves previous audit runs and retires only unchanged obsolete skill files
- **AND** an edited obsolete file stops the update before any managed files are replaced
