#!/usr/bin/env bash
set -euo pipefail

repository_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repository_root"

if node scripts/verify-puppeteer.js; then
  exit 0
fi

echo "Chrome is missing or incomplete; reinstalling the project-local browser."
npm --prefix scripts run browser:clean
npm --prefix scripts run browser:install
node scripts/verify-puppeteer.js
