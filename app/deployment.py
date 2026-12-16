"""A linked checkout cannot accidentally open the live couple's database."""
import json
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
# A JSON array wrapped in one assignment also works when index.html is opened
# directly (file:// cannot fetch a separate JSON resource).
_notes = (ROOT/'app/releases.js').read_text(encoding='utf-8').strip()
RELEASES = json.loads(_notes.removeprefix('const releaseNotes = ').removesuffix(';'))
VERSIONS = tuple(entry['version'] for entry in RELEASES)
VERSION = VERSIONS[0]
