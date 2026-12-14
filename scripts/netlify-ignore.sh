#!/usr/bin/env bash
set -euo pipefail

# Netlify [build].ignore contract:
#   exit 0 -> skip/cancel the build
#   exit 1 -> proceed with the build
if [[ -z "${CACHED_COMMIT_REF:-}" || -z "${COMMIT_REF:-}" ]]; then
  exit 1
fi

if ! git rev-parse --verify "${CACHED_COMMIT_REF}^{commit}" >/dev/null 2>&1; then
  exit 1
fi

if ! git rev-parse --verify "${COMMIT_REF}^{commit}" >/dev/null 2>&1; then
  exit 1
fi

# Proceed whenever any file outside documentation, CI workflows, editor/container
# configs, or visual-only test assets changed between deploys.
if git diff --quiet "$CACHED_COMMIT_REF" "$COMMIT_REF" -- \
  . \
  ':(exclude)README.md' \
  ':(exclude)PLAN_Linux_Visual_Baselines.md' \
  ':(exclude)TODO.md' \
  ':(exclude)CUSTOMIZE.md' \
  ':(exclude)FAQ.md' \
  ':(exclude)INSTALL.md' \
  ':(exclude)LICENSE' \
  ':(exclude).github' \
  ':(exclude).devcontainer' \
  ':(exclude).pre-commit-config.yaml' \
  ':(exclude).prettierrc' \
  ':(exclude).prettierignore' \
  ':(exclude).lycheeignore' \
  ':(exclude).git-blame-ignore-revs' \
  ':(exclude).dockerignore' \
  ':(exclude)Dockerfile' \
  ':(exclude)docker' \
  ':(exclude)docker-compose.yml' \
  ':(exclude)docker-compose-slim.yml' \
  ':(exclude)lighthouse_results' \
  ':(exclude)readme_preview' \
  ':(exclude)scripts/tests/README.md' \
  ':(exclude)scripts/tests/browser.test.mjs' \
  ':(exclude)scripts/tests/pdf.test.mjs' \
  ':(exclude)scripts/tests/pdf-snapshots.test.mjs' \
  ':(exclude)scripts/tests/update-browser-baselines.mjs' \
  ':(exclude)scripts/tests/update-content-snapshots.mjs' \
  ':(exclude)scripts/tests/update-pdf-baselines.mjs' \
  ':(exclude)scripts/tests/helpers/browser.mjs' \
  ':(exclude)scripts/tests/helpers/visual-comparison.mjs' \
  ':(exclude)scripts/tests/fixtures/content/cv-pdf-*.txt' \
  ':(exclude)scripts/tests/fixtures/browser' \
  ':(exclude)scripts/tests/fixtures/pdf'; then
  echo "No deploy-affecting files changed between $CACHED_COMMIT_REF and $COMMIT_REF; skipping Netlify build."
  exit 0
fi

exit 1
