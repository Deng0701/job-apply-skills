# 校招网申自动化技能集 · Job Apply Skills

> 面向中国大陆校招 / 实习网申的 **AI Agent 技能集**：把"打开招聘门户 → 填表 → 过验证码 → 提交 → 核验"整条链路交给 Agent，并沉淀了大量平台级避坑经验。

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](./LICENSE)
[![Skills](https://img.shields.io/badge/skills-7-blue.svg)](./skills)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)](#环境要求)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)
[![No Personal Data](https://img.shields.io/badge/personal%20data-none-success.svg)](#隐私与去标识化)

---

## 这是什么

国内校招网申（北森 / Moka / hotjob 等 SaaS 平台）表单字段多、控件怪、验证码频繁，重复劳动极大。
本项目把踩过的坑固化成 **Agent 可加载的 Skill**，让 AI 助手能稳定地完成网申填写与投递，并在每一批投递后持续沉淀经验。

**核心不是"脚本自动化"，而是"平台知识 + 控件操作手册 + 风控绕过 + 事实一致性管理"。**

## 目录

```
job-apply-skills/
├── skills/                  可加载的 Agent 技能
│   ├── beisen-apply/        北森 zhiye.com（含 references/）
│   ├── moka-apply/          Moka + 网易易盾滑块
│   ├── hotjob-apply/        hotjob 平台
│   ├── shixiseng-apply/     实习僧
│   ├── quota-priority/      名额受限下的投递排序
│   ├── job-hunt-workflow/   总工作流（档案 / 看板 / 安全边界）
│   └── skill-distillation/  技能维护规范（元技能）
├── engine/                  可复用引擎（CDP / 控件原语 / 滑块解算）
├── docs/                    在线文档站点源码（MkDocs，部署到 GitHub Pages）
├── templates/               候选人配置模板
├── examples/                快速上手与最小示例脚本
├── scripts/                 隐私自检脚本（CI 也会跑）
├── .github/                 Issue 模板 · PR 模板 · GitHub Actions
├── mkdocs.yml               GitHub Pages 站点配置
└── requirements-docs.txt    站点构建依赖
```

- [亮点](#亮点)
- [技能清单](#技能清单)
- [架构](#架构)
- [快速开始](#快速开始)
- [工程要点](#工程要点)
- [安全与伦理边界](#安全与伦理边界)
- [隐私与去标识化](#隐私与去标识化)
- [路线图](#路线图)
- [贡献](#贡献)
- [免责声明](#免责声明)

## 亮点

| | |
|---|---|
| **7 个可加载 Skill** | 北森 zhiye.com / Moka / hotjob / 实习僧 四大平台 + 名额排序决策 + 总工作流 + 技能维护规范 |
| **裸 CDP 引擎** | 绕开 Playwright 在国产浏览器上的 `connectOverCDP` 卡死问题，直连页面级 WebSocket |
| **验证码闭环** | 极验九宫格选图（多模态读图 + 固定格几何）与网易易盾滑块（NCC 模板匹配 + 拟人化拖动）均可稳定复现 |
| **零个人信息** | 仓库内**不含任何真实候选人数据**，全部字段抽成占位配置 |
| **可移植** | 平台知识以 Markdown 承载，不绑死特定 Agent 框架 |

## 技能清单

| Skill | 平台 / 领域 | 解决什么 |
|---|---|---|
| [`beisen-apply`](./skills/beisen-apply/) | 北森 zhiye.com（券商 / 集团校招） | 5 类表单模板识别、phoenix 控件（级联 / 区域 / 年月 / 日期型 editable）、极验九宫格、投递核验、撤销与重投 |
| [`moka-apply`](./skills/moka-apply/) | Moka | 跨岗位档案预填规律、简历上传触发重解析的坑、**网易易盾滑块**缺口定位与拟人化拖动 |
| [`hotjob-apply`](./skills/hotjob-apply/) | hotjob（券商校招 / 实习常用） | 简历编辑页结构、模块落位（无「项目经历」模块时的替代方案）、导出简历验收、批量选岗 |
| [`shixiseng-apply`](./skills/shixiseng-apply/) | 实习僧 | 在线简历编辑与页面结构（按约定仅用于岗位线索，不在该平台直接投递） |
| [`quota-priority`](./skills/quota-priority/) | 决策方法 | 投递名额受限时（如「限投 N 个岗位」）的「岗位含金量 × 个人适配度」双维打分与排序 |
| [`job-hunt-workflow`](./skills/job-hunt-workflow/) | 总工作流 | 档案 / 看板 / 筛选规则 / 简历路由 / 投递执行 / 卡点分诊 / 收尾同步的完整闭环 |
| [`skill-distillation`](./skills/skill-distillation/) | 元技能 | 如何把实践经验**可持续地**沉淀成 Skill：渐进式披露、体积上限、反模式自检、事实源唯一化 |

## 架构

```
┌──────────────────────────────────────────────────────────┐
│  Agent (Claude Code / WorkBuddy / 任意支持 Skill 的宿主)   │
└───────────────┬──────────────────────────────────────────┘
                │ 加载
    ┌───────────▼────────────┐
    │  skills/<platform>/    │  SKILL.md  ← 常驻：铁律 / 流程 / 速查 / 索引
    │                        │  references/ ← 按需：模板目录 / 控件手册 / 避坑
    └───────────┬────────────┘
                │ 调用
    ┌───────────▼────────────────────────────────────────┐
    │  engine/                                            │
    │   cdp.js              裸 CDP 客户端（页面级 WebSocket）│
    │   label-resolver.js   按标签定位字段 + 全表审计       │
    │   primitives.js       phoenix 控件原语（点/输/选/日期）│
    │   area-selector.js    省市区双列表选择器              │
    │   yidun_solve.py      易盾滑块缺口定位（NCC 模板匹配）│
    └───────────┬────────────────────────────────────────┘
                │ 驱动
    ┌───────────▼────────────┐
    │  浏览器（调试端口 9222） │  ← 复用你已登录的真实会话
    └────────────────────────┘

    profile.yaml  ← 唯一权威源：所有「值」都在这里，不在 skill 里
```

**为什么直连 CDP 而不是 Playwright**：`connectOverCDP` 在夸克等国产浏览器上会长时间卡死；而"复用已登录浏览器会话"恰恰是网申自动化的前提（登录态、短信验证、扫码都无法脚本化）。引擎因此退到最底层：直接对页面级 WebSocket 发 `Runtime.evaluate` / `Input.dispatch*`。

详见 [`docs/architecture.md`](./docs/architecture.md)。

## 快速开始

### 环境要求

- Node.js ≥ 18（引擎用的是全局 `WebSocket` 与 `fetch`，建议 22+）
- Python ≥ 3.9 + `Pillow`（仅滑块/验证码图像处理需要）
- 一个能开调试端口的 Chromium 系浏览器（Chrome / Edge / 夸克）

### 1. 启动带调试端口的浏览器

```bash
# Windows
chrome.exe --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="<你的独立Profile>"
# macOS
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome \
  --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="$HOME/.chrome-debug"
```

> `--remote-allow-origins=*` **必须带**。Chrome 111+ 缺此参数时 WebSocket 握手返回 403，
> 而 `/json` HTTP 端点仍然正常 —— 极具迷惑性，表现为"连接超时"。
>
> 用独立 `--user-data-dir` 避免污染日常浏览器配置。

### 2. 安装 Skill

把 `skills/<name>/` 整个目录复制到宿主 Agent 的 skills 目录：

```bash
# 以 ~/.workbuddy/skills 为例（其他宿主换成对应目录）
cp -r skills/* ~/.workbuddy/skills/
```

### 3. 准备你的候选人配置

```bash
cp templates/profile.example.yaml profile.yaml
$EDITOR profile.yaml        # 填入你自己的信息，切勿提交到 Git
```

### 4. 先跑一次只读检查（推荐）

```bash
cd examples
node audit-first.js "zhiye.com/form"     # 列出全表结构与必填缺口，不修改任何字段
node fill-one-field.js "zhiye.com/form" 实习时间 三个月内   # 单字段试填，验证链路
```

确认环境通了、字段能定位、能回读校验，再让 Agent 上手。

### 5. 让 Agent 开始工作

对 Agent 说：

> 帮我投递 XX 公司的量化研究实习岗（岗位链接：…），用 `beisen-apply` 技能，候选人信息读 `profile.yaml`。

**完整的分步教程见 [`examples/quickstart.md`](./examples/quickstart.md)。**

## 文档

| 文档 | 内容 |
|---|---|
| [`examples/quickstart.md`](./examples/quickstart.md) | 从零到跑通第一次投递的完整教程 + 常见问题 |
| [`docs/captcha-recipes.md`](./docs/captcha-recipes.md) | 极验九宫格与网易易盾滑块的完整解法（含几何参数、算法要点） |
| [`docs/safety-and-ethics.md`](./docs/safety-and-ethics.md) | 可以做 / 不可以做 / 需人工确认的操作，以及去标识化清单 |
| [`docs/architecture.md`](./docs/architecture.md) | 分层设计、三个关键设计决定、数据流、已知限制 |
| [`engine/README.md`](./engine/README.md) | 引擎 API 与最小可运行示例 |

## 在线文档站点（GitHub Pages）

本项目自带一个用 **MkDocs Material** 构建的在线站点，方便他人浏览（`docs/` 目录）。

- 站点地址（推送后生效）：`https://<你的用户名>.github.io/job-apply-skills/`
- 本地预览：`pip install -r requirements-docs.txt && mkdocs serve`

**首次启用步骤**（只需做一次）：

1. 把仓库里所有 `<your-github-username>` 替换成你的 GitHub 用户名（`mkdocs.yml` 与 `docs/index.md` 各两处）。
2. 打开仓库 **Settings → Pages**，在 **Build and deployment → Source** 下拉里选 **GitHub Actions**。
3. 推送代码后，`.github/workflows/pages.yml` 会自动构建并部署，几分钟后站点上线。

> 站点是**独立副本**，只读 `docs/` 目录，**不影响 `skills/` 下的技能加载**，可放心使用。

## 工程要点

以下是本项目最有复用价值的几条经验，细节见对应 Skill：

### 1. 表单模板要"先识别再填"

同一平台下不同岗位的表单字段数不同（本项目实测过 27 / 46 / 70 / 71 / 80 项五种模板），
每种的必填项、模块位置、经历落位方式都不一样。
**开工第一步永远是数 `.form-item` 的个数**，再去查该模板的必填清单，而不是盲目从上往下填。

### 2. 面板会"串位"

React 弹层在快速连续操作时会残留：打开 A 字段却弹出上一个字段的面板，导致把选项选到错误的字段上。
**每次打开选择器前先清场**（Esc ×N + 点遮罩），并**选完必须回读校验**。

### 3. 受控输入框不能直接赋值

账号级档案预填过的受控 `input`，直接设值会**追加**而不是覆盖；
`Ctrl+A` / `Backspace` 也无效。正确做法是原生 setter 清空 → 派发 `input` → 用 `Input.insertText` 真实键入。

### 4. 验证码是"静默失败"的主要来源

北森用极验九宫格、Moka 用网易易盾滑块。
两者都不会让脚本报错，只会让轮询超时 —— **必须显式识别并破解，否则会误判为"提交成功"**。
详见 [`docs/captcha-recipes.md`](./docs/captcha-recipes.md)。

### 5. 提交后必须核验

弹窗、无报错、URL 不变 **都不等于受理**。
唯一可信判据是投递记录页的「已完成的投递」计数是否增加、新记录是否在列表顶部。
（实测过"3 个岗位弹窗全部成功，实际只有 1 个被受理"。）

### 6. 事实源必须唯一

候选人信息（姓名、学历、GPA、实习经历…）一旦散落在多个 Skill 的多份副本里，
**必然漂移**，最终按过期信息提交表单。
本项目因此强制：所有事实集中在**单一权威源**，每条标注可信度（有据 / 口述 / 未知），
Skill 里只保留提效副本并注明「冲突时以权威源为准」。详见 [`skill-distillation`](./skills/skill-distillation/)。

## 安全与伦理边界

**本项目明确划定的红线**（详见 [`docs/safety-and-ethics.md`](./docs/safety-and-ethics.md)）：

- ✅ **可以做**：网申表单填写、简历上传、投递提交、进度核验 —— 前提是**所有填写内容真实**。
- ❌ **不可做**：代做带《作答承诺》/ 监考 / 设备检测的在线测评。
  这类测评页面通常明示"独立完成、不查阅资料、不向他人求助"，
  代答等于替候选人向雇主提交**虚假的诚信确认**，且平台普遍有作答时长 / 一致性 / 测谎校验，
  一旦判定无效会危及整条申请。
- ❌ **不可做**：伪造学历、经历、证书、成绩。
- ⚠️ **撤销投递**会作废该岗位（含进行中的面试流程），执行前必须人工确认。
- ⚠️ **尊重平台规则**：批量高频投递会触发风控，请保持合理节奏并遵守各平台的服务条款。

## 隐私与去标识化

本仓库**不含任何真实个人信息**：

- 所有候选人字段均替换为 `{{占位符}}`，统一收敛到 [`templates/profile.example.yaml`](./templates/profile.example.yaml)
- 已删除：姓名、电话、邮箱、证件号、家庭信息、学校、成绩、公司名、投递记录、账号 ID、投递流水号
- 已删除：所有绝对路径、账号级简历快照、验证码实际答案记录
- `.gitignore` 默认忽略 `profile.yaml` 与所有本地凭据

如果你要 fork 使用：**请把 `profile.yaml` 建立在 git 之外**，不要把真实简历或身份信息提交进去。

## 路线图

- [ ] 补充智联 / 前程无忧 / 各企业自建门户的 Skill
- [ ] 把验证码解法封装成独立的 `captcha-solver` 包
- [ ] 提供 Docker 化的无头运行方案（跳过"复用已登录会话"以外的场景）
- [ ] 英文文档补全与 i18n

## 贡献

欢迎提交 PR：新增平台 Skill、修正失效选择器、补充避坑经验。
请先阅读 [`CONTRIBUTING.md`](./CONTRIBUTING.md) 与 [`skill-distillation`](./skills/skill-distillation/) 的写作规范
（**常驻 SKILL.md ≤ 10KB，长尾细节放 `references/`**）。

## 免责声明

本项目仅供**学习与个人效率提升**使用。
使用者应自行确保其使用方式符合目标网站的服务条款与当地法律法规。
作者不对因使用本项目导致的账号封禁、投递失败或任何其他后果承担责任。

## License

[Apache License 2.0](./LICENSE) © 2026 The Job Apply Skills Authors

```
Copyright 2026 The Job Apply Skills Authors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

另请阅读 [`NOTICE`](./NOTICE) 中的附加声明。
