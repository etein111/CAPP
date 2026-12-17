# 小窝 · 开发、验证与恢复

在项目根目录双击 `开发小窝.command`（需要 Python 3.11）。它会准备独立虚拟环境并打开 <http://127.0.0.1:8797/?preview=1>。本机体验的数据在浏览器；用「切换视角」扮演另一只。要验证网络同步，在两个标签页分别打开终端里的**土松测试链接**和**猪猪测试链接**，页面底部应显示「双人小窝 · 开发版」。链接含身份凭据，请不要贴进截图或提交。

| 项目 | 开发 | 正式服务 |
| --- | --- | --- |
| 本机端口 | 8797 | 8787 |
| 数据目录 | 当前代码根目录 `.dev-data` | `~/.capp` |
| Tailscale 节点名 | `capp-preview` | 云端 `capp-cloud`（Mac 自托管为 `capp-home`） |
| 可选环境变量 | `CAPP_DEV_DEEPSEEK_KEY` | `DEEPSEEK_API_KEY` |

链接工作树、`codex/development-*` 分支或 `CAPP_ENV=development` 使用开发环境。`app/dev.py` 始终强制开发模式。只需本机时无需 Tailscale。

## 在 iPhone 上预览本地改动

先用 `开发小窝.command` 准备依赖，在 Mac 上安装命令行版 Tailscale（`brew install tailscale`）。在项目根目录的另一个终端运行：

```sh
CAPP_ENV=development ./手机测试.command
```

按 [iPhone 配对](README.md#iphone-异地测试tailscale-私网) 登录 `capp-preview`，用开发配对卡扫码。结束时在手机测试窗口按 `Ctrl+C`，或运行 `CAPP_ENV=development ./结束手机测试.command`。显式指定开发环境后，即使在 `main` 分支也会使用 `.dev-data`。开发配对码与云端配对码不互通。

## 五条验收路径

1. **手机和同步**：前台两端互传图片和文字；将一台切到后台再回来，确认能追上状态。iOS 16.4+ 的 HTTPS 主屏幕 App 在页脚点「开启消息提醒」，允许通知后由另一端发消息，锁屏查看并点开。Web Push 需要能访问系统推送服务，拒绝授权时仍可聊天。
2. **小窝**：天气按钮切换昼夜、雨雪；在「贴贴」附便签送咖啡，在另一端收下。每天首次互动、首次喂食分别计成长，两只都喂食后额外获得 3 星。
3. **记忆**：在「聊天 → 记忆 → 手记」按天翻原话、收藏喜好、提问找出处。手动 AI 或双方开启自动整理需要另配开发密钥，见 [记忆说明](README.md#聊天记忆)。
4. **游戏和养成**：先玩一局[进阶游戏](GAMES.md)，从「成长」看挑战记录。用「小铺」兑换家具并摆到房间，再从另一端收回。装扮只可由宠物本人穿戴。
5. **计划**：「心愿 → 约时间」预填日程；把日程类型设为见面，首页会显示下一次见面倒计时。选「我们做到了」，另一人确认后在聊天记忆的时光轴里看感想。日历和日记使用北京时间。

## 本地检查

```sh
python3.11 -m venv .venv
.venv/bin/python3.11 -m pip install -r requirements.txt
.venv/bin/python3.11 -B -m unittest discover -s app
node --test app/test_*.mjs
.venv/bin/python3.11 -B app/dev.py --temporary
```

最后一条启动随机端口，Ctrl+C 退出，服务器临时库随之清理；本机体验的浏览器存储仍由该测试来源管理。测试套件使用临时数据库、模拟 DeepSeek 响应和模拟推送网关，无需连接正式账号。

## 桌面组件和主屏幕

改动动作、衣柜或锚点后，在装有 Python Playwright、Chromium 和 Pillow 的开发环境运行 `python3.11 app/tools/widget_art.py`，提交 `app/widget-art/`。服务端按每个人的动作和三件穿搭合成 PNG；正式环境只需 Pillow。脚本有更新时，公告中提示用户在 Scriptable 原位替换一次。

用已配对的预览小窝从主屏幕打开，分别验证断网后恢复、重启服务和带过期配对码的旧入口。更新后应以原身份进入；只在没有有效身份时显示配对表单。再用小号和中号组件核对混搭、只换衣不换动作、离线画面与恢复。

## 发布与恢复

**默认先发云端测试版。** 本地验证后，将待测提交合入最新的 `codex/development-phone-preview`，保留测试版配对、独立 Cookie 和双视角切换，检查合并后的版本。云端只切换 `/opt/capp/preview/current`，保留指向 `/var/lib/capp-preview` 的 `.dev-data` 链接，仅重启 `capp-preview.service`。通过 Tailscale 在云端小窝域名的 `:8443/?app=1` 打开测试版，核验 `/api/version` 的版本与 `dev: true`、页面资源和改动效果，失败时切回上一个测试目录。提供测试链接与结果后，等待明确的正式发布指令。正式发布使用经过验证的主线代码，不能直接使用测试分支。

推送开发分支不会更新运行中的正式小窝。每次发布在 [releases.js](releases.js) 的数组开头添加一封公告。第一项的 `version` 同时用于服务器、升级前快照、页脚和更新提示。使用递增的三段版本号、实际发布日期、[keepsakes.svg](keepsakes.svg) 中的图标 ID，以及两个人看得懂的标题和更新要点。保留历史条目，勿复用旧版本号。文件保留 `const releaseNotes = ` 开头和最后的分号，中间使用严格 JSON，方便 Python 3.11 和本机体验共用。

运行上述测试，检查版本顺序、内容和身份隔离。双端分别打开「信箱 → 更新公告」，确认新版本未读；一端展开后刷新，另一人仍应未读。旧页面发现新版本时，页脚公告入口会改成更新提示，点按后才重载，避免中断对局。

服务启动时、每小时检查当日快照，数据库已有内容时先为当前版本创建升级前快照。`backups/` 里保留最近 14 份日备份和 3 份版本备份。它们包含设备身份、聊天图片及推送密钥，放在数据目录内，不放进仓库。单机浏览器存档不在服务器快照中。

以下以开发版为例，先校验并恢复到一个不存在的文件名：

```sh
CAPP_ENV=development .venv/bin/python3.11 -B app/maintenance.py
CAPP_ENV=development .venv/bin/python3.11 -B app/maintenance.py --restore-copy .dev-data/backups/before-1.5.0.sqlite3 --to .dev-data/checked.sqlite3
```

第一次运行没有旧库时，请换成已有的 `daily-日期.sqlite3`。命令使用 SQLite 在线备份和 `quick_check`，拒绝覆盖已有文件。正式恢复前先停对应服务，保留当前库及其日志副本，确认快照时间和代码版本后再将核验好的副本移到 `presence.sqlite3`。回滚代码时选择兼容的版本与快照，快照之后的新记录需另行保留。
