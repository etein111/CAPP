"""A linked checkout cannot accidentally open the live couple's database."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def development():
    if (ROOT/'.git').is_file() or os.getenv('CAPP_ENV')=='development':
        return True
    try:
        return (ROOT/'.git/HEAD').read_text().startswith('ref: refs/heads/codex/development-')
    except (OSError,UnicodeError):
        return False


DEV = development()
DATA = ROOT / '.dev-data' if DEV else Path.home()/'.capp'
PORT = 8797 if DEV else 8787
VERSION = '1.7.6'
