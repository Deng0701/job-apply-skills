---
name: hotjob-apply
description: hotjob 企业校招与实习网申（wecruit.hotjob.cn、cms.hotjob.cn）。用于跨站选岗、在线简历分块编辑、项目经历落位、按招聘项目核对名额、myDeliver 核验和导出检查。
license: Apache-2.0
---

# hotjob 平台（wecruit.hotjob.cn）网申简历自动化

> **候选人固定值一律读 `profile.yaml`**（唯一权威源）。

## 1. 确认站点、任务和账号

从公司官网进入，核对跳转后的企业站点（SU）、招聘项目、批次与岗位编号。跨站重新检查登录、附件和简历内容。只选岗时读取职位详情，只查状态时直接进入第 5 节。登录与验证码交本人处理。

复用已授权的浏览器。使用本地 CDP 时核对连接的标签和站点，结束时只断开本次连接，保留其他窗口和未保存内容。

## 2. 页面结构（速览）

- 简历编辑：`pb/resumeOperation.html?resumeId=...&pid=<岗位id>&tid=...`
- 职位详情：`pb/posDetail.html?postId=<id>&postType=intern`
- 投递记录：`pb/account.html#/myDeliver`
- 简历完整度：`简历完整度 N%`；错误信息在 `[class*="error"]`

两个必须知道的前提（细节见 references）：

- **双视图**：保存后可能切到只读摘要。先比对摘要，再打开同一条记录，核对文本框的 `value`、下拉的 `.ant-select-selection-selected-value`、日期和选中状态。未挂载的字段不能判空。
- **虚拟渲染**：只渲染可视区附近的经历块。
  操作前必须先滚动到目标块附近让它挂载；跨块批量操作每一步都要重新滚动 + 重查 DOM。

## 3. 表单交互铁律

- **React 受控输入**：只用真实键盘（click → Ctrl+A → Delete → 逐字 type）。
  原生 setter + `dispatchEvent` 不生效。
- **antd v3 下拉**：click select → 选项在 `.ant-select-dropdown:not(.ant-select-dropdown-hidden) li`
  → 对 li 依次 dispatch mousedown / mouseup + click。
- **antd v3 日期**：输入框 readonly，点击弹 `.ant-calendar` 面板，
  用 `.ant-calendar-next/prev-year-btn`、`next/prev-month-btn` 导航。
  仅对仍在进行的经历使用「至今」，结束日期未知时先核实。
- **索引漂移大坑**：每次输入 / 重渲染后全局 input 索引全部失效。
  解决：操作前给目标元素打标记（`setAttribute('data-xf', '标记')`），
  再用选择器**实时重查询**，不要复用旧索引。
- **省市级联**：同一 form-item 内两个 `.ant-select`（nth=0 省、nth=1 市），
  **选完省后市的选项才渲染**。

## 4. 投递流程（posDetail 页）

1. 投递前在 `myDeliver` 核对该站、项目和岗位的既有记录，按页面显示的共享范围读取余额。限投时先排序，逐岗处理。
2. 核对 `postId` 和简历版本。只要求填表时停在预览。用户要求投递时阅读「立即投递」「继续投递」的实际作用，若下一步会直接送出，先取得明确确认。
3. 「申请职位」弹窗可能默认选中简历。按文件名和预览确认版本，只操作目标简历对应的复选框。条款由本人决定。
4. 展示岗位、简历和关键答案。用户明确确认后，记录尝试时间，执行一次最终提交。按钮仍可点击或出现「已投递」时都先查记录。

## 5. 在 myDeliver 核验

在同一 SU 的 `pb/account.html#/myDeliver` 比较提交前后的记录。检查项目筛选、时间范围和分页。无岗位编号时用部门、岗位名、城市和时间交叉匹配。

| 页面证据 | 本次处理 |
|---|---|
| 目标岗位新增「投递成功」或明确受理记录 | 记 `Submitted`，保留平台状态与时间 |
| 「重复应聘」或只有此前已知的在投记录且未再次提交 | 记 `Skipped`，保留原进度 |
| 提交后仅见弹窗、旧记录、超时或状态冲突 | 记 `Pending`，稍后复查，避免再次提交 |

每次重新读取项目余额。余额不明时暂停该项目补投。导出按钮、印章颜色或列表总数都不能单独判定受理。

## 6. 验收导出内容

需要核对排版或字段时，从对应记录选择「导出简历」，保存到私有目录，按岗位和时间区分版本。部分站点导出 ZIP，其中的 `.doc` 可能实际为 DOCX。先检查文件格式，若包含 `word/document.xml`，用 XML 解析器按段落合并文本。其他格式用对应阅读器预览。

核对经历、日期、英语等级、到岗时间、排名及特殊字符。导出结果可能随账号资料变化，只能证明本次导出内容。历史申请是否同步以平台明确说明为准，避免据此撤销或重投。

## 7. 平台特有落位规则

- 优先使用「项目经历」。缺少该模块时，仅当栏目允许且项目确属相应活动，才在「奖励活动 → 校外活动」等位置注明【项目经历】。其余可放入允许的自述或附件。
- 「工作经历」若限毕业后签劳动合同的经历，单列实习和项目。工作性质逐段据实选择，奖项按实际获奖情况填写。
- 家庭关系的工作单位 / 任职部门 / 职务**按 `profile.yaml` 填，不虚构**。

## 8. 取值提醒

- **公司名 / 部门名**：按 `profile.yaml` 的 `naming_rule` 写，**禁止自行简化成另一个版本**。
- **课程成绩**：按学校和就读时间匹配 `education[]` 中的 `courses`。
- **时间**：项目 / 竞赛起止与获奖时间一律以 `profile.yaml` 为准；
  标 `unknown` 的**必须先问用户，不要臆测**。
- **毕业时间 / 英语等级 / 专业排名 / GPA / 到岗时间**：全部来自 `profile.yaml`。
- 中文描述避免 `·`，保留邮箱、链接、数值及正式名称的格式。

## 9. references 索引（按需读，别全读）

| 文件 | 什么时候读 |
|---|---|
| [`references/01-editor-structure.md`](references/01-editor-structure.md) | 要操作简历编辑页：`.form-cell` 模块索引表、经历块增删、双视图与虚拟渲染细节 |
| [`references/02-controls.md`](references/02-controls.md) | 控件出问题：antd 下拉/日期、索引漂移、省市级联、`·` 转义、关键下拉的可选项 |
| [`references/03-pages-and-batch.md`](references/03-pages-and-batch.md) | 要批量扫岗位 / 跨公司站点 / 查官网入口与学历门槛时 |
