# Contributing to Hydra Mesh Brand

Use English for code, documentation, examples, pull requests and issues. Keep the original head identifiers and the Unicode fixtures used to exercise text handling.

## Start locally

Use a full Git checkout with tags, Node 22.12+ on the 22 line or Node 24, npm, Git and tar. From the repository root run

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm run build
python3 -m http.server 3000 --bind 127.0.0.1 --directory _site
```

Open [the local guide](http://127.0.0.1:3000/brand/). Run tests in a second terminal and reload after each build. Builds replace `dist/` and `_site/`. Keep long-running tests in a separate checkout.

## Make a change

1. Edit [src](src/). Change design values only in [brand.tokens.json](src/brand.tokens.json). Roles refer to the sRGB palette. Follow the DTCG 2025.10 [Format](https://www.designtokens.org/tr/2025.10/format/) and [Color](https://www.designtokens.org/tr/2025.10/color/) specifications.
2. Keep one SVG per identifier in [src/heads](src/heads/). Preserve the view box, `data-head`, and the ear, jaw, awake and sleep groups. The build derives the logo from Tand. Check all four poses with both motion preferences.
3. Run `npm run build` and stage the generated changes under `dist/` and `assets/colors.css`. These files let users install directly from Git. Keep [approved tokens](tests/fixtures/approved-tokens.json), [declarations](tests/fixtures/public-api.txt) and screenshot references independent. Update them only for a reviewed design or API change.
4. Run `npm test` and `npm run test:extended`. Review the generated diff, reports and [test matrix](docs/testing.md). Include a minimal regression test for bug fixes.
5. For a release, follow [the release checklist](docs/releases.md). Report security concerns through [GitHub Issues](SECURITY.md).

## Dependencies and workflow maintenance

Keep the library free of runtime dependencies. Review development dependency updates in small groups. Check upstream changes and licenses, inspect lockfile changes and run `npm audit`. Use `npm ci` in a clean checkout before accepting an upgrade. For a Playwright update, reinstall its browsers and review each engine's screenshots separately. Document any compatibility change.

Pin each GitHub Action to its full upstream commit SHA. Verify the SHA against the upstream release before updating the comment and pin together. Run actionlint on [.github/workflows/brand.yml](.github/workflows/brand.yml). The default token is read-only. Only the release job can publish repository content and only the deployment job can publish Pages. Keep secrets out of builds and artifacts. CI runs only on branch pushes.
