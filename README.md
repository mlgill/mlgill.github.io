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

Runtime versions are pinned in [`.ruby-version`](.ruby-version) (`Ruby 3.3.10` with Bundler) and [`.node-version`](.node-version) (`Node.js 24.18.0` with npm); Netlify and GitHub Actions read the same files. Local development also requires Python 3 (static server) and Poppler (`pdftoppm` for PDF visual regression tests, e.g., `brew install poppler` on macOS). Responsive WebP variants for the profile photo are pre-generated in `assets/img/`, so ImageMagick is not required. Using `rbenv` and a Node version manager is recommended.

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
    SITE --> CONTENT["test:content (routes, CV parity, bibliography order, text snapshots)"]
    SITE --> PDFGEN["scripts/generate-cv-pdf.js (project-local Puppeteer Chrome)"]
    PDFGEN --> PDFS["GillMichelle_DescriptiveCV.pdf + GillMichelle_ConciseCV.pdf"]
    PDFS --> STRUCT["test:pdf:structure (pdfjs-dist: page size, headings, prepared date, text)"]
    CONTENT --> DEPLOY["Netlify deploy (scripts/site.sh netlify)"]
    STRUCT --> DEPLOY
    SITE --> BROWSER["test:browser (light/dark desktop + mobile PNG diffs)"]
    PDFS --> PDFVIS["test:pdf (144 DPI Poppler pixel-exact PNG diffs + text snapshots)"]
    BROWSER --> CI["GitHub Actions (site-tests.yml on pinned macos-26)"]
    PDFVIS --> CI
```

## Orchestrator commands (`scripts/site.sh`)

| Command                                                                 | Purpose                                                                                                                                                  |
| :---------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bash scripts/setup.sh`                                                 | Installs Ruby and Node dependencies, installs project-local Chrome for Puppeteer, and launches Chrome once to verify it.                                 |
| `bash scripts/site.sh serve`                                            | Builds the development site, generates both CV PDFs, verifies non-empty PDF output, and serves `_site` on `http://localhost:4000`.                       |
| `bash scripts/site.sh build development`                                | Runs a clean Jekyll development build without generating PDFs.                                                                                           |
| `bash scripts/site.sh netlify`                                          | Runs the exact production Netlify build: content checks, dated CV PDF generation, and `pdfjs-dist` structural validation.                                |
| `bash scripts/site.sh test`                                             | Runs the full local regression suite: production build, `test:content`, `test:browser`, fixed-date PDF generation, `test:pdf:structure`, and `test:pdf`. |
| `bash scripts/site.sh visual`                                           | Runs both visual suites (`test:browser` and `test:pdf`) after a single production build.                                                                 |
| `bash scripts/site.sh visual:prepare` / `visual:browser` / `visual:pdf` | Split CI entry points used by [`.github/workflows/site-tests.yml`](.github/workflows/site-tests.yml) so browser and PDF failures report independently.   |

## Regression testing and baselines

The full suite verifies routes, CV web/print parity, `_bibliography/papers.bib` ordering, light/dark browser screenshots at desktop (`1440x1000`) and mobile (`390x844`) viewports, PDF structure, text snapshots, and 144 DPI page images for both CV editions. Visual failures write comparison PNGs (expected, actual, plus diff) under `tmp/browser/visual-diffs` or `tmp/pdfs/visual-diffs`.

PDF regression tests pass `--prepared-date 2026-07-29` so page baselines stay deterministic and must match reviewed PNGs pixel-for-pixel with zero differences. Production Netlify builds continue to stamp the actual deploy date. Full tolerances and snapshot formats are documented in [`scripts/tests/README.md`](scripts/tests/README.md).

<details>
<summary><strong>Updating browser baselines, PDF baselines, and content snapshots</strong></summary>

Review every changed baseline image or text snapshot before committing it.

After an intentional website styling change:

```sh
bash scripts/site.sh build production
npm --prefix scripts run test:update-browser-baselines
npm --prefix scripts run test:browser
```

After an intentional PDF layout change:

```sh
node scripts/generate-cv-pdf.js --prepared-date 2026-07-29
npm --prefix scripts run test:update-pdf-baselines
npm --prefix scripts run test:pdf
```

After an intentional content or bibliography change (updates `scripts/tests/fixtures/content`):

```sh
bash scripts/site.sh build production
node scripts/generate-cv-pdf.js --prepared-date 2026-07-29
npm --prefix scripts run test:update-content-snapshots
npm --prefix scripts run test:content
npm --prefix scripts run test:pdf
```

</details>

## Puppeteer browser maintenance

Puppeteer stores Chrome inside `.cache/puppeteer` (configured in [`.puppeteerrc.cjs`](.puppeteerrc.cjs) and git-ignored), isolating repairs from browser caches used by other projects. Setup, test, local-server, plus Netlify scripts verify Chrome automatically.

```sh
npm --prefix scripts run browser:verify   # Confirm Chrome exists and launches
npm --prefix scripts run browser:clean    # Remove only this repository's Puppeteer cache
npm --prefix scripts run browser:setup    # Verify Chrome, reinstalling if missing or incomplete
```

## Deployment and CI

Netlify deploys `master` using [`netlify.toml`](netlify.toml) (`bash scripts/site.sh netlify`), generating and structurally verifying both CV PDFs before publishing `_site`. A local Netlify build plugin ([`netlify/plugins/build-cache`](netlify/plugins/build-cache/index.js)) persists `.cache/puppeteer` and `scripts/node_modules` across builds, [`scripts/netlify-ignore.sh`](scripts/netlify-ignore.sh) skips deploys on docs/CI/baseline-only commits, and `netlify.toml` sets security and `Cache-Control` headers (keeping both generated CV PDFs set to `must-revalidate`).

GitHub Actions runs [`.github/workflows/site-tests.yml`](.github/workflows/site-tests.yml) (content checks plus visual browser and PDF regression suites on pinned `macos-26` with cached `.cache/puppeteer` and launch verification) alongside [`.github/workflows/prettier.yml`](.github/workflows/prettier.yml) (formatting checks across `README.md`, `TODO.md`, scripts, Netlify build plugin, plus workflows) on pushes and pull requests.

## License and attribution

Based on the [al-folio](https://github.com/alshedivat/al-folio) Jekyll theme under the [MIT License](./LICENSE).
