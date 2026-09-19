---
name: beisen-apply
description: 北森校园招聘平台（zhiye.com 及其各公司子域）网申表单填写与投递自动化。含表单模板识别、phoenix 控件操作手册、极验九宫格验证码破解、投递核验与撤销、按岗位定制文本。触发词：北森、zhiye、网申、投递、确认投递、投递记录、暂存、beisen。
license: Apache-2.0
---

# 北森 zhiye.com 网申投递（索引版）

简历为**账号级**：投递时以 `/form?fromPage=job&jobAdId=<uuid>&userId=<uid>` 形态呈现，字段预填自账号简历快照。
**同一租户内一次填好，后续岗位自动带入。**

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

## 2. 五分钟上手

```
1. node run.js open <jobAdId-uuid>     # 新开标签导航到表单
2. node run.js audit                   # 看 items=N 与必填缺口
3. 按 items 数查 references/01-templates.md → 得知该模板的必填清单与落位
4. node run.js fill <roleKey>          # 按标签驱动，一把填文本/下拉/单选/GPA/学位/证明人
5. 补漏：单字段重选 / 地区选择器 / 日期型 select（见 §3）
6. node run.js audit                   # 必须 0 缺口
7. node run.js preview                 # 预览 + 勾隐私协议 + 确认投递
8. node run.js captcha                 # 截图 + 输出九宫格坐标
9. 读图 → node run.js solve <格号>     # 多模态读题后点格
10. node run.js verify                 # 核验「已完成的投递」计数
```

`roleKey` 是**岗位方向档案名**（如 `quant` / `research` / `ibEquity` / `fixedIncome` …），
用于决定事实片段的**叙述顺序**与**岗位化收获句**，见 `references/05-jobtailored-text.md`。

## 3. 脚本速查（提效关键：先找现成的，再写新的）

| 脚本 | 用途 |
|---|---|
| `run.js <open\|audit\|preview\|captcha\|solve\|verify>` | 主驱动，覆盖开表 → 审计 → 提交 → 验证码 → 核验全链路 |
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
| `crop-grid.py` | 九宫格验证码裁剪（题目 + 9 格 + 拼图） |

## 4. 硬规则（违反即返工）

1. **简历不要重复上传**。上传会触发后端重解析并**清空**学院名称/绩点/学习形式/教育状态/公司类型/所在行业，还会造出「公司名称=项目名」的**假实习**。账号级已带简历 → 不要再传。
2. **提交前必须重新 audit 一次全表**。表单偶发重渲染会让已填值回退（实测出现 items 数突变、GPA 回退账号旧值的瞬时状态）。
3. **投递后必须核验** `https://<host>/personal/deliveryRecord` 的「已完成的投递 (N)」是否增加。弹窗 / 无报错 ≠ 受理。
4. **不要代做带《作答承诺》/ 监考 / 设备检测的测评**（如北森 `ceping.com` 的 `#/promise` 页明示「独立完成、不查阅资料、不求助」）。代答等于替候选人向雇主提交虚假的诚信确认，且平台有作答时长 / 一致性校验。只能提供考前准备。
5. **撤销前必须与用户确认范围**（会作废该岗位投递，含进行中的面试流程）。
6. **提交前确认「期望工作城市」按岗位地点多选**，并按 `profile.yaml` 的 `job_intent.preferred_cities` 优先级勾选。
7. **文本字段只写中文标点，禁用 `·`**（平台导出会转义成 `&middot;`，HR 下载的 Word 里乱码）。

## 5. 字段落位速查（值取自 `profile.yaml`）

| 表单字段 | 取值来源 / 选项 |
|---|---|
| 出生日期 / 证件号 | `basic.birth_date` / `basic.id_number` |
| 手机 / 邮箱 | `basic.phone` / `basic.email` |
| 籍贯 / 户籍地址 / 当前居住地 | `basic.native_place` / `basic.household_address` / `basic.current_address` |
| 户籍类型 / 政治面貌 / 民族 | `basic.household_type` / `basic.political_status` / `basic.ethnicity` |
| 最高学历 / 学位 / 学院 | `education[0].degree` / `degree_awarded` / `college` |
| 教育时间 | `education[0].start ~ end` |
| GPA / 专业排名 | `education[0].gpa.value` / `gpa.rank`（注意分制口径） |
| 英语等级 | 选「六级」等价项；分数用 `certificates[].score` |
| 到岗时间 | 下拉选 `job_intent.availability_option` |
| 期望实习起止 | `job_intent.internship_start` / `internship_end`（**日期型 select**） |
| 期望月薪(税前) | `job_intent.expected_salary_range` |
| 期望工作城市 | `job_intent.preferred_cities`（多选，顺序即优先级） |
| 期望面试地 | `job_intent.interview_city`（**地区选择器**） |
| 获知渠道 | 多选 → `job_intent.channel` |
| 两段实习 | `internships[].company / department / start / end / location / referee` |
| 项目/研究 | `projects[]`（**注意有的模板没有项目区块**，见 `references/01-templates.md`） |
| 校园经历 | `campus[]` |
| 家庭成员 | `family[]`；工作单位/部门/职务**照填，不虚构** |
| 紧急联系人 | `emergency_contact` |
| 证件照 | `basic.photo` |
| 获奖 | `awards[]` |
| 课程成绩 | `education[0].courses` |

### 措辞禁忌（写进 `profile.yaml` 的 `naming_rule`，由脚本逐条执行）
- 公司名 / 部门名必须按 `naming_rule` 写，**禁止**自行简化或改成另一版本。
- 网申输入框只用**中文标点**，禁用 `·`。

## 6. references 索引（按需读，别全读）

| 文件 | 什么时候读 |
|---|---|
| [`references/01-templates.md`](references/01-templates.md) | 开表后已知 `items=N`，要查该模板的必填清单 / 项目与社团经历落位 / 已知下拉选项 |
| [`references/02-controls.md`](references/02-controls.md) | 控件操作出问题：输入框值重复、下拉选不中、级联 / 区域选择器、日期三种形态、单选复选 |
| [`references/03-submit-verify-captcha.md`](references/03-submit-verify-captcha.md) | 提交、核验、撤销与重投、九宫格验证码几何 |
| [`references/04-pitfalls.md`](references/04-pitfalls.md) | 卡死恢复、暂存规则、上传重解析、提交前自检、日志追加陷阱、跨岗位文本污染、GPA 标签全/半角 |
| [`references/05-jobtailored-text.md`](references/05-jobtailored-text.md) | 需要按岗位润色职责 / 项目描述时：事实与表述分离的方法、字数上限 |

## 7. 账号额度备忘（结构，不是流水）

- 部分券商对**同一账号的实习生岗投递总数**有硬上限（页面上会写「还可投递 N 个」）。
- 投递前先确认剩余名额，用 `skills/quota-priority` 做排序，避免把名额浪费在凑数岗位上。
- 投递记录总数与名额独立：**名额用满 ≠ 记录数到顶**，以页面明示额度为准。
