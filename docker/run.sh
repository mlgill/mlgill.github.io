#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [[ ! -f _site/index.html || ! -d _site/assets/pdf ]]; then
  echo "Build the production site first with bash scripts/site.sh build production." >&2
  exit 1
fi

case "$(docker info --format '{{.OSType}}/{{.Architecture}}')" in
  linux/aarch64|linux/arm64) ;;
  *) echo "Start a native ARM64 Linux Docker engine for visual checks." >&2; exit 1 ;;
esac

# CI supplies its cached build by tag. Locally reuse Docker's layer cache.
if [[ $# == 2 ]]; then
  image="$2"
else
  if docker buildx version >/dev/null 2>&1; then
    builder=(docker buildx)
  elif command -v docker-buildx >/dev/null; then
    builder=(docker-buildx)
  else
    echo "Install Docker Buildx to build the ARM64 renderer." >&2
    exit 1
  fi
  image="$("${builder[@]}" build --load --platform linux/arm64 -q -f docker/visual.Dockerfile .)"
fi

mkdir -p tmp/browser tmp/pdfs
mounts=()
for path in _data _bibliography assets _config.yml scripts/generate-cv-pdf.js _site; do
  mounts+=(-v "$PWD/$path:/work/$path:ro")
done
for path in tmp/browser tmp/pdfs _site/assets/pdf; do
  mounts+=(-v "$PWD/$path:/work/$path")
done
if [[ "$1" == visual:update-baselines ]]; then
  mounts+=(-v "$PWD/scripts/tests:/source:ro" -v "$PWD/scripts/tests/fixtures:/output")
else
  mounts+=(-v "$PWD/scripts/tests:/work/scripts/tests:ro")
fi

exec docker run --rm --init --network none --platform linux/arm64 --shm-size=1g \
  --user "$(id -u):$(id -g)" -e HOME=/tmp "${mounts[@]}" "$image" "$1"
