# 三花与萨摩耶 · 十六个日常状态

![五种双人日常动作预览](daily-preview.webp)

每张 PNG 是一幅独立、未分层的透明静帧。保留原画大小，统一为 576 × 576 像素，原点在左上角，落地基准为 (288, 460)。切换时对齐画布即可，不要把每个非透明区域单独拉到满框。电脑、宣纸和砚台会伸到脚前，空闲的三花趴得更低。

| 状态 | 图片 | 动作 |
| --- | --- | --- |
| 三花 · 工作 | cat-work.png | 前爪交替按键、眼睛眨动 |
| 三花 · 玩游戏 | cat-game.png | 拇指按键，耳机跟着头轻晃 |
| 三花 · 空闲 | cat-idle.png | 胸口缓慢起伏、尾尖偶尔轻扫 |
| 萨摩耶 · 写字 | samoyed-calligraphy.png | 持笔爪带动笔尖，按纸爪保持不动 |
| 萨摩耶 · 上学 | samoyed-school.png | 前脚迈步、书包稍后回弹 |
| 萨摩耶 · 空闲 | samoyed-idle.png | 歪头、吐舌、轻摇卷尾 |
| 睡觉 | cat-sleep.png、samoyed-sleep.png | 闭眼呼吸，被角起伏，睡眠符号飘起 |
| 吃饭 | cat-eat.png、samoyed-eat.png | 举勺送饭、低头咀嚼 |
| 洗澡 | cat-bath.png、samoyed-bath.png | 泡泡漂浮，小黄鸭晃动 |
| 上厕所 | cat-toilet.png、samoyed-toilet.png | 低头读报，双爪轻抬报纸 |
| 做饭 | cat-cook.png、samoyed-cook.png | 锅铲搅拌，热气升起 |

`states.json` 包含共用的落地点和各图内容边界。`original-sheet.png`、`preview.jpg` 和原始压缩包保留最初六个形象。`home-meals.png`、`home-bath.png` 是新增动作的两张原画，均为上排三花、下排萨摩耶。透明循环动画在 `../../app/motion/`，与静帧同名，导出方法见 [应用说明](../../app/README.md#动画素材)。
