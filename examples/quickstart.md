# 快速上手

从零到「Agent 帮你填完一张真实网申表单」，大约 15 分钟。

---

## 0. 前置检查

```bash
node -v          # 需要 ≥ 18（用了全局 WebSocket / fetch），建议 22+
python -V        # ≥ 3.9，仅验证码图像处理需要
pip install Pillow
```

---

## 1. 启动带调试端口的浏览器

**必须带 `--remote-allow-origins=*`**，否则 Chrome 111+ 的 WebSocket 握手返回 403，
表现为「连接超时」但 `/json` 端点又正常 —— 极具迷惑性。

**必须用独立的 `--user-data-dir`**，避免污染日常浏览器；同时登录态才能持久化。

```bash
# Windows（Git Bash）
"/c/Program Files/Google/Chrome/Application/chrome.exe" \
  --remote-debugging-port=9222 \
  --remote-allow-origins=* \
  --user-data-dir="C:/chrome-debug" \
  --start-maximized

# macOS
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --remote-debugging-port=9222 \
  --remote-allow-origins=* \
  --user-data-dir="$HOME/.chrome-debug" \
  --start-maximized

# Linux
google-chrome \
  --remote-debugging-port=9222 \
  --remote-allow-origins=* \
  --user-data-dir="$HOME/.chrome-debug" \
  --start-maximized
```

验证：

```bash
curl http://127.0.0.1:9222/json/version
# 返回 JSON 且 webSocketDebuggerUrl 存在 = OK
```

> 在**这个窗口**里手动登录目标招聘网站。登录态会保存在 `user-data-dir` 里，
> 之后每次重启都在。**不要**用日常浏览器的 Profile。

---

## 2. 安装 Skill

把 `skills/<name>/` 整个目录复制到宿主 Agent 的 skills 目录：

```bash
# 以 ~/.workbuddy/skills 为例，其他宿主换成对应目录
mkdir -p ~/.workbuddy/skills
cp -r skills/* ~/.workbuddy/skills/
```

装完后，你的 Agent 就能识别 `beisen-apply` / `moka-apply` / `hotjob-apply` 等技能。

---

## 3. 建立你的候选人档案

```bash
cp templates/profile.example.yaml profile.yaml
```

编辑 `profile.yaml`，**把每条值的可信度标对**：

- `verified` —— 有据可查（证件 / 成绩单 / 官方文件）
- `stated` —— 本人口述，暂无留痕
- `unknown` —— 不知道 → **遇到必填字段时必须先问，不许臆测**

> ⚠️ **`profile.yaml` 必须放在 git 之外**。`.gitignore` 已默认忽略它。

`profile.yaml` 的三个核心区块：

| 区块 | 作用 |
|---|---|
| `basic` / `education` / `internships` / `projects` … | 所有「值」 |
| `writing_rules` | 措辞禁忌（如公司名必须写哪个版本、禁止哪些标点） |
| `tailored_narrative` | 岗位化文本：事实片段 + 各岗位方向的顺序与收获句 |

---

## 4. 第一次运行：只审计，不填表

先跑一个**只读**的检查，确认环境通了。

`examples/audit-first.js`：

```js
const { CDP } = require('../engine/cdp.js');
const R = require('../engine/label-resolver.js');

const log = (m) => console.log(m);

(async () => {
  // 按 URL 子串挂到你已经手动打开的申请表单页
  const c = await CDP.attach(process.argv[2] || 'zhiye.com/form');

  await c.activate();                       // 页面必须激活，否则风控 SDK 不加载
  await c.setViewport(1500, 5200);          // 高度要大于表单总高

  const { items, gaps } = await R.audit(c, log);
  console.log(`\n表单字段数 items=${items}，必填缺口=${gaps.length}`);

  console.log('\n--- 全表结构 ---');
  const all = await R.scan(c);
  all.forEach(x => {
    console.log(
      `[${String(x.i).padStart(2)}] ${x.key.padEnd(16)} ` +
      `${x.kind.padEnd(6)} ${x.req ? '必填' : '  '} ${x.v || '(空)'}`
    );
  });

  c.disconnect();                            // ⚠️ 绝不调 browser.close()
  process.exit(0);
})();
```

```bash
cd examples
node audit-first.js "zhiye.com/form"
```

预期输出：字段总数 + 必填缺口清单 + 每个字段的规范键、控件类型、当前值。

**这一步不需要写任何填充逻辑** ——
先看清楚「这个模板有多少字段、哪些必填、分别是什么控件」，
再去查 `skills/beisen-apply/references/01-templates.md` 里对应的模板清单。

---

## 5. 单个字段试填

挑一个没有副作用的字段（如「到岗时间」下拉），验证操作链路：

```js
const { CDP } = require('../engine/cdp.js');
const P = require('../engine/primitives.js');
const R = require('../engine/label-resolver.js');
const log = (m) => console.log(m);

(async () => {
  const c = await CDP.attach('zhiye.com/form');
  await c.activate();
  await c.setViewport(1500, 5200);

  const t = await R.resolve(c, '实习时间', 0, log);   // 规范键，不是原始 label
  if (!t) { console.log('没找到字段'); process.exit(1); }

  console.log('填前:', await P.valOf(c, t.i));
  await P.pickSelect(c, t.i, '三个月内', log);
  console.log('填后:', await P.valOf(c, t.i));         // ★ 必须回读校验

  c.disconnect();
  process.exit(0);
})();
```

**「必须回读校验」是这套引擎的核心习惯** ——
选错相邻选项、输入被追加、面板串位，都只有回读才能发现。

---

## 6. 交给 Agent

环境通了之后，直接对 Agent 说：

> 帮我投递 XX 公司的量化研究实习岗（链接：…），
> 用 `beisen-apply` 技能，候选人信息读 `profile.yaml`。

Agent 会按 skill 里的五分钟流程走：
`open → audit → 按模板查清单 → 填充 → audit(0 缺口) → preview → captcha → solve → verify`。

**关键节点它会需要你确认**：

| 节点 | 为什么要你确认 |
|---|---|
| 勾选隐私协议 | 这是你本人的授权声明 |
| 最终「确认投递」 | **预览页不等于同意** |
| 验证码读图 | 九宫格题目是图片，需要多模态判断 |
| 撤销投递 | 会作废该岗位，含进行中的面试流程 |

---

## 7. 收尾：把经验留下来

跑完一批后，让 Agent 做三件事（见 `skills/skill-distillation/`）：

1. **事实源同步**：新确认 / 修正的事实 → 写回 `profile.yaml`，
   并**同步改掉各 skill 里的副本**
2. **技能沉淀**：新模板 / 新控件用法 / 新踩坑 → 对应 skill 的
   `references/`（判断是进 SKILL.md 还是 references）
3. **进度归档**：投了哪些岗位、结果如何 → **私有进度文件**
   （不进 skill，也不进仓库 —— 那是流水不是规则）

---

## 常见问题

**Q: 连接超时，但 `curl /json/version` 正常？**
A: 缺 `--remote-allow-origins=*`。Chrome 111+ 无此参数时 WebSocket 握手 403。

**Q: 提交按钮点了没反应？**
A: 先查两件事：① 页面是否在激活态（后台标签会让风控 SDK 不加载）；
② 是否有遮罩拦截鼠标事件。确认后才怀疑验证码。

**Q: 填进去的值变成旧值 + 新值拼接？**
A: 受控输入框直接设值会**追加**。要先 native setter 清空 + 派发 `input`，再键入。

**Q: 明明填完了，`audit` 还是有缺口？**
A: ① 表单偶发重渲染导致回退 → 重跑一次 audit；
② GPA 之类的 label 有全/半角两种写法 → 检查 `label-resolver.js` 的正则。

**Q: 浏览器总是崩 / 被关掉？**
A: 脚本里调了 `browser.close()`。这是接管**用户真实浏览器**的连接，
close 会关掉整个浏览器。改成 `c.disconnect(); process.exit(0)`。

**Q: 能不能帮我做在线测评？**
A: 不能。见 [`docs/safety-and-ethics.md`](../docs/safety-and-ethics.md)。
