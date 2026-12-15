"""Store the DeepSeek key outside the checkout without echoing it to the terminal."""
from getpass import getpass
import os
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import deployment


def main():
    if not sys.stdin.isatty():
        raise SystemExit('请在本机终端交互式运行。')
    key = getpass('DeepSeek API Key（输入不显示，回车保存）：').strip()
    if not key or not key.isascii() or not key.isprintable() or ' ' in key:
        raise SystemExit('密钥为空或格式不正确，没有修改配置。')
    folder = deployment.DATA
    folder.mkdir(mode=0o700, exist_ok=True)
    with NamedTemporaryFile(mode='w', dir=folder, delete=False) as tmp:
        tmp.write(key+'\n')
    os.replace(tmp.name, folder/'deepseek.key')
    print('已保存到本机。重新打开「记忆 → 整理」即可查看连接配置。')


if __name__=='__main__':
    main()
