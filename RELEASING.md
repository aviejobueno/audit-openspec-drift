# Publishing versions

Use **GitHub Actions → Publish version → Run workflow** to publish a new tagged version. The workflow updates the version, current documentation, the bilingual README and catalogue in one release commit, then creates the tag at that exact commit. Every existing tag and its documentation remain intact. From v1.5.0 onward, releases remain supported and downloadable; a new release never withdraws the preceding one. README.md contains separate English and Spanish sections. Older tags keep their original documentation.

## Run the workflow

1. Merge the changes intended for the release into `main` and review them. Open the repository's [Actions page](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/publish-version.yml).
2. Select **Publish version**, then **Run workflow**. Select the **main** branch.
3. Enter the exact next version, including `v`, a one-line English release summary, English release notes and their Spanish translation. Explain changes, impact and upgrade instructions using prose or lists without level 1–3 headings; the publisher adds the version heading. Use the next minor version for an improvement, the next major version for a large change, or the next patch version for a bug fix. The workflow rejects reused versions and skipped increments.
4. Leave **dry_run** enabled to test and preview the proposed release without publishing. This prepares a local commit and tag only on the temporary runner. Download the **release-preview** artifact to inspect the patch.
5. To publish, run the workflow with the same version and summary and disable **dry_run**. It prepares the current `main` revision again, validates it and publishes `main` and the annotated tag in one atomic Git push.
6. Confirm the green run, the updated [README](README.md), the [version catalogue](VERSIONS.md) and the tag's two guides. The prepared version and dry-run setting appear in the run summary.

Installing this automation does not publish a new skill version. The current supported version remains in [releases.json](releases.json) until a publication completes successfully. A dry run also leaves that public catalogue unchanged.

The source metadata may already contain the exact next development version (for example 1.6.1 while the published catalogue still recommends v1.6.0). Preparation accepts that state and publishes the selected next version normally. Keep pending changes in [RELEASE_NOTES.md](RELEASE_NOTES.md); supply their English and Spanish text to the workflow so publication records it in releases.json and VERSIONS.md. Do not add a downloadable catalogue entry before its tag is prepared and validated.

## What runs automatically

Checkout uses the SHA-256 Git object format of this repository. The workflow initializes Git with that format and uses the current checkout action.

The multiplatform workflow additionally tests the required CLI contract and audit/baseline behavior with both OpenSpec 2.3.0 and 2.5.0 on Windows, macOS and Linux. It does not certify future versions or interactive agent sessions.

The **Validate on Windows**, **Validate on Linux** and **Validate on MacOS** jobs run on pushes to main, pull requests and manual runs. All three install Node.js 22.20.0 and OpenSpec 2.3.0, validate OpenSpec documents and the version catalogue, and run all repository tests. The Linux and macOS jobs also select Python 3.12 and run the Python TRX-reader tests. GitHub-hosted Ubuntu and macOS include PowerShell for the installer integration tests. Publication waits for all three jobs to succeed.

Require the exact check names **Validate on Windows**, **Validate on Linux** and **Validate on MacOS** in the main branch ruleset under **Require status checks to pass**. Workflow dependencies gate publication; the repository ruleset makes the same checks mandatory before a pull request can merge. These settings are managed in GitHub and are not installed into target projects.

For a manual run on main, the publication job then:

- Serializes release jobs so two versions cannot publish at once.
- Checks for a clean checkout, valid version, unused tag and a valid catalogue.
- Updates the skill metadata, the current bilingual README, both current guides, review protocol and tool specification to the selected version.
- Adds the release to releases.json without changing existing entries or withdrawing existing supported releases.
- Stores the supplied English and Spanish notes in releases.json and renders them in VERSIONS.md, preserving previous entries and policy anchors. Preparation rejects missing notes before changing release files.
- Regenerates VERSIONS.md, the English and Spanish README banners and support notices in the README and both guides.
- Creates one release commit and its annotated tag locally.
- Revalidates OpenSpec, catalogue consistency and all tests against the prepared version.
- Uploads a preview patch and, when dry_run is disabled, publishes both refs together.

The tag contains its own README, English guide, Spanish guide and catalogue snapshot. The live catalogue on main remains authoritative for support status. Published tags are never moved or overwritten.

This publishes Git tags and their source archives. It does not create GitHub Releases pages. Version downloads continue to use the exact tags listed in the catalogue.

## Permissions and failures

The validation job has read access. The publication job uses the repository's built-in GITHUB_TOKEN with `contents: write`. No personal access token or additional secret is required. Repository and organization policies must allow that token to push the release commit and create the tag.

If branch or tag protection rejects the push, the job fails without bypassing the protection. A concurrent change on main also rejects the atomic push, leaving neither a partial release commit nor a new remote tag. Review the error and rerun from the current main revision after the repository's normal publication requirements are satisfied.

A successful publication rejects reuse of that version. Choose the next version for further changes. If a failed run did not publish, it may be rerun with the same requested version. GitHub token pushes do not generally start another workflow, so the prepared release is validated before its push.

The workflow requires GitHub Actions to be enabled and permission to run it. Queued release jobs can be superseded by newer queued runs under GitHub's concurrency behavior. Inspect the Actions page for their state.

## Local maintainer commands

The same implementation is available for trusted local work. Start on a clean main branch synchronized with origin/main, with Git, Node.js, PowerShell 7 and a compatible stable OpenSpec >= 2.3.0 available (2.3.0 is the reference used by the full publication suite).

Set `RELEASE_VERSION`, `RELEASE_SUMMARY`, `RELEASE_NOTES_EN` and `RELEASE_NOTES_ES` in your environment, then run `node scripts/publish-version.mjs prepare`. This modifies the current release files, creates a local commit and tag, and records the preparation state inside the Git directory. Run `node scripts/update-versions.mjs check`, `openspec validate --all --strict --json` and `node --test` before publishing. The explicit `node scripts/publish-version.mjs publish` command performs the atomic push. Local publication is intended for maintainers who run those validations themselves. The GitHub workflow performs them automatically.

For support-status changes, use [Historical support-status tools](#historical-support-status-tools).

## Historical support-status tools

The retained legacy tools reject v1.5.0 and every later version. The catalogue validator also rejects an obsolete status for that protected range. They exist only for historical entries before v1.5.0.

Use [GitHub Actions → Legacy support status (before v1.5.0)](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/obsolete-version.yml) to change support status. This workflow changes main only. It never creates, moves or deletes a version tag and never edits the documents inside existing tags.

1. Select **Run workflow** on **main**.
2. Enter **version**, the exact supported tag to declare obsolete.
3. Enter **replacement**, a different existing supported version.
4. Provide **reason**, a one-line English explanation that will appear in the public catalogue.
5. Keep **dry_run** enabled to prepare and test the change without publishing. Inspect the **obsolete-preview** artifact.
6. Run again with the same inputs and disable **dry_run** to publish. The workflow revalidates the current main revision, prepares a support-status commit, tests it and pushes that commit without pushing tags.
7. Check VERSIONS.md, the bilingual README and both guides. The obsolete entry should retain its documentation links and lose its catalogue download link. The README keeps a compact recommended-version notice and a link to the live catalogue. The guides retain the detailed support and obsolescence notices. Both update automatically in English and Spanish; recorded reasons remain in their original English.

The workflow requires a supported replacement. If the selected version was latest, it selects the highest version still supported for the latest banner. It updates existing obsolete notices that recommended the withdrawn version to recommend the chosen replacement, preserving their recorded reasons.

If main's checked-out skill itself becomes obsolete, the README displays a warning directing readers to supported downloads and version-specific guides. The versioned documents remain available through their tags. Public Git history and tag source archives remain accessible as described in VERSIONS.md.

Publication and obsolescence jobs share the same concurrency group. A concurrent change on main rejects the push. Existing tags are checked before publication and are never included in the push. Repository protections are respected and no personal access token is required.

The automation rejects unknown tags, already obsolete versions, self replacements, obsolete replacements and missing reasons. It does not choose which release to withdraw for you. Installing this workflow does not declare any release obsolete and does not change the skill version.

Local maintainers can set OBSOLETE_VERSION, REPLACEMENT_VERSION and OBSOLETE_REASON, run `node scripts/obsolete-version.mjs prepare`, review and validate the changes, then explicitly run `node scripts/obsolete-version.mjs publish`. The local preparation creates a commit but does not publish it. Use a clean main branch synchronized with origin/main.
