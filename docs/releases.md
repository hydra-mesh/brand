# Release and rollback

Releases are distributed through [GitHub Releases](https://github.com/hydra-mesh/brand/releases) and Git tags. The npm tarball can be installed from disk. There is no npm registry publishing step. Pages tracks the latest verified main build, so use a release asset or exact tag for production.

## Prepare a release

1. Start on an up-to-date main checkout. Review the [public API](api.md) against the last stable tag. Choose a patch for compatible fixes, a minor for compatible additions, or a major for breaking changes. Never reuse a released version.
2. Run `npm version 1.2.0 --no-git-tag-version` with the intended version. Update the install command in the README and put a matching `## 1.2.0` section at the top of [CHANGELOG.md](../CHANGELOG.md). The guide takes its version from package.json. Include upgrade steps for changed behavior.
3. Run `npm ci`, install the browsers, then run `npm run build`. Review and stage the source, documentation, lockfile, generated files and any intentionally changed reference data. Run `npm test`, `npm run test:extended` and `npm audit`. Test the package in a clean checkout before pushing. Use `npm run test:models` to reproduce the full model matrix locally.
4. Give the final commit exactly the subject `Release v1.2.0` with the real version. Fetch main again and integrate concurrent changes before pushing. Push without force. Do not pre-create the tag. A regular commit does not create a release.

## What CI publishes

Core runs on Node 22. Extended includes Node 24 and the three browser model jobs. After both pass, the release job downloads the exact Core archives, verifies SHA-256, checks both manifests, checks the current main SHA and refuses an existing tag. It creates a GitHub Release targeting that commit, with notes from the changelog and three assets. A failed release blocks Pages deployment. Ordinary main pushes deploy after both required levels pass.

Verify a download in an empty directory with the GitHub CLI and GNU coreutils.

```sh
gh release download v1.1.0 --repo hydra-mesh/brand
sha256sum --check SHA256SUMS
npm install ./hydra-mesh-brand-1.1.0.tgz
```

From the checked-out release after building, run `npm run test:release` for the actual GitHub tag, packaged consumer and token mutation. Run `npm run test:live` against the deployed guide. Check the release tag resolves to the intended commit. A checksum verifies file integrity against the downloaded list. It does not authenticate the publisher.

## Recover

- **Failed build or release before publication.** Inspect the first failed job, the branch tip, tags and any draft release. Fix the issue in a new commit. If the tag already exists, preserve it and choose a new version. CI is push-only.
- **Bad published version.** Pin the app to the previous verified tag or tarball and update its lockfile. Document the affected version in the release notes. Do not move a tag or overwrite its assets.
- **Restore Pages.** Revert the affected changes on main using a new commit. Keep the release history and workflow intact. If the package changed, issue a new patch containing the restored behavior. Repeat the checks above. Avoid force pushes.
