# Site regression tests

## Run the suite

From the repository root, use the project's Ruby and Bundler setup and a running
native Linux ARM64 Docker engine. Docker needs the Buildx plugin for the BuildKit
features in [the renderer Dockerfile](../../docker/visual.Dockerfile). On Apple
Silicon, select an ARM64 VM without Rosetta. Check the plugin and engine, then run
the full suite.

```sh
docker buildx version || docker-buildx version
docker info --format '{{.OSType}}/{{.Architecture}}'  # linux/aarch64 or linux/arm64
bash scripts/site.sh test
```

Jekyll builds `_site` on the host. GitHub Actions uses `ubuntu-24.04-arm` and
caches Docker layers. Both environments run content, browser and PDF checks in
the same Linux ARM64 image. A content or browser failure still lets the other
checks run. The image supplies Node, Puppeteer Chrome, fonts and Poppler, leaving
native `scripts/node_modules` and `.cache/puppeteer` alone.

Building the image can download packages and Chrome. The validation container
runs offline with `--network none`, including during baseline updates. Browser tests
serve the site on loopback, block external requests and flag external stylesheets
and fonts. To reuse a production build, run `bash docker/run.sh test`. To rerun
just one suite, choose the corresponding command after preparation.

```sh
bash scripts/site.sh visual:prepare  # Skip if the production build is current
bash scripts/site.sh visual:browser
bash scripts/site.sh visual:pdf
```

## Production PDF checks

Netlify runs `bash scripts/site.sh netlify`. After the production build, it checks
site content and routes, generates the current CV PDFs, then validates their PDF
structure before publishing. The build supplies the same explicit date to PDF
generation and validation, including across midnight. The PDF structure check uses pinned `pdfjs-dist`
and needs no Poppler installation. It checks Letter page size, the shared role,
section headings, the actual prepared date on every page, and body text on
every page. It also rejects local file links, checks that site links lead to the public domain
and limits the concise CV to four pages. Run it against freshly generated PDFs with:

```sh
CV_PDF_EXPECTED_DATE=YYYY-MM-DD npm --prefix scripts run test:pdf:structure
```

## Visual comparisons

**Browser screenshots** cover the landing page, CV, publications, presentations
and patents in light and dark themes. Desktop (1440×1000) and mobile (390×844)
captures use a device scale factor of 2. Chrome waits for images and fonts and
disables animations. Screenshots must match the dimensions of the reviewed
images in `scripts/tests/fixtures/browser`. Pixelmatch ignores detected
antialiasing, uses a perceptual threshold of 0.1 and allows at most 0.07% of
pixels to differ.

**PDF pages** use the fixed prepared date `2026-07-29`. Poppler's `pdftoppm`
renders every page of both CVs at 144 DPI. Page counts and dimensions must
match `scripts/tests/fixtures/pdf`. Every decoded pixel must match exactly,
including antialiased edges. A single changed pixel fails the comparison.

For pixel mismatches, inspect the expected, actual and difference images in
`tmp/browser/visual-diffs` or `tmp/pdfs/visual-diffs`. GitHub uploads available
differences on failure and keeps the artifacts for seven days.

## Refresh visual baselines

Review the intended changes in the site and both PDFs before refreshing.
One command updates browser images, PDF pages and all content snapshots together.
Run the full suite afterward to verify the new fixtures.

```sh
bash scripts/site.sh visual:update-baselines
bash scripts/site.sh test
```

The updater builds the production site, generates fixed-date PDFs and checks
their structure. It stages the new fixtures inside the container, runs the
content checks against them and then copies the `browser/`, `pdf/` and `content/`
directories into `scripts/tests/fixtures/`. Review every changed screenshot, page
break, text snapshot and bibliography entry before committing.

## Publications

jekyll-scholar renders `/publications/`, the landing page's recent papers, and
both CV publication lists (through `_layouts/cv_bib.liquid`) from
`_bibliography/papers.bib`. `bibliography.test.mjs` reads entry keys and titles
from the rendered `/publications/` page and only the key, the `selected` and
`recent` flags, and the `pdf` file name from `papers.bib`. Because `scholar.sort_by` is unset, entries appear in
file order, so the test also requires `papers.bib` to list entries by year
descending, then key ascending.

## Content snapshots

Text-level snapshots in `scripts/tests/fixtures/content` make content changes
readable in diffs and let pipeline refactors be verified exactly. They are
checked by `content-snapshots.test.mjs` and `pdf-snapshots.test.mjs`:

- `cv-descriptive.txt`, `cv-concise.txt`: normalized text of `.cv-content` on `/cv/` and `/cv/concise/`, one line per block element (`h1, h2, h3, p, li`).
- `cv-bibliography-descriptive.html`, `cv-bibliography-concise.html`: inner HTML of
  `ol.bibliography` on the same routes, with whitespace runs collapsed to one
  space and spaces between tags removed, one `<li>` per line.
- `publications-keys.txt`: entry ids inside `.publications` on `/publications/`, one per line.
- `cv-pdf-descriptive.txt`, `cv-pdf-concise.txt`: per-page body text of the generated
  PDFs (footer excluded, as in `inspectPdf`), pages separated by `---- page N ----`.

The first three groups run in `test:content`. The PDF text group runs in
`test:pdf`, after the PDFs are generated with the fixed date `2026-07-29`.

Use the [baseline refresh](#refresh-visual-baselines) for intentional content or
bibliography changes. The container generates the PDFs before extracting their text.
