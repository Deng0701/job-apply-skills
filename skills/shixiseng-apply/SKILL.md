---
name: shixiseng-apply
description: 通过浏览器 CDP 自动化操作实习僧（shixiseng.com）在线简历编辑与页面结构。含环境启动、Element-UI 区块定位、日期格式限制、字符上限静默失败、保存验证。触发词：实习僧、在线简历、shixiseng、Element-UI 表单。
license: Apache-2.0
---

# 实习僧 × 浏览器 CDP 自动化

> **候选人固定值一律读 `profile.yaml`**（唯一权威源）。
>
> ⚠️ **平台定位**：本项目把实习僧**只用于岗位线索搜集**，
> 不在该平台直接投递（避免同一岗位多平台重复投递、也便于统一投递渠道口径）。
> 若你的策略不同，请自行调整，并注意 §安全边界。

## 环境启动

1. 启动浏览器（必须去掉 `--headless` 才有用户可见窗口，登录态才可复用）：

```bash
"<浏览器可执行文件>" \
  --remote-debugging-port=9222 \
  --user-data-dir="<独立 Profile 目录>" \
  --no-sandbox --start-maximized "<目标URL>"
```

- 独立 Profile 持久化登录态，重启后一般无需重新登录。
- 验证：`curl http://127.0.0.1:9222/json/version`
  （UA 里含 `HeadlessChrome` 说明起错了模式）。
- 杀进程：`MSYS_NO_PATHCONV=1 taskkill /F /IM <进程名>`（Git Bash 必须加前缀）。

2. Node 驱动：设 `NODE_PATH` 指向托管依赖目录，
   `chromium.connectOverCDP('http://127.0.0.1:9222')`；
   或直接用 `engine/cdp.js`（更稳，见 README）。

3. **脚本结尾直接 `process.exit(0)`，绝不调 `browser.close()`**（对可见浏览器会挂死）。

## 在线简历编辑

页面形态：Element-UI 内联面板。输入框 `.el-input__inner`，文本域 `.el-textarea__inner`。

- **区块定位**：从「添加」按钮向上爬祖先（≤10 层），按 `innerText.startsWith(区块名)` 匹配。
  ⚠️ 禁止用「header 下方最近的添加按钮」这类几何法
  —— 大窗口下会命中左侧导航，点错区块。
- **已有条目编辑**：hover 条目文本 → 出现 `.operation-wrap`（含 删除 / 编辑）→ 点「编辑」。
- **日期**：只认横杠格式 `YYYY-MM`。点击输入框 → Ctrl+A → 键盘键入 → Enter。
  斜杠格式**静默失败**（只显示红框）。日历面板是月选择器，也可直接点月份单元格。
- **字符限制**：技能 / 项目名称等字段限 60 字符。
  超长时 `fill()` 不报错、保存被**静默拦截**，错误只出现在 `.el-form-item__error`。
  **保存前必须主动检查该元素。**
- **保存验证**：点保存后等 2.5s，重新读 `body.innerText` 确认新内容存在；
  必要时整页 reload 后再验。
- 侧栏「完成率」有缓存，**不代表实时状态**。

## 安全边界

- 不代注册、不绕过登录 / 验证码（腾讯滑块出现时**交给用户处理**）。
- 最终提交按钮（如「确认投递」）点击前**必须等用户明确确认**。
- 简历内容一律来自 `profile.yaml`，不得编造。

## 可复用脚本

| 脚本 | 用途 |
|---|---|
| `inspect-page.js` | 读页面状态与区块结构 |
| `resume-blocks.js` | 区块映射 + 添加条目 |
| `resume-summary.js` | hover 编辑「个人总结」类长文本 |
| `form-debug.js` | 表单调错范式（逐字段回读 + 错误元素检查） |
