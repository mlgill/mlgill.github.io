# mlgill.github.io

[![Site and CV visual tests](https://github.com/mlgill/mlgill.github.io/actions/workflows/site-tests.yml/badge.svg)](https://github.com/mlgill/mlgill.github.io/actions/workflows/site-tests.yml)
[![Ruby 3.3.10](https://img.shields.io/badge/Ruby-3.3.10-CC342D?logo=ruby&logoColor=white)](./.ruby-version)
[![Node.js 24.18.0](https://img.shields.io/badge/Node.js-24.18.0-339933?logo=nodedotjs&logoColor=white)](./.node-version)
[![Jekyll + Puppeteer](https://img.shields.io/badge/stack-Jekyll%20%7C%20Puppeteer-0A66C2)](#build-and-verification-pipeline)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)](./LICENSE)

Source for the personal academic website of Michelle Lynn Gill, Ph.D. ([michellelynngill.com](https://michellelynngill.com)). Built with Jekyll and `jekyll-scholar`, deployed via Netlify, and paired with a Puppeteer pipeline that generates descriptive and concise CV PDFs directly from the rendered site.

- Single-source CV and publication rendering: `_bibliography/papers.bib` drives `/publications/`, recent landing-page papers, and both web and print CV editions (`/cv/`, `/cv/concise/`, `GillMichelle_DescriptiveCV.pdf`, `GillMichelle_ConciseCV.pdf`).
- Unified build orchestrator: [`scripts/site.sh`](scripts/site.sh) runs the same production build and validation steps locally, on Netlify (`netlify.toml`), and in GitHub Actions so deploys and CI never drift.
- Deterministic multi-layer testing: verifies routes, bibliography ordering, text snapshots, structural PDF metadata (`pdfjs-dist`), light/dark desktop and mobile browser captures, plus pixel-exact 144 DPI PDF page baselines rendered with a fixed prepared date.

## Quick start

Use Ruby 3.3.10 with Bundler and Node.js 24.18.0 with npm, as pinned in [`.ruby-version`](.ruby-version) and [`.node-version`](.node-version). The local server uses Python 3. Responsive WebP images are already in `assets/img/`.

For regression tests and baseline updates, start a native Linux ARM64 Docker engine with the Buildx plugin (`docker buildx version` or `docker-buildx version`). On Apple Silicon, use an ARM64 VM without Rosetta. The image supplies Chrome, fonts and Poppler. Local serving and Netlify builds run natively without Docker.

```sh
# 1. Install Ruby/Node dependencies and a project-local Chrome for Puppeteer
bash scripts/setup.sh

# 2. Build the site, generate both CV PDFs, and serve at http://localhost:4000
bash scripts/site.sh serve

# 3. Run the complete production-build and regression suite
bash scripts/site.sh test
```

## Build and verification pipeline

```mermaid
flowchart TD
    SRC["Jekyll sources + _bibliography/papers.bib"] --> BUILD["scripts/site.sh build (Ruby 3.3.10 + jekyll-scholar)"]
    BUILD --> SITE["_site/ HTML routes (including /cv/ and /cv/concise/)"]
    SITE --> NATIVE["Netlify: content checks, deploy-date PDFs and structural checks"]
    NATIVE --> DEPLOY["Publish _site"]
    DEPLOY --> VERIFY["Check public commit, CV downloads and caching"]
    SITE --> ARM["Local and GitHub validation: Linux ARM64 Docker"]
    ARM --> CONTENT["Routes, CV parity, bibliography order and snapshots"]
    ARM --> BROWSER["Desktop and mobile screenshots in both themes"]
    ARM --> PDFGEN["Fixed-date CV PDFs"]
    PDFGEN --> STRUCT["Page structure, prepared date and text snapshots"]
    PDFGEN --> PDFVIS["Pixel-exact 144 DPI page comparisons"]
```

## Orchestrator commands (`scripts/site.sh`)

| Command                                              | Purpose                                                                                                                            |
| :--------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| `bash scripts/setup.sh`                              | Installs Ruby and Node dependencies, installs project-local Chrome for Puppeteer, and launches Chrome once to verify it.           |
| `bash scripts/site.sh serve`                         | Builds the development site, generates both CV PDFs, verifies non-empty PDF output, and serves `_site` on `http://localhost:4000`. |
| `bash scripts/site.sh build development`             | Runs a clean Jekyll development build without generating PDFs.                                                                     |
| `bash scripts/site.sh netlify`                       | Runs the exact production Netlify build: content checks, dated CV PDF generation, and `pdfjs-dist` structural validation.          |
| `bash scripts/site.sh test`                          | Builds the production site natively and runs content, browser and PDF checks in Docker.                                            |
| `bash scripts/site.sh visual` / `visual:docker`      | Aliases for the full suite.                                                                                                        |
| `bash scripts/site.sh visual:prepare`                | Builds the production site once for separate checks.                                                                               |
| `bash scripts/site.sh visual:browser` / `visual:pdf` | Runs one suite in Docker against the prepared site.                                                                                |
| `bash scripts/site.sh visual:update-baselines`       | Builds the site and refreshes browser images, PDF page images and all content snapshots in Docker.                                 |

## Regression testing and baselines

Local validation and GitHub Actions use the same [ARM64 renderer](docker/visual.Dockerfile). Building the image can require network access. Validation and baseline updates run offline (`--network none`) with the image’s own Chrome cache and Node modules.

Browser comparisons allow a small amount of rasterization variation. PDF checks use the fixed date `2026-07-29` and require the same number of pages, identical dimensions and **zero differing pixels** at 144 DPI. Netlify generates production PDFs with the deploy date.

Inspect failures in `tmp/browser/visual-diffs` and `tmp/pdfs/visual-diffs`. For an intentional change, review the site and both PDFs first. The following commands refresh all visual and content fixtures together, then verify them against a fresh production build.

```sh
bash scripts/site.sh visual:update-baselines
bash scripts/site.sh test
```

Review every changed image and text fixture before committing. See the [test guide](scripts/tests/README.md) for comparison rules and ways to reuse an existing build.

## Puppeteer browser maintenance

Native setup, local serving and Netlify use the repository’s `.cache/puppeteer` directory, configured in [`.puppeteerrc.cjs`](.puppeteerrc.cjs). These maintenance commands affect only that native cache.

```sh
npm --prefix scripts run browser:verify   # Confirm Chrome exists and launches
npm --prefix scripts run browser:clean    # Remove only this repository's Puppeteer cache
npm --prefix scripts run browser:setup    # Verify Chrome, reinstalling if missing or incomplete
```

## Deployment and CI

### Releasing changes

1. Open a pull request against `main`. GitHub requires the branch to be up to date and **Site and CV validation** to pass. No second reviewer is required.
2. Review the Netlify preview for site changes. [Site tests](.github/workflows/site-tests.yml) run on Linux ARM64 against the proposed merge. A README-only change reports success without building the renderer. Failed visual comparisons are available as artifacts for seven days.
3. Merge the PR. Netlify builds production from `main`. GitHub skips the duplicate visual run. Use **Run workflow** under Site and CV visual tests for a manual rerun.

### Production checks and recovery

Netlify runs `bash scripts/site.sh netlify` using [netlify.toml](netlify.toml). It checks content and validates both PDFs before publishing. The PDFs use the New York build date. The site footer uses the source commit date. The [build cache](netlify/plugins/build-cache/index.js) reuses Chrome and Node dependencies. [Deploy filtering](scripts/netlify-ignore.sh) skips changes limited to documentation, CI and visual fixtures.

The [release check](netlify/plugins/verify-deployment/index.js) runs after publishing. It verifies the commit on the homepage and both CV pages, checks the PDF cache policy and compares both downloads with the validated files. A failure appears in the Netlify deploy log and does not undo the publish. Check the public URLs and deploy log first. If visitors received a broken release, republish the last known good deployment in Netlify and revert the offending change through a PR.

[Prettier](.github/workflows/prettier.yml) and [CodeQL](.github/workflows/codeql.yml) run separately. [Dependabot](.github/dependabot.yml) groups GitHub Actions version updates monthly for review.

## License and attribution

Based on the [al-folio](https://github.com/alshedivat/al-folio) Jekyll theme under the [MIT License](./LICENSE).
