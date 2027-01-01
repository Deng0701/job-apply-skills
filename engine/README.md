# engine/ — 引擎层

Skill 描述「怎么做」，引擎提供「能跑的原语」。全部无个人信息，可直接复用。

```
cdp.js              裸 CDP 客户端（页面级 WebSocket）
label-resolver.js   按标签定位字段 + 全表审计（跨模板复用）
primitives.js       北森 phoenix 控件原语（文本 / 下拉 / 单选 / 日期 / 复选框）
area-selector.js    区域（省市区）选择器
yidun_solve.py      网易易盾滑块缺口定位（NCC 内部像素匹配）
```

## 本地接入

Node.js 示例使用全局 WebSocket 和 fetch，建议 Node.js 22+。从仓库根目录按[快速开始](../docs/quickstart.md)配置本地浏览器，运行只读检查。普通网页浏览无需运行引擎。

```bash
node examples/audit-first.js "zhiye.com/form"
```

- `CDP.attach(match)` 优先按页面 ID 精确匹配，其次按唯一 URL 片段定位。多页命中时停止。用 `try/finally` 在结束时执行 `client.disconnect()`。
- `audit(client)` 返回同一次扫描的字段和缺口。不要把包含答案的原始对象写入公开日志。注意生源地、籍贯、户籍类型和地址各自独立，到岗时间与实习时间分别核对。
- `primitives.js`、`area-selector.js` 和 `label-resolver.js` 针对北森控件。其他平台按各自 Skill 定位。下拉与单选使用完整选项文案，多选保留已有选择。
- 单字段脚本会写入实际表单，缺少参数或字段不唯一时停止。核验当前值后仍需核对保存状态。

## 离线回归

在仓库根目录运行 `node --test scripts/regression.test.js`。测试使用模拟页面和连接，不需要登录或启动浏览器。

## 注意事项

| 事项 | 说明 |
|---|---|
| **不要 `browser.close()`** | 这是接管用户真实浏览器的 CDP 连接，close 会关掉整个浏览器。收尾用 `c.disconnect(); process.exit(0)`；关标签页用 `CDP.closeTab(id)` |
| **不要用截图 clip** | 部分国产 Chromium 上 `Page.captureScreenshot` 的 `clip` 返回空白，只用全视口截图 |
| 日志 | 仅保留脱敏的错误类型和字段缺口，勿记录答案和会话信息 |
| **端口** | 默认 `127.0.0.1:9222`，可用 `CDP_PORT` / `CDP_HOST` 环境变量覆盖 |
| 输入文本 | 自由文本避免 `·`，邮箱、链接和正式名称保持原样 |
