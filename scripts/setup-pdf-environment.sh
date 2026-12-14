#!/usr/bin/env bash
set -euo pipefail

repository_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repository_root"

hash_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}

lockfile_hash="$(hash_file scripts/package-lock.json)"
stamp_file="scripts/node_modules/.package-lock.sha256"

if [[ -d scripts/node_modules && -f "$stamp_file" && "$(cat "$stamp_file")" == "$lockfile_hash" ]]; then
  echo "Using cached scripts/node_modules (scripts/package-lock.json unchanged)."
else
  npm --prefix scripts ci --include=dev --prefer-offline
  printf '%s\n' "$lockfile_hash" > "$stamp_file"
fi

bash scripts/setup-puppeteer.sh
