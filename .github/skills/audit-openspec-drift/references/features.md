# Extended workflows for v1.6 audits

Read this with historical.md for a new v1.6 run. All artifact prose uses its saved output language; machine keys, codes, paths and IDs remain in English. Application code, tests and specifications are inputs. Do not repair them during an audit. Approved test execution still uses the original safeguards and is forbidden in static-only mode.

## Readiness before review

From the application root, `node "$CONTROLLER" doctor` returns checks without saving a report. `doctor --id check-01` additionally saves `doctor.json` and `report.md` under `.audit-openspec-runs/diagnostics/check-01/`. PowerShell uses `node $Controller` instead. Neither form runs application tests, installs dependencies or edits tracked files. Inspect `readiness`: `ready`, `ready_with_limitations` or `blocked`. Explain failures and warnings before choosing the audit. Ready means the inspected prerequisites are available, not that product behavior complies.

The checks include Node.js, Git, the attached clean baseline, OpenSpec's consumed CLI contract, installed language, tracked bytes/free space and likely test projects. .NET detection identifies the existing VSTest/TRX path; a Microsoft.Testing.Platform layout is flagged unsupported. Angular detection is conservative and does not certify every builder. A missing ready runner still permits an explicitly static review. Original diagnostic details, names and quoted output are preserved as evidence data.

For a console-only doctor in a language without a built-in catalogue, translate the complete language-template and pipe it directly to `doctor --catalog stdin`; no diagnostic files are saved. For a saved report in such a language, translate the complete `language-template` first and pipe `{language,messages}` to `prepare-language --area diagnostics --id check-01`. Use the same ID with doctor. For comparisons use `--area comparisons`. These prepared catalogues write only to their corresponding output folders. Do not silently fall back to English.

## Execution mode and each business obligation

A new audit accepts `--mode observed` (default) or `--mode static`, with the usual `--id`, `--spec` or `--change`. The choice is frozen in the plan. Static mode saves the same review reports and supports resumption, but the controller rejects observe and adapters. Never run a test directly to bypass this policy. Static conclusions remain unresolved; they cannot be verified or confirmed drift. Existing run IDs are never converted.

In addition to the historical submission fields, provide these fields for every v1.6 result:

- `impact`: explain supported business impact, or explicitly state that it has not been established. Do not invent consequences. The compatibility default states that impact has not been established.
- `reasonCode`: `null` for a conclusive result, otherwise one of the returned task's codes. Use `no_test`, `unsupported_runner`, `missing_dependency`, `ambiguous_test`, `assertion_not_mapped`, `skipped`, `environment_failure`, `invalid_report`, `conflicting_execution`, `unclear_requirement`, `static_only` or `manual_source` as appropriate. `not_assessed` is a compatibility default, not an adequate explanation for a completed investigation. Explain the specific limitation and next check in the narrative fields.

## Scenario-to-test signal

New plans identify scenarios with recognizable Given, When and Then steps and compare their title words with declarations found in tracked test source files. Supported declarations include JavaScript and TypeScript `it`/`test` titles, Python `test_` functions, and annotated C# or Java test methods. A title candidate is a search lead only; inspect the test body, assertion and actual execution before using it as evidence. A missing title match does not prove that no test exists: check for differently named or unsupported tests. Record `no_test` only after that review, as insufficient evidence rather than confirmed drift. Scenarios without recognizable Given/When/Then steps are not automatically counted as executable. The index reads tracked source but does not execute tests; inaccessible, oversized or invalid files make the search explicitly incomplete.
- `obligations`: an array of `{id,condition,expected,prohibited,sourceLines}`. Use a short unique ID within the entry. Write a single observable effect in `expected`, its relevant conditions and forbidden side effects; say explicitly when no prohibited effect is specified. `sourceLines` is a nonempty array of original 1-based integers inside the entry's source span. For a scenario use its `line` through `end`; for a requirement use `requirementLine` through `requirementEnd`. Split compound outcomes on the same line into multiple obligations.
- Each conclusive `proof` also names `obligation`, its declared obligation ID, and retains the original execution, test, assertion, effectLine and explanatory fields. Its effectLine must be a sourceLine of that obligation. One assertion cannot establish two distinct obligations in the same entry, even across repeated executions. A parent can reuse the child's evidence where it proves the same obligation.

Verification requires passing proofs for every declared obligation and every detected effect line, plus verified child scenarios for a full requirement. New v1.6.1 proofs additionally name a matching killed `mutation`, captured by the [isolated mutation protocol](historical.md#prove-test-sensitivity-with-isolated-mutations). A textual `wouldFailIf` alone is insufficient. Use `mutation_missing`, `mutation_survived` or `mutation_inconclusive` when sensitivity has not been demonstrated. A reproduced failing original assertion can establish confirmed drift while other obligations remain explicitly uncovered; deliberately induced mutation failures never establish drift. An unresolved legacy-shaped submission is accepted with an empty matrix and `not_assessed`; reports flag unmapped business obligations and partial coverage. It can never become conclusive without explicit mapping.

The agent must interpret the entire source, including conditions outside scenarios. The structured matrix is a review aid, not automatic natural-language understanding or runtime assertion coverage. Review the interpretation before save. `obligations.md` shows conditions, required/prohibited effects, original locations and proof references. Unmapped and unsupported effects remain visible.

Execution receipts retain normalized cases, command arguments, outcomes and reason codes. Failed attempts save a separate record under `attempts/`; these are diagnostics, not passing or failing business evidence. Raw test stdout/stderr remain suppressed and temporary runner reports are removed. Do not invent a log or verdict for an unavailable result. The controller serializes baseline-sensitive operations across runs in the same repository; saved audits and status queries may coexist. Controllers from older releases do not participate in this new repository lock; do not run old and new audit executions concurrently in the same working tree.

## Trace public behavior back to Specs

Planning builds heuristic candidates in `plan.surfaceInventory`; tasks return them as `surfaceCandidates`. Read their tracked source paths and original line numbers. They may include false positives or miss behavior. Add missed candidates yourself when appropriate; do not claim that a pattern scan found everything.

Pipe this shape to `surfaces` with the exact run controllerArgs:

`{runToken,mappings:[{surfaceId,status,entryIds,explanation}],additions?:[{id,path,line,kind}]}`

Use `mapped`, `unspecified`, `out_of_scope` or `uncertain`. A mapped candidate needs existing entry IDs; the other statuses need `entryIds: []`. Explain its observable purpose and the relationship or gap. Additional IDs begin with `S`, must be unique and cite tracked source; kind is `endpoint`, `ui_route`, `job` or `event`. Example IDs: `Smanual-01`. The command saves an append-only event; later classifications supersede earlier ones in the derived report without deleting history. Use `public-behavior.md` in the final reverse review. An unspecified behavior is a specification gap to investigate, not proof of an implemented defect. Unreviewed, uncertain and unspecified candidates keep coverage limited.

## Compare completed audits

`compare --id comparison-01 --before baseline-01 --after baseline-02` reads two completed saved audits in the same project and saves a separate report under `comparisons/comparison-01/`. References are folder paths relative to `.audit-openspec-runs/`, such as `specs/booking/review-01` or `changes/add-booking/review-02`. Do not pass an absolute path, parent traversal or a controller scope selector. A comparison ID must be unused.

The comparison can read original format-1 audits, including v1.5.x. It matches source path, requirement/scenario identity and preserved source text rather than sequential entry IDs. It includes the parent conditions and selected scenario text. Duplicate identities, absent source snapshots, renamed paths, changed rules or different recorded tool environments are not automatically treated as fixes. Source snapshots are read only from the original audit's baseline backups; do not read today's Spec to reconstruct yesterday's intent.

A reproduced discrepancy followed by direct verified evidence is labelled new passing evidence, never automatic proof of a deployed fix. A discrepancy followed by insufficient evidence is not reconfirmed and is not declared resolved. Additional findings are listed for manual comparison. Different report languages do not translate original source titles. The installed language is frozen in the comparison's own catalogue. Both original runs remain unchanged. No tests run and the current Git branch need not be restored to an old audit's baseline.

## Product decisions and local task export

The existing summary.md presents the main expected/observed behaviors, evidence and next decisions. Distinguish impact from certainty. The controller does not invent business consequences, owners or deadlines.

After an explicit user decision, pipe `{runToken,target,decision,rationale,owner?,action?}` to `decide` with the saved run's scope/ID. Target is an existing entry ID, an additional finding ID such as `B0001-F1`, or `audit`. Decision is `investigate`, `accepted_action`, `clarification` or `false_positive`. Obtain the rationale and any owner from the user; do not invent them. `decisions/D000001.json` and later records are append-only and render into decisions.md. A false-positive opinion does not erase the finding or upgrade evidence. These new records require a v1.6 audit.

`export-actions` with the saved scope/ID generates local Markdown proposals under `actions/`. Each contains the expected/observed behavior or finding, evidence, next action and report link. The user reviews and approves implementation separately. No GitHub issue, message or external task is created. Decisions and export can run after the project revision changes because they operate on saved records; they do not resume review or restore tracked files.

Original audit submissions remain immutable. Status is read-only. Rebuild regenerates derived reports using saved data, not a fresh investigation. Resume still requires the recorded skill release, OpenSpec version, scope, language and Git baseline. After updating the skill, keep the old reports and start a new audit rather than modifying its plan.
