# Publishing versions

Use **GitHub Actions → Publish version → Run workflow** to publish a new tagged version. The workflow updates the version, current documentation, README and catalogue in one release commit, then creates the tag at that exact commit. Every existing tag and its documentation remain intact.

## Run the workflow

1. Merge the changes intended for the release into `main` and review them. Open the repository's [Actions page](https://github.com/aviejobueno/audit-openspec-drift/actions/workflows/publish-version.yml).
2. Select **Publish version**, then **Run workflow**. Select the **main** branch.
3. Enter the exact next version, including `v`, and a one-line English release summary. Use the next minor version for an improvement, the next major version for a large change, or the next patch version for a bug fix. The workflow rejects reused versions and skipped increments.
4. Leave **dry_run** enabled to test and preview the proposed release without publishing. This prepares a local commit and tag only on the temporary runner. Download the **release-preview** artifact to inspect the patch.
5. To publish, run the workflow with the same version and summary and disable **dry_run**. It prepares the current `main` revision again, validates it and publishes `main` and the annotated tag in one atomic Git push.
6. Confirm the green run, the updated [README](README.md), the [version catalogue](VERSIONS.md) and the tag's two guides. The prepared version and dry-run setting appear in the run summary.

Installing this automation does not publish a new skill version. The current supported version remains in [releases.json](releases.json) until a publication completes successfully. A dry run also leaves that public catalogue unchanged.

## What runs automatically

Checkout uses the SHA-256 Git object format of this repository. The workflow initializes Git with that format and uses the current checkout action.

The **Validate on Windows** job runs on pushes to main, pull requests and manual runs. It installs Node.js 22.20.0 and OpenSpec 2.3.0, validates OpenSpec documents and the version catalogue, and runs all repository tests with PowerShell 7 on a Windows runner.

For a manual run on main, the publication job then:

- Serializes release jobs so two versions cannot publish at once.
- Checks for a clean checkout, valid version, unused tag and a valid catalogue.
- Updates the skill metadata, current README, both current guides, review protocol and tool specification to the selected version.
- Adds the release to releases.json without changing existing entries.
- Regenerates VERSIONS.md and the README banner.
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

The same implementation is available for trusted local work. Start on a clean main branch synchronized with origin/main, with Git, Node.js, PowerShell 7 and OpenSpec 2.3.0 available.

Set `RELEASE_VERSION` and `RELEASE_SUMMARY` in your environment, then run `node scripts/publish-version.mjs prepare`. This modifies the current release files, creates a local commit and tag, and records the preparation state inside the Git directory. Run `node scripts/update-versions.mjs check`, `openspec validate --all --strict --json` and `node --test` before publishing. The explicit `node scripts/publish-version.mjs publish` command performs the atomic push. Local publication is intended for maintainers who run those validations themselves. The GitHub workflow performs them automatically.

For an obsolete version, update its status, reason and supported replacement in releases.json, run the catalogue renderer and checks, then commit that support-status change on main. Keep its tag and documentation. See [Versions](VERSIONS.md) for the public archive limitations.
