# 快速开始

从零到「Agent 帮你填完一张真实网申表单」，大约 15 分钟。

## 0. 前置检查

```bash
node -v          # 需要 ≥ 18（用了全局 WebSocket / fetch），建议 22+
python -V        # ≥ 3.9，仅验证码图像处理需要
pip install Pillow
```

## 1. 启动带调试端口的浏览器

**必须带 `--remote-allow-origins=*`**，否则 Chrome 111+ 的 WebSocket 握手返回 403（表现为「连接超时」，但 `/json` 端点又正常，极具迷惑性）。

**必须用独立的 `--user-data-dir`**，避免污染日常浏览器，同时登录态才能持久化。

```bash
# Windows
chrome.exe --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="C:/chrome-debug" --start-maximized

# macOS
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="$HOME/.chrome-debug" --start-maximized
```

验证：

```bash
curl http://127.0.0.1:9222/json/version
# 返回 JSON 且 webSocketDebuggerUrl 存在 = OK
```

> 在**这个窗口**里手动登录目标招聘网站，登录态会保存在 `user-data-dir` 里。**不要**用日常浏览器的 Profile。

## 2. 安装 Skill

```bash
mkdir -p ~/.workbuddy/skills
cp -r skills/* ~/.workbuddy/skills/
```

装完后，你的 Agent 就能识别 `beisen-apply` / `moka-apply` / `hotjob-apply` 等技能。

## 3. 建立候选人档案

```bash
cp templates/profile.example.yaml profile.yaml
```

编辑 `profile.yaml`，**把每条值的可信度标对**：

| 标记 | 含义 | 能不能直接用 |
|---|---|---|
| `verified` | 有据可查（证件 / 成绩单 / 官方文件） | ✅ |
| `stated` | 本人口述，暂无留痕 | ⚠️ 可用，重要字段建议补证 |
| `unknown` | 未知 | ❌ 必须先问，禁止臆测 |

> ⚠️ **`profile.yaml` 必须放在 git 之外**。`.gitignore` 已默认忽略它。

## 4. 第一次运行：只审计，不填表

```bash
cd examples
node audit-first.js "zhiye.com/form"    # 只读：列出字段数、必填缺口、全表结构
node fill-one-field.js "zhiye.com/form" 实习时间 三个月内   # 单字段试填，验证链路
```

**「必须回读校验」是这套引擎的核心习惯** —— 选错相邻选项、输入被追加、面板串位，都只有回读才能发现。

## 5. 交给 Agent

环境通了之后，直接对 Agent 说：

> 帮我投递 XX 公司的量化研究实习岗（链接：…），
> 用 `beisen-apply` 技能，候选人信息读 `profile.yaml`。

Agent 会按 skill 里的五分钟流程走：`open → audit → 查模板清单 → 填充 → audit(0 缺口) → preview → captcha → solve → verify`。

## 常见问题

**Q: 连接超时，但 `curl /json/version` 正常？**
A: 缺 `--remote-allow-origins=*`。

**Q: 提交按钮点了没反应？**
A: 先查 ① 页面是否激活态（后台标签会让风控 SDK 不加载）② 是否有遮罩拦截鼠标事件；确认后才怀疑验证码。

**Q: 填进去的值变成旧值 + 新值拼接？**
A: 受控输入框直接设值会**追加**，要先 native setter 清空 + 派发 `input`，再键入。

**Q: 能不能帮我做在线测评？**
A: 不能。见 [安全与伦理边界](safety-and-ethics.md)。

---

> 更完整的分步教程（含各平台命令与截图要点）见仓库内 `examples/quickstart.md`。
