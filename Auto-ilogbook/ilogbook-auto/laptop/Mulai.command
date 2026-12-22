#!/bin/sh
cd "$(dirname "$0")" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v node >/dev/null; then
  echo 'Pasang Node.js LTS dari https://nodejs.org/ lalu jalankan lagi.'
  exit 1
fi
exec node start.cjs
