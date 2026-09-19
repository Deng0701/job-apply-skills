# 技能总览

仓库提供 **7 个可加载的 Agent 技能**，覆盖 4 个招聘平台与 3 个方法论。

| Skill | 平台 / 领域 | 解决什么 |
|---|---|---|
| `beisen-apply` | 北森 zhiye.com（券商 / 集团校招） | 5 类表单模板识别、phoenix 控件（级联 / 区域 / 年月 / 日期型 editable）、极验九宫格、投递核验、撤销与重投 |
| `moka-apply` | Moka | 跨岗位档案预填规律、简历上传触发重解析的坑、网易易盾滑块缺口定位与拟人化拖动 |
| `hotjob-apply` | hotjob（券商校招 / 实习常用） | 简历编辑页结构、模块落位、导出简历验收、批量选岗 |
| `shixiseng-apply` | 实习僧 | 在线简历编辑与页面结构 |
| `quota-priority` | 决策方法 | 名额受限时的「岗位含金量 × 个人适配度」双维打分与排序 |
| `job-hunt-workflow` | 总工作流 | 档案 / 看板 / 筛选规则 / 简历路由 / 投递执行 / 卡点分诊 / 收尾同步 |
| `skill-distillation` | 元技能 | 把实践经验可持续地沉淀成 Skill（渐进式披露、体积上限、反模式自检、事实源唯一化） |

## 结构约定

每个技能目录固定由两部分组成：

```
skills/<name>/
├── SKILL.md      常驻：铁律 / 流程 / 速查 / 索引（≤ 10KB）
└── references/   按需：模板目录 / 控件手册 / 避坑（长尾细节）
```

- **`SKILL.md`** 是入口与高频内容，Agent 加载技能时先读它。
- **`references/`** 按需读取，避免一次加载全部细节浪费 token。

## 事实源唯一化

所有候选人「值」（姓名、学历、GPA、实习经历…）**不写进任何 skill**，
而是统一收敛到 `templates/profile.example.yaml`（唯一权威源），
每条值标注可信度：`verified`（有据）/ `stated`（口述）/ `unknown`（未知，必填时先问）。

> 完整源码见 GitHub 仓库的 `skills/` 目录；写作规范见 `skill-distillation`。
