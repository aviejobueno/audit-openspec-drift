# Versions

[Open the current catalogue](https://github.com/aviejobueno/audit-openspec-drift/blob/main/VERSIONS.md). A copy viewed inside a tag records the catalogue at that revision. Consult main for current support status.

**Latest supported version — [v1.0.0](https://github.com/aviejobueno/audit-openspec-drift/tree/v1.0.0)**

Choose a supported version, download its ZIP or clone its exact tag, and use that version's installer and documentation. main is the development branch.

| Version | Status | Installation package | Documentation for that version |
| --- | --- | --- | --- |
| v1.0.0 | **Latest · Supported** | [Download ZIP](https://github.com/aviejobueno/audit-openspec-drift/archive/refs/tags/v1.0.0.zip) | [Overview](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.0.0/README.md) · [English](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.0.0/audit-openspec-drift-guide-en.md) · [Español](https://github.com/aviejobueno/audit-openspec-drift/blob/v1.0.0/audit-openspec-drift-guide-es.md) |

## Obsolete versions

No versions are currently declared obsolete.

Obsolete versions have no download link in this catalogue and must not be selected for new installations. Their tags and documentation are retained for historical reference. GitHub public tags still expose source archives and Git history, so this catalogue cannot technically prevent retrieval of that source.

## How versions are maintained

The source of truth is [releases.json](releases.json). Tags identify immutable source snapshots. Support status is maintained separately on main, without changing tags or their documentation.

1. Prepare and test a release. Apply the MAJOR.MINOR.PATCH policy in the [README](README.md#release-versioning), keeping the skill metadata and its documentation aligned.
2. Add the planned tag to releases.json as supported and set latest to the highest supported version. Keep every existing version in the catalogue.
3. Run `node scripts/update-versions.mjs render`. It generates the catalogue and README banner before the tag exists. Commit the release files, metadata, guides and generated pages together.
4. Create the matching annotated tag at that commit, then run `node scripts/update-versions.mjs check` and the tests. This order gives the tag its own complete documentation and catalogue snapshot. Never move or replace a published tag.
5. Publish main and the tag together with `git push --atomic origin main refs/tags/<version>`, replacing <version> with the selected tag. Verify the links on GitHub.

To declare a version obsolete, change only its catalogue entry to obsolete, record a reason and a supported replacement, and update latest if necessary. Regenerate and validate the files, then publish the catalogue changes on main. Do not remove its entry, tag or guides.

The check command verifies that each tag exists and contains README.md, both guides and the skill metadata with the matching version. It writes no files into your application.
