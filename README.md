# 校招与实习网申助手 · Job Apply Skills

[English](README.en.md) · [使用文档](https://deng0701.github.io/job-apply-skills/) · [快速开始](examples/quickstart.md) · [贡献指南](CONTRIBUTING.md)

用中文告诉 Agent 你要找哪些岗位、有哪些限制、这次做到哪一步。七个 Skill 覆盖四个平台的岗位筛选、网申填写、名额排序与投递跟进。第一次可以直接用公开职位链接试跑，无需提供个人资料。

## 第一次使用

1. 克隆仓库，或在 GitHub 下载并解压。用支持本地 Skill 和浏览器操作的 Agent 打开仓库根目录。
2. 让 Agent 读取 [总工作流](skills/job-hunt-workflow/SKILL.md)，按站点读取平台技能。若宿主支持安装，将 `skills/` 下需要的完整目录连同 `references/` 复制到其技能目录。保留仓库供访问模板、文档与脚本。
3. 把下面示例中的链接换成目标公司的招聘页。只读搜岗无需部署引擎。需要填写时，再把 [档案模板](templates/profile.example.yaml) 复制到仓库外的私有目录，填写已确认的事实。

```bash
git clone https://github.com/Deng0701/job-apply-skills.git
cd job-apply-skills
```

## 可以直接这样说

### 只看岗位

> 打开这个招聘链接，只读检查。列出岗位编号、工作地点、毕业时间窗口和截止日期，区分硬性要求与优先条件。停在职位详情。

### 只能投两个岗位

> 按我的私有档案比较这些岗位，先排除不符合资格和已投的，再列两个推荐及候补。写明每个分数的依据，只排序。

### 填到预览

> 用我指定的简历填写这个岗位，保留原有经历。集中列出待确认项，在预览处停下，告诉我哪些内容可能已自动保存。

### 上次提交后页面超时

> 只查这个岗位的投递记录。对照上次尝试时间和批次，区分新增受理、历史记录和待核验，不能重复提交。

## 技能清单

| 任务 | Skill | 关键判断 |
|---|---|---|
| 跨平台搜岗、续办、跟进 | [job-hunt-workflow](skills/job-hunt-workflow/SKILL.md) | 记录岗位来源、申请范围、受理证据和下一步 |
| 北森 | [beisen-apply](skills/beisen-apply/SKILL.md) | 区分类别与岗位编号，核对跨岗位预填和暂存范围 |
| Moka | [moka-apply](skills/moka-apply/SKILL.md) | 从项目首页找到岗位列表，复核附件解析和本次回执 |
| hotjob | [hotjob-apply](skills/hotjob-apply/SKILL.md) | 合并重复入口，核查在读要求、出勤时间与项目额度 |
| 实习僧 | [shixiseng-apply](skills/shixiseng-apply/SKILL.md) | 提取截止日期和简历语言，回到企业官网匹配岗位 |
| 名额有限 | [quota-priority](skills/quota-priority/SKILL.md) | 排除硬性不符和已投岗位，区分推荐、候补与待核实 |
| 维护技能 | [skill-distillation](skills/skill-distillation/SKILL.md) | 将复现步骤和验收方法整理到对应技能 |

## 如何判断进度

| 看板状态 | 记录条件 |
|---|---|
| `Submitted` | 同账号、同批次、同岗位的本次新增受理记录，或无记录页时可核对的正式回执 |
| `Pending` | 待处理或待核验，附下一步。提交超时先查记录 |
| `Needs user` | 登录、验证码、个人声明或缺少关键事实 |
| `Skipped` | 重复应聘、已关闭或不符合要求，保留原记录 |
| `Blocked` | 页面或工具故障，记录已完成范围和恢复位置 |

## 可选的北森表单检查

[引擎](engine/README.md) 提供 Node.js 控件工具。已配置本地 CDP 并打开唯一的北森表单时，从仓库根目录运行以下只读检查。

```bash
node examples/audit-first.js "zhiye.com/form"
```

脚本列出字段和缺口，独立附件与未识别控件仍需核对。[单字段示例](examples/fill-one-field.js) 会实际写入，平台可能自动保存。其他平台按各自 Skill 操作。

## 隐私与提交

个人档案、简历、截图和看板留在私有目录。候选人本人处理登录、验证码、声明和独立测评。最终提交前核对目标岗位、简历版本和关键答案，获得明确确认后操作一次。第三方线索回到官方渠道核实。

[安全边界](docs/safety-and-ethics.md) · [架构说明](docs/architecture.md) · [报告问题](https://github.com/Deng0701/job-apply-skills/issues) · [更新记录](CHANGELOG.md)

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
