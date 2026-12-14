#!/usr/bin/env bash
set -euo pipefail

repository_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repository_root"

usage() {
  echo "Usage: $0 build <development|production> | netlify | test | visual | visual:docker | visual:update-baselines | visual:prepare | visual:browser | visual:pdf | serve" >&2
}

require_no_arguments() {
  local command_name="$1"
  local argument_count="$2"

  if [[ "$argument_count" -ne 0 ]]; then
    echo "$command_name does not accept arguments." >&2
    usage
    exit 2
  fi
}

initialize_ruby() {
  if command -v rbenv >/dev/null 2>&1; then
    eval "$(rbenv init -)"
  fi
}

build_site() {
  local build_environment="$1"

  if [[ "$build_environment" != "development" && "$build_environment" != "production" ]]; then
    echo "Build environment must be development or production." >&2
    usage
    exit 2
  fi

  initialize_ruby
  JEKYLL_ENV="$build_environment" bundle exec jekyll clean
  JEKYLL_ENV="$build_environment" bundle exec jekyll build --trace
}

prepare_pdf_environment() {
  bash scripts/setup-pdf-environment.sh
}

generate_pdfs() {
  node scripts/generate-cv-pdf.js "$@"
}

verify_pdfs() {
  test -s _site/assets/pdf/GillMichelle_DescriptiveCV.pdf
  test -s _site/assets/pdf/GillMichelle_ConciseCV.pdf
}

if [[ "$#" -lt 1 ]]; then
  usage
  exit 2
fi

site_command="$1"
shift

case "$site_command" in
  build)
    if [[ "$#" -ne 1 ]]; then
      usage
      exit 2
    fi
    build_site "$1"
    ;;
  netlify)
    require_no_arguments "$site_command" "$#"
    prepare_pdf_environment
    build_site production
    npm --prefix scripts run test:content
    deploy_prepared_date="$(TZ=America/New_York date +%Y-%m-%d)"
    generate_pdfs --prepared-date "$deploy_prepared_date"
    verify_pdfs
    CV_PDF_EXPECTED_DATE="$deploy_prepared_date" npm --prefix scripts run test:pdf:structure
    ;;
  test|visual|visual:docker|visual:update-baselines)
    require_no_arguments "$site_command" "$#"
    build_site production
    exec bash docker/run.sh "$site_command"
    ;;
  visual:prepare)
    require_no_arguments "$site_command" "$#"
    build_site production
    ;;
  visual:browser|visual:pdf)
    require_no_arguments "$site_command" "$#"
    exec bash docker/run.sh "$site_command"
    ;;
  serve)
    require_no_arguments "$site_command" "$#"
    prepare_pdf_environment
    build_site development
    generate_pdfs
    verify_pdfs
    echo "Serving the built site at http://localhost:4000"
    echo "Press Ctrl+C to stop."
    cd _site
    exec python3 -m http.server 4000
    ;;
  *)
    echo "Unknown command: $site_command" >&2
    usage
    exit 2
    ;;
esac
