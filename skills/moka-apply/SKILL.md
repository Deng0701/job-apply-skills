---
name: moka-apply
description: Moka 校园招聘平台（app.mokahr.com）网申表单填写 + 网易易盾滑块验证码破解 + 投递核验的全自动流程。含表单结构定位、跨岗位档案预填规律、简历上传触发重解析的坑、sd-Checkbox 勾选、易盾缺口 NCC 定位与拟人化拖动。触发词：Moka、mokahr、campus-recruitment、易盾滑块、yidun、拖动滑块填充拼图。
license: Apache-2.0
---

# Moka 校招平台（app.mokahr.com）网申投递

> **候选人固定值一律读 `profile.yaml`**（唯一权威源）。
> 平台无关的通用铁律（简历不要重复上传、中文标点禁用 `·`、投递后必须核验、不代做带作答承诺的测评）见 skill `beisen-apply` 的 §4。
> Skill 维护规范（体积上限、渐进式披露、反模式自检）见 skill `skill-distillation`。

入口形态：`https://app.mokahr.com/campus-recruitment/{org}/{id}#/jobs`。
不同公司只需换 `{org}/{id}` 与 `jobId`。

技术栈：React 16 + SD 设计系统（`sd-*` 类名）。
所有操作走**浏览器 CDP 远程调试**（默认端口 9222），依赖 `engine/cdp.js`。

## 0. 环境铁律（违反则静默失败）

1. **页面必须处于激活态**，否则风控 SDK 不加载、提交按钮 `disabled=true` 且点它零网络请求：
   ```js
   await c.activate();   // Page.setWebLifecycleState + Emulation.setFocusEmulationEnabled + Page.bringToFront
   ```
2. **绝不调用 `browser.close()`**（会关掉用户整个浏览器）。用 `CDP.closeTab(tabId)` 关单个标签页。
3. 视口仿真：`Emulation.setDeviceMetricsOverride({ width: 1500, height: 5200~6400, deviceScaleFactor: 1 })`。
   高度要**大于表单总高**，否则底部按钮点不到。
4. 输入一律用**真实键盘事件**（`Input.dispatchKeyEvent` 逐字符）/ `Input.insertText`；
   native value setter 对 React 受控组件会「假成功」。
   清空用 `Ctrl+A`（`modifiers: 2`）+ `Backspace`。
5. `Page.captureScreenshot` 的 `clip` 在部分国产浏览器上返回空白，只能用全视口截图。

## 1. 打开申请页

```js
const t = await (await fetch(`http://127.0.0.1:9222/json/new?${encodeURIComponent(
  `https://app.mokahr.com/campus-recruitment/${ORG}/${ID}#/job/${JOB_ID}`)}`,
  { method: 'PUT' })).json();
await sleep(9000);   // SPA 首次渲染慢，务必等
```

进入详情页后点「申请职位」按钮 → 跳到 `#/job/{id}/apply?applyFormId=...`。
`applyFormId` 在同一租户内是**同一个**，说明是共用表单模板。

## 2. 字段定位模式

表单每个字段是一个 `[class*="apply-field"]` 容器；
嵌套容器（如「起止时间」包住公司类型 / 公司名称）需要去重：

```js
const BOX = (label, occ) => `(() => {
  const txt = e => (e.innerText || '').replace(/\s+/g, ' ').trim();
  const isM = el => txt(el).startsWith(${JSON.stringify(label)}) && el.querySelector('input,textarea');
  let all = [...document.querySelectorAll('[class*="apply-field"]')].filter(isM);
  all = all.filter(el => {
    let p = el.parentElement;
    while (p) {
      if (p.matches && p.matches('[class*="apply-field"]') && isM(p)) return false;
      p = p.parentElement;
    }
    return true;
  });
  return all[${occ || 0}] || null;
})()`;
```

**标签是纯文本时用 `innerText`，值必须读 `input.value`**
—— `innerText` 不包含输入框的值，这是最容易误判的地方。

「必填项未填写」是校验文案，出现在 `innerText` 里；
错误清零判据 = `(document.body.innerText.match(/必填项未填写/g) || []).length === 0`。

## 3. 跨岗位档案预填规律（重要）

同一租户投第 2、3 个岗位时，Moka 会从**账号档案**带入大部分字段：
姓名 / 性别 / 年龄 / 手机 / 证件 / 户籍 / 毕业时间 / 可实习时段 / 教育背景 / 实习经历 / 英语成绩 / 技能 / 声明，
**简历文件也会自动附带**（页面上显示文件名）。

但以下**每次都要手填**：
- **邮箱**（`input[placeholder="邮箱"]`）—— 始终为空
- **意向工作城市**（`input[placeholder="选择意向工作城市"]`）—— 始终为空，
  用输入过滤 + 点选项方式选
- **《隐私协议》授权复选框** —— 始终未勾选

### ⚠️ 简历上传的坑（务必避免重复上传）

向 `input#resumeKey` `setFiles` 上传简历会触发「自动解析、填充申请表信息」，
实测会**清空**：学习形式、教育状态、学院名称、就读时间终点、绩点、
两段实习的「公司类型 / 所在行业」，
并把简历里的项目经历**塞成一行假实习**（`公司名称 = 项目名`）—— 这是数据污染，必须删掉。

**结论：如果页面上简历已随档案带入（有文件名显示），不要再上传。**
若必须上传，上传后要逐项复核并补回上述字段。

## 4. 逐项修复操作

- **下拉 / 内联 select**：点开 → Ctrl+A 清空 → 逐字输入目标文本触发过滤 →
  点匹配的 `[class*="option-label"] / [class*="Menu-container"] / [class*="common-item"]`；
  找不到就按 Enter。
- **文本框**：点 → Ctrl+A → Backspace → 逐字输入 → blur 提交（`document.activeElement.blur()`）。
- **删除多余行**：删除按钮默认 `display:none`（hover 才显示）→
  先 `row.closest('[class*="apply-fields"]')` 找到行容器 →
  把按钮祖先链上 `display:none` 的强制改成 `block !important` →
  再用**坐标真实点击**「删除本条」（JS `click()` 无效）。
- **复选框（sd-Checkbox，`opacity:0; position:absolute`）**：
  CDP 点坐标**无效**，必须用原生
  `document.querySelectorAll('input[type=checkbox]')[i].click()`。勾选后回读 `cb.checked` 确认。
- **标点**：中文文本一律全角括号。解析流程会把 `（X）` 改成 `(X)`，需改回。

## 5. 中文标点硬规则

输入框文本只用中文标点；**禁用 `·`**（平台会转义成 `&middot;`，HR 下载的 Word 里乱码）。

## 6. 提交 → 网易易盾滑块

点「预览并提交」进入预览页 → 点「确认提交」→ 弹出 `.yidun_popup`。

### 6.1 破解前置：禁用全屏遮罩
`.yidun_cover-frame` 是全屏遮罩且 `pointer-events:auto`，
会**拦截所有真实鼠标事件**（表现为滑块 left 恒为 0）：

```js
document.querySelectorAll('.yidun_cover-frame, .yidun_popup__mask')
  .forEach(e => e.style.setProperty('pointer-events', 'none', 'important'));
```

### 6.2 缺口定位（NCC 内部像素匹配）

```bash
curl -o bg.jpg    "$(取 .yidun_bg-img 的 src)"
curl -o piece.png "$(取 .yidun_jigsaw 的 src)"
python engine/yidun_solve.py bg.jpg piece.png
# → BEST x=186 y=32 ncc=0.9934 pl=3 pt=32 pw=87 ph=86 BW=480 BH=240
```

算法要点（实现见 `engine/yidun_solve.py`）：
- 拼图 `.yidun_jigsaw` 自然尺寸约 91×240（竖条），真实拼图在 alpha bbox 内（约 87×87，偏移 `pl`/`pt`）。
- **对 alpha 掩膜腐蚀 7px**，只用内部像素 —— 边缘白色高光会毁掉匹配。
- 用 **NCC（归一化互相关）** 两阶段搜索（先粗扫 y0，再精扫 x0）。
  命中时 ncc ≈ 0.99，噪声约 0.5，**峰非常尖锐（±1px 就掉到 0.92）**，所以必须整数精确。
- ⚠️ **不要用「线性拟合残差最小」**：会被山体阴影之类的平坦区骗到错误位置。

### 6.3 坐标换算

```js
const scale = bgDisplayWidth / bgNaturalWidth;   // 常见 335 / 480 ≈ 0.6979
const TARGET_JIG = (best_x - pl) * scale;        // jigsaw 目标 style.left（CSS px）
```

### 6.4 拖动：探针 + 迭代逼近（拟人化）

滑块与拼图的位移比**不是 1:1**，也不要用固定值猜。做法：
1. `mousePressed` 按住滑块中心。
2. 探针移动 60px，读 `parseFloat(jigsaw.style.left)` → 实测 `r = Δjigsaw / 60`（实测过 **0.80**）。
3. **保持按住**，循环：`err = TARGET_JIG - 当前 jigsaw`，移动 `err / r`；
   用 `ease-out` 分 4~14 段 + y 轴 ±0.8px 抖动；每次移动后停 750ms 再回读修正。
   误差 < 1.2px 即停。
4. `mouseReleased`。

### 6.5 成功判据

释放后等 6s：页面出现 **`成功 已成功提交申请，请静待佳音！`**，
且**新建一个标签页** `#/job/{jobId}/campus_apply/thanks?jobId=...`。
这才是 Moka 的官方成功页；弹窗「已投递」之类的文案**不算**。

## 7. 投递后核验

打开 `http://127.0.0.1:9222/json/list`，检查是否存在
`#/job/{jobId}/campus_apply/thanks?jobId={jobId}` 标签页 —— 每个成功提交都会留下一个。

> 该门户**没有**公开的「我的投递」页（`#/applications`、`#/my-apply` 等路径都回落到首页）；
> 岗位详情页按钮对匿名访客恒为「申请职位」，无法区分已投未投 —— 别用这两种方式核验。

## 8. 脚本清单

| 脚本 | 用途 |
|---|---|
| `engine/cdp.js` | CDP 客户端（attach / send / eval / clickAt / setFiles / screenshotViewport / activate） |
| `engine/yidun_solve.py` | 易盾缺口 NCC 解算，`python yidun_solve.py <bg> <piece>` |
| `moka-fill.js` | 全新标签页全流程填写模板 |
| `moka-fix.js` | 处理简历解析后遗症（删假行、补字段、修标点、勾复选框） |
| `moka-submit.js` | 一键：确认提交 → 取图 → 解算 → 迭代拖动 → 释放 → 核验（最佳模板） |

## 9. 常见失败与根因

| 现象 | 根因 |
|---|---|
| 提交按钮点了没反应、零请求 | 页面隐藏态 → 风控 SDK 未加载（见 §0.1） |
| 滑块 left 恒为 0px | `.yidun_cover-frame` 遮罩拦截鼠标事件（见 §6.1） |
| 缺口定位到明显错误的位置 | 用了线性拟合残差，或没腐蚀掉拼图边缘（见 §6.2） |
| 拖到位但验证失败 | 比例用了固定值；应探针实测 + 按住迭代（见 §6.4） |
| 复选框勾不上 | 用了坐标点击；应 `cb.click()` |
| 教育 / 实习字段莫名清空 | 重复上传简历触发解析（见 §3） |
