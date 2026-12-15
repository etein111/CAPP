#!/bin/zsh
cd -- "${0:A:h}" || exit 1
exec .venv/bin/python3.11 -B app/tools/phone_test.py --stop
