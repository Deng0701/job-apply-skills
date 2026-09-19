# Changelog

本项目所有值得记录的变更都会写在这里。

格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## Unreleased

## 0.1.0 - 2026-09-19

首个公开版本。

### Added

**技能（`skills/`，7 个）**

- `beisen-apply` —— 北森 zhiye.com（券商 / 集团校招）
  - 按 `items` 数识别 5 种表单模板（27 / 46 / 70 / 71 / 80 项）与各自必填清单
  - phoenix 控件操作手册：文本 / 下拉（普通 · 多选 · 级联 · 区域）/ 单选复选 / 日期三形态
  - 极验九宫格选图验证码的完整闭环（固定格几何 + 多模态读图）
  - 提交三步法、`deliveryRecord` 核验、撤销与重投
  - `references/`：模板目录、控件手册、提交核验、雷区清单、岗位化文本方法
- `moka-apply` —— Moka（`app.mokahr.com`）
  - 跨岗位档案预填规律（哪些字段每次都要手填）
  - 简历上传触发后端重解析的坑（会清空教育 / 绩点并造假实习行）
  - 网易易盾滑块：遮罩禁用、NCC 缺口定位、探针 + 迭代逼近的拟人化拖动
- `hotjob-apply` —— hotjob（`wecruit.hotjob.cn` / `cms.hotjob.cn`）
  - 环境启动顺序与 `--remote-allow-origins=*` 的 403 陷阱
  - `.form-cell` 模块索引、经历块增删、双视图与虚拟渲染
  - 「无项目经历模块」时的落位方案、导出简历验收、批量选岗
- `shixiseng-apply` —— 实习僧在线简历编辑与页面结构
- `quota-priority` —— 名额受限时的「含金量 × 适配度」双维度投递排序
- `job-hunt-workflow` —— 端到端工作流：档案 / 看板 / 筛选 / 简历路由 / 执行 / 卡点分诊
- `skill-distillation` —— 技能维护规范：渐进式披露、体积预算、反模式自检、开源去标识化

**引擎（`engine/`）**

- `cdp.js` —— 裸 CDP 客户端（页面级 WebSocket，绕开 `connectOverCDP` 在国产浏览器上卡死）
- `label-resolver.js` —— 按标签定位字段 + 全表审计（跨模板复用，不写死序号）
- `primitives.js` —— phoenix 控件原语
- `area-selector.js` —— 省市区区域选择器
- `yidun_solve.py` —— 易盾滑块缺口 NCC 定位

**文档与示例**

- `docs/captcha-recipes.md` —— 两类验证码的完整解法（几何参数 + 算法要点 + 题型参考）
- `docs/safety-and-ethics.md` —— 可做 / 不可做 / 需人工确认，以及去标识化清单
- `docs/architecture.md` —— 分层设计、三个关键设计决定、数据流、已知限制
- `examples/quickstart.md` —— 从零到跑通第一次投递的教程 + 常见问题
- `examples/audit-first.js`、`examples/fill-one-field.js` —— 最小可运行脚本

**模板**

- `templates/profile.example.yaml` —— 候选人配置模板（唯一权威源，含可信度标记与措辞硬规则）

**工程**

- GitHub Actions：自动构建并部署文档站到 GitHub Pages
- GitHub Actions：每个 PR / push 自动扫描个人信息（配合 `scripts/privacy-check.sh`）
- 标准仓库文件：`.gitattributes`、`.editorconfig`、`CODE_OF_CONDUCT.md`、`SECURITY.md`、
  Issue / PR 模板、`dependabot.yml`

### Security

- 仓库内**不含任何真实个人信息**：所有候选人字段抽为占位符并收敛到 `profile.yaml`（由 `.gitignore` 排除）
- 三类最易泄漏的内容已明确排除：投递流水、账号 / 岗位 ID、雇主名 + 时间 + 细节

### Notes

- 采用 Apache License 2.0，附加声明见 [`NOTICE`](./NOTICE)
- 明确不支持代做带《作答承诺》/ 监考 / 设备检测的在线测评，详见 [`docs/safety-and-ethics.md`](./docs/safety-and-ethics.md)
- 首次打 tag 后，把上面两个版本标题改为带比较链接的形式即可（`## [0.1.0] - 2026-09-19` + 文末 link 定义）
