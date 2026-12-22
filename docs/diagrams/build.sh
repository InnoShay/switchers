#!/usr/bin/env bash
# One command: build, check, and test the Atlas in a real browser.
set -euo pipefail
cd "$(dirname "$0")"
python3 tools/atlas.py build
python3 tools/atlas.py check
python3 tools/atlas.py coverage
uv run --no-project tools/test.py
