"""Snapshot the whole couple's SQLite store, including attachments, before upgrades."""
from contextlib import closing
from datetime import date
import argparse
import os
from pathlib import Path
import sqlite3
import tempfile
import threading
import time

import deployment


def copy_checked(source, destination):
    folder = destination.parent
    folder.mkdir(exist_ok=True, mode=0o700)
    fd, name = tempfile.mkstemp(dir=folder, prefix='.checking-')
    os.close(fd)
    try:
        with closing(sqlite3.connect(source.resolve().as_uri()+'?mode=ro',uri=True)) as db, \
                closing(sqlite3.connect(name)) as target:
            db.backup(target,pages=128)
            if target.execute('PRAGMA quick_check').fetchall()!=[('ok',)]:
                raise sqlite3.DatabaseError('快照未通过检查')
            target.execute('SELECT count(*) FROM pets')
        # Publish only a complete copy; never overwrite a running database.
        os.link(name,destination)
    finally:
        Path(name).unlink(missing_ok=True)


def snapshot(dbfile, upgrade=False, day=None):
    source = Path(dbfile)
    if not source.exists() or not source.stat().st_size:
        return
    folder = source.parent/'backups'
    prefix = 'before-' if upgrade else 'daily-'
    label = deployment.VERSION if upgrade else (day or date.today()).isoformat()
    dest = folder/f'{prefix}{label}.sqlite3'
    if not dest.exists():
        copy_checked(source,dest)
        ordered = sorted(folder.glob(prefix+'*.sqlite3'), key=lambda p:p.stat().st_mtime_ns, reverse=True)
        for old in ordered[3 if upgrade else 14:]:
            old.unlink()
    return dest


def start(server, hourly, morning=None):
    stop = threading.Event()

    def work():
        while not stop.is_set():
            try:
                snapshot(server.db)
            except (sqlite3.Error,OSError):
                print('小窝自动备份失败，请检查空间和目录权限。',flush=True)
            hourly(server)
            stop.wait(3600)

    def delivery():
        while not stop.is_set():
            try:
                morning(server.db)
            except Exception:
                # A network/crypto error must not permanently stop the scheduler.
                print('晨报投递暂未完成，稍后再检查。',flush=True)
            stop.wait(60-time.time()%60)

    if morning:
        threading.Thread(target=delivery,daemon=True).start()
    threading.Thread(target=work,daemon=True).start()
    return stop


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--restore-copy',type=Path)
    parser.add_argument('--to',type=Path)
    args=parser.parse_args()
    if args.restore_copy and args.to:
        copy_checked(args.restore_copy,args.to)
        print('已校验并恢复到',args.to)
    elif not args.restore_copy and not args.to:
        print(snapshot(deployment.DATA/'presence.sqlite3') or '尚未创建小窝。')
    else:
        parser.error('请同时指定 --restore-copy 和 --to')
