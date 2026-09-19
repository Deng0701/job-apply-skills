---
name: hotjob-apply
description: hotjob 平台（wecruit.hotjob.cn / cms.hotjob.cn，企业校招与实习常用）网申简历自动填写与投递。含环境启动顺序、简历编辑页模块定位、无「项目经历」模块时的落位方案、投递核验、导出简历验收、批量选岗打法。触发词：hotjob、wecruit、cms.hotjob、官网投递、简历完整度。
license: Apache-2.0
---

# hotjob 平台（wecruit.hotjob.cn）网申简历自动化

> **候选人固定值一律读 `profile.yaml`**（唯一权威源）。

## 1. 环境铁律（顺序不能错）

1. 浏览器必须从**后台任务**启动（前台启动会随会话被杀）：

```bash
"<浏览器可执行文件>" \
  --remote-debugging-port=9222 \
  --remote-allow-origins=* \
  --user-data-dir="<独立 Profile 目录>" \
  --no-sandbox --start-maximized "<URL>"
```

- **`--remote-allow-origins=*` 必须带**！Chrome 111+ 无此参数时 WebSocket 握手返回 **403**，
  Playwright 连接表现为 30s 超时（而 `/json` HTTP 端点仍正常，**极具迷惑性**）。
- 用独立的 `--user-data-dir` 持久化登录态，避免污染日常浏览器。
- 杀进程：`MSYS_NO_PATHCONV=1 taskkill /F /IM <进程名>`（Git Bash 必须加前缀）。

2. Node 驱动：**版本目录会变，用前先探测**；必须加
   `NO_PROXY=127.0.0.1,localhost`（系统代理会把 `127.0.0.1` 请求劫持成 502）。

3. 脚本结尾 `process.exit(0)`，**绝不调 `browser.close()`**。

4. **Bash 工具环境可能坏掉**（`ls: command not found`、`dirname: command not found`）。
   兜底：命令用绝对路径（`/usr/bin/tail`），或改用 PowerShell。

## 2. 页面结构（速览）

- 简历编辑：`pb/resumeOperation.html?resumeId=...&pid=<岗位id>&tid=...`
- 职位详情：`pb/posDetail.html?postId=<id>&postType=intern`
- 投递记录：`pb/account.html#/myDeliver`
- 简历完整度：`简历完整度 N%`；错误信息在 `[class*="error"]`

两个必须知道的前提（细节见 references）：

- **双视图陷阱**：保存后会切到只读摘要视图（`innerText` 有值但 input 数为 0）。
  校验数据一律用 **`input.value`**（配合 `getClientRects().length > 0` 判可见），**不要用 `innerText`**。
- **虚拟渲染**：只渲染可视区附近的经历块。
  操作前必须先滚动到目标块附近让它挂载；跨块批量操作每一步都要重新滚动 + 重查 DOM。

## 3. 表单交互铁律

- **React 受控输入**：只用真实键盘（click → Ctrl+A → Delete → 逐字 type）。
  原生 setter + `dispatchEvent` 不生效。
- **antd v3 下拉**：click select → 选项在 `.ant-select-dropdown:not(.ant-select-dropdown-hidden) li`
  → 对 li 依次 dispatch mousedown / mouseup + click。
- **antd v3 日期**：输入框 readonly，点击弹 `.ant-calendar` 面板，
  用 `.ant-calendar-next/prev-year-btn`、`next/prev-month-btn` 导航。
  **结束时间留空 = 显示「至今」**（如需「至今」不必填结束）。
- **索引漂移大坑**：每次输入 / 重渲染后全局 input 索引全部失效。
  解决：操作前给目标元素打标记（`setAttribute('data-xf', '标记')`），
  再用选择器**实时重查询**，不要复用旧索引。
- **省市级联**：同一 form-item 内两个 `.ant-select`（nth=0 省、nth=1 市），
  **选完省后市的选项才渲染**。

## 4. 投递流程（posDetail 页）

1. `立即投递` → 弹投递须知模态框 → 点 `继续投递`。
2. 弹「申请职位」→ 勾选 `input[type=checkbox]`（选择简历）→ 点 `确认提交`。
   - **部分站点无 checkbox**（简历默认选中），直接点 `确认提交` 即可。
3. 成功标志：弹窗出现「已投递 / Thank you for your application.」。
4. **配额按项目计**（如「日常招聘项目」限 N 个、「实习生招聘」限 M 个），投递前先确认项目配额。
   名额受限时用 `skills/quota-priority` 排序。
5. 用**状态机循环**（读当前状态 → 点击对应按钮 → 等待 → 再读）最稳。

## 5. 投递结果核验（必做，别只看弹窗）

弹窗说「已投递」**不等于**系统受理。到 `pb/account.html#/myDeliver` 看真实状态：

| 状态 | 含义 |
|---|---|
| **投递成功**（绿章）+ 有「导出简历」按钮 | 真正受理 |
| **重复应聘**（紫章） | 系统判重，未作为新投递处理（同一职位重复提交、或该项目已有在投记录） |

> ⚠️ 实战教训：3 个岗位弹窗都显示成功，但 myDeliver 显示只有 1 个「投递成功」，
> 另外 2 条是「重复应聘」。**投递前 / 后都要看这里**，别只信弹窗文案。

## 6. 用「导出简历」验证 HR 所见（最硬的验收手段）

投递记录页每条「投递成功」都有「导出简历」→ 下载 `<姓名>_<日期>.zip`
（内含 `_中文.doc` + 照片 png）。

- 导出是**实时从账号简历生成**的（账号简历改完再导出，内容立即变化）
  → 账号简历改好后，**所有历史投递的简历版本都会同步更新，不必重投**。
- Playwright 抓包保存（必须显式 `saveAs`，否则文件只在临时目录）：

```js
const [dl] = await Promise.all([
  page.waitForEvent('download', { timeout: 30000 }),
  page.mouse.click(x, y),
]);
await dl.saveAs('<本地路径>/export_now.zip');
```

- 该 `.doc` 其实是 **docx**（zip 套 zip）：
  先 `zipfile.ZipFile(zip)` 取 `.doc` 字节，
  再 `zipfile.ZipFile(io.BytesIO(...))` 读 `word/document.xml`，
  用 `<w:t[^>]*>(.*?)</w:t>` 抽文本。
- **验收清单**：各段经历、家庭成员、英语等级、到岗时间、专业排名是否都在，
  且 **`&amp;middot;` 计数 = 0**。

## 7. 平台特有落位规则

- 各段项目经历统一放 **「奖励活动 → 校外活动」**，抬头 `【项目经历】`；竞赛奖项同时进「其他奖励」。
- ⚠️ **hotjob 模板没有「项目经历」模块**（「工作经历」限毕业后劳动合同）
  —— 这是本平台最大的结构差异。
- 讲座 / 活动类经历放「校内活动」。
- 工作性质均选「实习」。
- 家庭关系的工作单位 / 任职部门 / 职务**按 `profile.yaml` 填，不虚构**。

## 8. 取值提醒

- **公司名 / 部门名**：按 `profile.yaml` 的 `naming_rule` 写，**禁止自行简化成另一个版本**。
- **课程成绩**：用 `education[0].courses`。
- **时间**：项目 / 竞赛起止与获奖时间一律以 `profile.yaml` 为准；
  标 `unknown` 的**必须先问用户，不要臆测**。
- **毕业时间 / 英语等级 / 专业排名 / GPA / 到岗时间**：全部来自 `profile.yaml`。
- 输入框文本**只用中文标点，禁用 `·`**（平台导出会转义成 `&middot;`，HR 下载的 Word 里乱码）。

## 9. references 索引（按需读，别全读）

| 文件 | 什么时候读 |
|---|---|
| [`references/01-editor-structure.md`](references/01-editor-structure.md) | 要操作简历编辑页：`.form-cell` 模块索引表、经历块增删、双视图与虚拟渲染细节 |
| [`references/02-controls.md`](references/02-controls.md) | 控件出问题：antd 下拉/日期、索引漂移、省市级联、`·` 转义、关键下拉的可选项 |
| [`references/03-pages-and-batch.md`](references/03-pages-and-batch.md) | 要批量扫岗位 / 跨公司站点 / 查官网入口与学历门槛时 |
