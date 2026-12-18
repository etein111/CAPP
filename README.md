# CAPP · 我们的小窝

<img align="right" src="app/motion/tusong-idle.webp" width="88" alt="土松"><img align="right" src="app/motion/pig-idle.webp" width="88" alt="猪猪">

给异地两个人的共享小家。土松在电脑前工作，猪猪在书桌前练字；忙完了，可以在同一个房间碰头，聊聊天，或者一起下矿寻宝。

小窝是一个可以添加到 iPhone 主屏幕的 Web App。两个人各有自己的身份，共享聊天、房间和游戏进度。

## 快速开始

| 我想做什么 | 怎么打开 |
| --- | --- |
| 在 iPhone 上回家 | 连接 **Tailscale**，点主屏幕的 **我们的小窝**。正式版在云端运行，Mac 可以关机。 |
| 在 Mac 上看效果 | 安装 Python 3.11，双击根目录的 **[开发小窝.command](开发小窝.command)**。 |
| 一个人测试双人同步 | 启动开发版后，把终端里的 **土松测试标签页** 和 **猪猪测试标签页** 链接分别打开。 |

### 第一次在 Mac 上启动

已有项目就进入 `CAPP` 文件夹。第一次下载，先运行：

```sh
git clone https://github.com/etein111/CAPP.git
cd CAPP
```

如果还没有 Python 3.11，可用 Homebrew 安装：`brew install python@3.11`。然后在项目根目录执行：

```sh
./开发小窝.command
```

脚本会准备 `.venv`、安装缺少的依赖，自动打开 [本机体验](http://127.0.0.1:8797/?preview=1)。第一次安装需要联网。保留终端窗口，结束时按 `Ctrl+C`。**本地启动无需 Tailscale、Node.js 或 AI 密钥。**

如果使用 Linux，或希望手动启动，在项目根目录运行：

```sh
python3.11 -m venv .venv
.venv/bin/python3.11 -m pip install -r requirements.txt
.venv/bin/python3.11 -B app/dev.py --open
```

### 试一次双人互动

1. 自动打开的是「本机体验」，可以用「切换视角」扮演另一方。这里的记录保存在浏览器里。
2. 要测试同步，分别打开终端打印的两条身份链接。检查两个页面的「我」是否对应不同角色，页脚应显示「双人小窝 · 开发版」。
3. 在土松页发一条消息，切到猪猪页回复。再进入「双人游乐场 → 爪爪淘金队」，邀请对方合作闯关。

双人开发数据保存在 `.dev-data/presence.sqlite3`，与云端正式库分开。身份链接可以直接登录对应角色，请勿提交到仓库或发到公开群聊。

### 第一次在 iPhone 上使用

1. 两台手机分别安装 [Tailscale](https://apps.apple.com/app/id1470499037)，确认有权访问云端小窝并已连接。
2. 用 Safari 打开各自的**云端专属配对链接**，选择「分享 → 添加到主屏幕」。从图标打开后如需配对，输入自己那组有效的 12 位配对码。
3. 看到角色旁的「我」和「已同步」就可以使用了。以后直接点图标；出现「小窝有新版本」时，保存手头内容后点提示更新。

**`手机测试.command` 用于让手机访问 Mac 上的测试服务。** 日常使用云端版无需运行它。要在手机上预览本地改动，见 [开发环境与手机联调](app/DEVELOPMENT.md)。

## 小窝里有什么

- **一起生活**：在 2.5D 房间里移动、换装、布置家具，让工作、上学、做饭和睡觉变成对方能看到的日常。
- **[双人互动图鉴](design/home-duets.png)**：走到对方身边、点对方的形象或选「去找对方」。靠近会自动触发一个动作，留在身边时还能点选另外两个。五个房间共 15 段，支持各自的套装和混搭。
- **聊天与记忆**：发文字、照片和表情，从词云或记忆图谱找到当时的原话。可选接入 DeepSeek Flash 整理日记。
- **双人游乐场**：16 款游戏，包括真心话、爪印商街、爪爪淘金队、五子棋和你画我猜。可以合作闯关，也可以赛前约好输赢奖励。
- **惊喜站**：聊天、玩游戏赚惊喜币，开[双人套装盲盒](design/station-suits.png)和[气泡盲盒](design/station-bubbles.png)，或者把悄悄话藏进一颗扭蛋寄给对方。在「聊天 → 气泡」换上[各自的气泡](design/chat-bubbles.png)。
- **共同计划**：把心愿约成日程，倒数下次见面；用 iPhone 桌面组件查看对方的状态和穿搭。

## 开发速查

前端使用原生 HTML、CSS 和 JavaScript，无需打包。Python 3.11 服务用 SQLite 保存双人数据，通过 QuickJS 运行与浏览器共用的游戏规则。

| 需要了解 | 入口 |
| --- | --- |
| 功能操作、消息提醒、桌面组件 | [使用说明](app/README.md) |
| 游戏规则、道具和奖励 | [双人游乐场](app/GAMES.md) |
| 角色动作、换装和美术素材 | [衣柜](app/衣柜.md) · [角色设计](design/pet-states-v1/README.md) |
| 测试、发布、备份和恢复 | [开发指南](app/DEVELOPMENT.md) · [版本记录](app/releases.js) |

**可选：开发版 AI 记忆。** 在项目根目录执行以下命令，按提示输入密钥，再从双人测试页进入「聊天 → 记忆 → 整理」。[查看发送给模型的内容](app/README.md#聊天记忆)。

```sh
CAPP_ENV=development .venv/bin/python3.11 -B app/tools/configure_deepseek.py
```

**运行检查。** 第二条需要 Node.js。测试使用临时数据，无需正式账号。

```sh
.venv/bin/python3.11 -B -m unittest discover -s app
node --test app/test_*.mjs
```
