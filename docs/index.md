---
hide:
  - navigation
  - toc
---

# 校招网申自动化技能集

面向中国大陆校招 / 实习网申的 **AI Agent 技能集**：把「打开招聘门户 → 填表 → 过验证码 → 提交 → 核验」整条链路交给 Agent，并沉淀了大量平台级避坑经验。

**核心不是「脚本自动化」，而是「平台知识 + 控件操作手册 + 风控应对 + 事实一致性管理」。**

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://github.com/<your-github-username>/job-apply-skills/blob/main/LICENSE)
[![Skills](https://img.shields.io/badge/skills-7-blue.svg)](skills.md)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)](quickstart.md)
[![No Personal Data](https://img.shields.io/badge/personal%20data-none-success.svg)](safety-and-ethics.md)

---

## 它解决什么问题

国内校招网申（北森 / Moka / hotjob 等 SaaS 平台）表单字段多、控件怪、验证码频繁，重复劳动极大。本项目把踩过的坑固化成 **Agent 可加载的 Skill**，让 AI 助手能稳定地完成网申填写与投递，并在每一批投递后持续沉淀经验。

## 一览

<div class="grid cards" markdown>

-   :material-form-select: **7 个可加载 Skill**

    ---

    北森 zhiye.com / Moka / hotjob / 实习僧 四大平台 + 名额排序决策 + 总工作流 + 技能维护规范。

    [:octicons-arrow-right-24: 技能总览](skills.md)

-   :material-source-branch: **裸 CDP 引擎**

    ---

    绕开 Playwright 在国产浏览器上的 `connectOverCDP` 卡死问题，直连页面级 WebSocket。

    [:octicons-arrow-right-24: 架构说明](architecture.md)

-   :material-shield-check: **验证码闭环**

    ---

    极验九宫格选图 + 网易易盾滑块（NCC 模板匹配 + 拟人化拖动）均可稳定复现。

    [:octicons-arrow-right-24: 验证码解法](captcha-recipes.md)

-   :material-lock-outline: **零个人信息**

    ---

    仓库不含任何真实候选人数据，全部字段抽成占位配置；配套隐私自检脚本与红线清单。

    [:octicons-arrow-right-24: 安全与伦理](safety-and-ethics.md)

</div>

## 快速开始

```bash
# 1. 装好 Node（≥18）与 Python（≥3.9，仅验证码图像处理需要）
# 2. 把 skill 复制到宿主 Agent 的 skills 目录
cp -r skills/* ~/.workbuddy/skills/
# 3. 建立你自己的候选人档案（勿提交到 Git）
cp templates/profile.example.yaml profile.yaml
# 4. 启动带调试端口的浏览器，然后让 Agent 开工
```

[:octicons-arrow-right-24: 完整教程](quickstart.md)

---

本项目同时是一份**去标识化的开源示例**：所有「值」都从 skill 里抽走，收敛到 `templates/profile.example.yaml`，因此对任何人都可复用。欢迎 [在 GitHub 上浏览源码](https://github.com/<your-github-username>/job-apply-skills) 与提交 PR。
