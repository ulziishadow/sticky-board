#!/usr/bin/env bash
# Хөтөч дээрх тестүүдийг ажиллуулна. Анх удаа Python орчин (tests/.venv), Playwright, хөтчийг өөрөө суулгана.
#   npm run test:browser            — бүх тест
#   npm run test:browser -- folder  — зөвхөн заасан тест
#   npm run test:perf               — том board, хурдны хэмжилт
set -euo pipefail
cd "$(dirname "$0")/.."

VENV="tests/.venv"
PW_VERSION="1.63.0"
BROWSER="${STICKY_BROWSER:-chromium}"

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 олдсонгүй. Terminal-д: xcode-select --install" >&2
  exit 1
fi

if [ ! -x "$VENV/bin/python" ]; then
  echo "› Анхны тохиргоо: Python орчин үүсгэж байна (tests/.venv)…"
  python3 -m venv "$VENV"
fi
if ! "$VENV/bin/python" -c "import playwright" >/dev/null 2>&1; then
  echo "› Playwright суулгаж байна…"
  "$VENV/bin/python" -m pip install --quiet --upgrade pip
  "$VENV/bin/python" -m pip install --quiet "playwright==$PW_VERSION"
fi
# Хөтөч (нэг удаа татна, ~150 MB). Өөрийн Chrome ашиглах бол STICKY_CHROME=/зам
if [ -z "${STICKY_CHROME:-}" ] && [ -z "${SKIP_BROWSER_INSTALL:-}" ]; then
  "$VENV/bin/python" -m playwright install "$BROWSER" >/dev/null
fi

exec "$VENV/bin/python" tests/browser/run.py "$@"
