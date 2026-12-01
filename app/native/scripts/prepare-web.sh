#!/usr/bin/env bash
# Copies the built web app into the native project's www folder.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf www && mkdir -p www
cp -R ../app/public/. www/
rm -f www/sw.js            # the installed app carries its own files; no offline worker needed
echo "web assets: $(find www -type f | wc -l) files"
