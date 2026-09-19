# engine/ — 引擎层

Skill 描述「怎么做」，引擎提供「能跑的原语」。全部无个人信息，可直接复用。

```
cdp.js              裸 CDP 客户端（页面级 WebSocket）
label-resolver.js   按标签定位字段 + 全表审计（跨模板复用）
primitives.js       北森 phoenix 控件原语（文本 / 下拉 / 单选 / 日期 / 复选框）
area-selector.js    区域（省市区）选择器
yidun_solve.py      网易易盾滑块缺口定位（NCC 内部像素匹配）
```

## 依赖

- Node.js ≥ 18（使用全局 `WebSocket` / `fetch`）—— 建议 22+
- Python ≥ 3.9 + `Pillow`（仅易盾滑块图像处理需要）

```bash
pip install Pillow
```

## 最小可运行示例

```js
const { CDP } = require('./engine/cdp.js');
const P = require('./engine/primitives.js');
const R = require('./engine/label-resolver.js');

const log = (m) => console.log(m);

(async () => {
  // 1) 挂到已打开的申请表单页（URL 子串匹配）
  const c = await CDP.attach('zhiye.com/form');

  // 2) 让页面进入激活态：后台标签会让风控 SDK 不加载、提交按钮变 disabled
  await c.activate();
  await c.setViewport(1500, 5200);

  // 3) 先审计：数清有多少字段、哪些必填还没填
  const { items, gaps } = await R.audit(c, log);
  log(`items=${items} 缺口=${gaps.length}`);

  // 4) 按标签定位并填写 —— 不写死序号，换岗位也能用
  const t = await R.resolve(c, '到岗时间', 0, log);
  if (t) await P.pickSelect(c, t.i, '三个月内', log);

  const g = await R.resolve(c, 'GPA', 0, log);
  if (g) await P.setText(c, g.i, String(process.env.MY_GPA || ''), log);

  // 5) 收尾：绝不调 browser.close()
  c.disconnect();
  process.exit(0);
})();
```

## 跨平台使用

`cdp.js` 是平台无关的，Moka / hotjob / 实习僧 同样适用：

```js
const c = await CDP.attach('app.mokahr.com');
await c.activate();
await c.setViewport(1500, 6400);
await c.eval(`document.querySelector('input[placeholder="邮箱"]').focus()`);
await c.typeText('you@example.com');
```

`primitives.js` / `area-selector.js` / `label-resolver.js` 是针对**北森 phoenix 组件**写的；
其他平台的选择器不同，建议照抄它们的结构（`closeAll` → 定位 → 操作 → **回读校验**）另写一份。

## 注意事项

| 事项 | 说明 |
|---|---|
| **不要 `browser.close()`** | 这是接管用户真实浏览器的 CDP 连接，close 会关掉整个浏览器。收尾用 `c.disconnect(); process.exit(0)`；关标签页用 `CDP.closeTab(id)` |
| **不要用截图 clip** | 部分国产 Chromium 上 `Page.captureScreenshot` 的 `clip` 返回空白，只用全视口截图 |
| **日志要落盘** | `fs.appendFileSync`，不要只 `console.log`：stdout 重定向到文件是块缓冲，进程被 SIGTERM 会丢缓冲，造成「无输出」假象 |
| **端口** | 默认 `127.0.0.1:9222`，可用 `CDP_PORT` / `CDP_HOST` 环境变量覆盖 |
| **输入文本** | 只写中文标点；**禁用 `·`**（平台导出时会转义成 `&middot;`，HR 下载的 Word 里会乱码） |
