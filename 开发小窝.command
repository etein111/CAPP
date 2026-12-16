#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -x .venv/bin/python3.11 ]]; then
  python3.11 -m venv .venv || exit 1
fi
if ! .venv/bin/python3.11 -B -c 'import quickjs, segno, pywebpush, PIL.Image' 2>/dev/null; then
  .venv/bin/python3.11 -m pip install -r requirements.txt || exit 1
fi
exec .venv/bin/python3.11 -B app/dev.py --open
