#!/usr/bin/env bash
set -euo pipefail

export CV_PDF_EXPECTED_DATE=2026-07-29
generate() {
  node scripts/generate-cv-pdf.js --prepared-date "$CV_PDF_EXPECTED_DATE"
}

case "$1" in
  visual:update-baselines)
    # Stage inside the container. A failed capture must leave existing fixtures intact.
    cp -R /source/* scripts/tests/
    generate
    npm --prefix scripts run test:pdf:structure
    npm --prefix scripts run test:update-browser-baselines
    npm --prefix scripts run test:update-pdf-baselines
    npm --prefix scripts run test:update-content-snapshots
    npm --prefix scripts run test:content
    cp -R scripts/tests/fixtures/{browser,pdf,content} /output/
    # A shorter CV must not keep pages from the previous baseline.
    for page in /output/pdf/*/page-*.png; do
      if [[ ! -f "scripts/tests/fixtures/${page#/output/}" ]]; then
        rm -f "$page"
      fi
    done
    ;;
  visual:browser)
    npm --prefix scripts run test:browser
    ;;
  visual:pdf)
    generate
    npm --prefix scripts run test:pdf:structure
    npm --prefix scripts run test:pdf
    ;;
  test|visual|visual:docker)
    # Collect both sets of differences even if another check failed.
    failed=0
    npm --prefix scripts run test:content || failed=1
    npm --prefix scripts run test:browser || failed=1
    if generate; then
      npm --prefix scripts run test:pdf:structure || failed=1
      npm --prefix scripts run test:pdf || failed=1
    else
      failed=1
    fi
    exit "$failed"
    ;;
  *) exit 2 ;;
esac
