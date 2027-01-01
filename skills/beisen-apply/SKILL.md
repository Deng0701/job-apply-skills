---
name: beisen-apply
description: 北森校招与实习网申（zhiye.com 及企业子域）。用于识别表单模板、填写和暂存简历、检查跨岗位预填、核验投递记录及处理明确指定的撤销或重投。
license: Apache-2.0
---

# 北森 zhiye.com 网申投递（索引版）

简历为**账号级**：投递时以 `/form?fromPage=job&jobAdId=<uuid>&userId=<uid>` 形态呈现，字段预填自账号简历快照。
同一租户可能带入旧附件与旧答案。先比对岗位编号、账号、批次和简历版本。

> 本文件是**索引 + 高频内容**。细节按需读 `references/`，不要一次全读。
>
> **候选人固定值一律读 `profile.yaml`**（唯一权威源，见 `templates/profile.example.yaml`）。
> 本文只写「值落在哪个字段」这类平台知识，不复制具体值。

## 1. 环境铁律（每次必守）

- 用**裸 WebSocket CDP**（`engine/cdp.js`），不用 Playwright：`connectOverCDP` 在夸克等国产浏览器上会卡死。
- **绝对不要调 `browser.close()`** —— 在 CDP 连接上调 close() 会**关闭用户整个浏览器**。收尾直接 `process.exit(0)`；关标签页用 `CDP.closeTab(id)`。
- 文本输入用 `Input.insertText`，不用 `fill()`；短输入框见 `references/02-controls.md`。
- **日志必须落盘**：`fs.appendFileSync` 写文件。stdout 重定向到文件是块缓冲，进程被 SIGTERM 会丢缓冲，造成「无输出」假象。
- 路径统一用环境变量 `JOBHUNT_ROOT` 指向工作目录，脚本里不要写绝对路径。
- Windows Git Bash 的 `ls/sleep/dirname` shim 常坏，用绝对路径或改用 Python / PowerShell。

## 2. 从岗位进入表单

1. 查目标租户的投递记录和剩余名额。已有在投记录时跳过，前次结果不明时先核验。只查进度时到此结束。
2. 从职位详情进入，核对 `jobAdId`。以分区标题、标签、必填标识和独立附件区识别模板。`items` 数量仅供参考，增删经历或切换选项后重新扫描条件必填项。
3. 对照学校、公司或项目名及起止年月匹配经历。检查已有条目再补缺，保存前回读各行。暂存可能仅覆盖个人信息，离开前在私有工作区保留未保存的答案。
4. 预览时核对本次岗位、简历、关键答案和协议。只填表则停在预览。本人同意相关协议且明确确认提交后，记录尝试时间并只提交一次。登录和验证码交本人完成，恢复后先查记录。


`roleKey` 是**岗位方向档案名**（如 `quant` / `research` / `ibEquity` / `fixedIncome` …），
用于决定事实片段的**叙述顺序**与**岗位化收获句**，见 `references/05-jobtailored-text.md`。

## 3. 本地辅助脚本

下列名称为可选的本地工具，先确认文件和实际参数。缺少工具时用页面完成同样的检查。避免调用把预览、协议勾选和最终提交合在一起的命令。

| 脚本 | 用途 |
|---|---|
| `fill-by-role.js <roleKey>` | 按 label 驱动的通用填充器：实习职责、项目描述、历史业绩、工作设想/职业目标、GPA、学位、专业排名、证明人 |
| `text-library.js` | 岗位化文本库（事实片段 + 岗位档案 + 长文计划） |
| `rewrite-selfdesc.js <roleKey> <idx>` | 重写账号级「个人特点自述」里的项目段（解决跨岗位文本污染） |
| `select-one.js <idx> <值>` | 单字段下拉重选（批量选错后的修正） |
| `fix-area.js <idx:关键字> [...]` | 地区选择器（当前居住地 / 期望面试地 / 实习地点） |
| `fill-editable-date.js <idx> <YYYY-MM-DD>` | **日期型 `select--editable`**（期望实习起止时间 / 获得时间 / 获奖时间） |
| `dump-options.js <idx...>` | 探查下拉选项（按矩形邻近过滤，避免拿到上一个面板的选项） |
| `read-values.js <idx...>` | 直接回读任意字段的 calcEle / placeHolder / input / checked |
| `read-textarea.js <idx...>` | 回读 textarea 全文与字数 |
| `final-verify.js` | 批量核验多个岗位是否都进了投递记录 |


## 4. 硬规则（违反即返工）

1. 附件版本正确就复用。必须换版时先保留草稿，待解析结束复核教育、实习、项目和附件，检查项目是否被误归为实习。
2. **提交前必须重新 audit 一次全表**。表单偶发重渲染会让已填值回退（实测出现 items 数突变、GPA 回退账号旧值的瞬时状态）。
3. 在 `/personal/deliveryRecord` 比对本次岗位的新增受理记录。总数、列表位置和跳转仅作线索。结果不明记 `Pending`，禁止盲目重提。
4. **不要代做带《作答承诺》/ 监考 / 设备检测的测评**（如北森 `ceping.com` 的 `#/promise` 页明示「独立完成、不查阅资料、不求助」）。代答等于替候选人向雇主提交虚假的诚信确认，且平台有作答时长 / 一致性校验。只能提供考前准备。
5. **撤销前必须与用户确认范围**（会作废该岗位投递，含进行中的面试流程）。
6. **提交前确认「期望工作城市」按岗位地点多选**，并按 `profile.yaml` 的 `job_intent.preferred_cities` 优先级勾选。
7. 自由文本避免 `·`。邮箱、链接、数值及正式名称保留原格式。

## 5. 字段落位速查（值取自 `profile.yaml`）

| 表单字段 | 取值来源 / 选项 |
|---|---|
| 出生日期 / 证件号 | `basic.birth_date` / `basic.id_number` |
| 手机 / 邮箱 | `basic.phone` / `basic.email` |
| 籍贯 / 户籍地址 / 当前居住地 | `basic.native_place` / `basic.household_address` / `basic.current_address` |
| 户籍类型 / 政治面貌 / 民族 | `basic.household_type` / `basic.political_status` / `basic.ethnicity` |
| 最高学历 / 学位 / 学院 | 从 `education[]` 按题意区分在读与已取得，取对应记录的 `degree / degree_awarded / college` |
| 教育时间 | 同一教育记录的 `start / end` |
| GPA / 专业排名 | 同一记录的 `gpa.value / gpa.rank`，核对分制 |
| 英语等级 | 按 `certificates[]` 的证书名称匹配相应成绩，区分未参加与未通过 |
| 到岗时间 | 下拉选 `job_intent.availability_option` |
| 期望实习起止 | `job_intent.internship_start` / `internship_end`（**日期型 select**） |
| 期望月薪(税前) | `job_intent.expected_salary_range` |
| 期望工作城市 | `job_intent.preferred_cities`（多选，顺序即优先级） |
| 期望面试地 | `job_intent.interview_city`（**地区选择器**） |
| 获知渠道 | 多选 → `job_intent.channel` |
| 实习经历 | `internships[].company / department / start / end / location / referee` |
| 项目/研究 | `projects[]`（**注意有的模板没有项目区块**，见 `references/01-templates.md`） |
| 校园经历 | `campus[]` |
| 家庭成员 | `family[]`；工作单位/部门/职务**照填，不虚构** |
| 紧急联系人 | `emergency_contact` |
| 证件照 | `basic.photo` |
| 获奖 | `awards[]` |
| 课程成绩 | 对应教育记录的 `courses` |

### 措辞禁忌（写进 `profile.yaml` 的 `naming_rule`，由脚本逐条执行）
- 公司名 / 部门名必须按 `naming_rule` 写，**禁止**自行简化或改成另一版本。

## 6. 核对投递额度

- 部分券商对**同一账号的实习生岗投递总数**有硬上限（页面上会写「还可投递 N 个」）。
- 投递前先确认剩余名额，用 `skills/quota-priority` 做排序，避免把名额浪费在凑数岗位上。
- 投递记录总数与名额独立：**名额用满 ≠ 记录数到顶**，以页面明示额度为准。

## 7. 按需查阅

| 文件 | 什么时候读 |
|---|---|
| [`references/01-templates.md`](references/01-templates.md) | 开表后已知 `items=N`，要查该模板的必填清单 / 项目与社团经历落位 / 已知下拉选项 |
| [`references/02-controls.md`](references/02-controls.md) | 控件操作出问题：输入框值重复、下拉选不中、级联 / 区域选择器、日期三种形态、单选复选 |
| [提交与核验](references/03-submit-verify-captcha.md) | 预览、验证码交接、查记录、撤销与重投 |
| [`references/04-pitfalls.md`](references/04-pitfalls.md) | 卡死恢复、暂存规则、上传重解析、提交前自检、日志追加陷阱、跨岗位文本污染、GPA 标签全/半角 |
| [`references/05-jobtailored-text.md`](references/05-jobtailored-text.md) | 需要按岗位润色职责 / 项目描述时：事实与表述分离的方法、字数上限 |
| [名额排序](../quota-priority/SKILL.md) | 岗位多于可用名额时 |
