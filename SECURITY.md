# Security policy

## Report a security issue

[Open an issue](https://github.com/hydra-mesh/brand/issues/new) with a short description of the impact, the affected version or commit, and your browser or build environment. Include a minimal example using dummy data if it is safe to share.

**Issues are public.** Leave out credentials, personal information, private files and details that could put users at risk. If the details are sensitive, open a short issue with the affected component and version only.

## Supported versions

Security fixes target the latest stable release on the 1.x line. Upgrade to the latest patch and use the exact release tag or commit in production. Review [release notes](CHANGELOG.md) for fixes and migration guidance.

## Using the library safely

Serve the JS, CSS, fonts and SVGs from the same trusted build. Treat SVG as active content. The loader checks the asset identity and structure. It does not sanitize arbitrary uploads. Keep user-supplied SVGs out of the library asset paths. The library never requests microphone access.
