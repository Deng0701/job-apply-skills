# 控件细节（antd v3）

## 1. 下拉

- click select → 选项在
  `.ant-select-dropdown:not(.ant-select-dropdown-hidden) li`
- 对 li 依次 dispatch `mousedown` / `mouseup` + `click`
  （单纯 click 在部分站点不触发选中）。
- 失焦后对照目标值逐项核对选中标签，排除占位符和搜索框输入。
- 值读取见 `01-editor-structure.md` 末节 —— **读 `.ant-select-selection-selected-value` 的 `innerText`，不是 `input.value`**。

## 2. 日期

- 输入框是 `readonly`，**点不开键盘输入**；点击弹出 `.ant-calendar` 面板。
- 导航：`.ant-calendar-next/prev-year-btn`、`.ant-calendar-next/prev-month-btn`。
- `clickDay` 时**必须排除** `last-month` / `next-month` 单元格，否则会点错月份的同号日期。
- **结束时间留空 = 显示「至今」** —— 需要「至今」时**不必填结束时间**。

## 3. 索引漂移（最容易踩的坑）

每次输入 / 重渲染后，**全局 input 索引全部失效**。
如果你在脚本里缓存了 `const inputs = document.querySelectorAll('input')`，
第二次用它就会指向完全不同的元素。

**解法：打标记 + 实时重查**

```js
// 打标记
await page.evaluate(() => {
  const el = document.querySelectorAll('input')[42];
  el.setAttribute('data-xf', 'target-1');
});

// 之后一律用标记重查，不要复用旧索引
await page.locator('input[data-xf="target-1"]').fill('...');
```

## 4. 省市级联

同一个 form-item 内有两个 `.ant-select`：

- `nth = 0` → 省
- `nth = 1` → 市

**选完省之后，市的选项才渲染** —— 不要试图先填市。

## 5. React 受控输入

只用真实键盘：

```
click → Ctrl+A → Delete → 逐字 type
```

原生 value setter + `dispatchEvent('input')` 对这套表单**不生效**
（表现是「看着写进去了，一失焦就还原」）。

## 6. 转义大坑：`·` 会在导出时变成 `&middot;`

平台存储时把 `·`(U+00B7) HTML 转义成 `&middot;`，
生成 Word 时**又不再反转义** → **HR 下载的 docx 里直接显示 `&middot;`**。

| | 字符 |
|---|---|
| ✅ 已实测安全 | `，` `：` `；` `（` `）` `【` `】` `「` `」` `、` |
| ❌ 禁用 | `·`（以及 `—` 等特殊符号） |

中文描述使用中文标点，邮箱、链接、数值和正式名称保留原格式。

## 7. 关键下拉的可选项（实测形态）

- **专业排名**：前5% / 前10% / 前20% / 前30% / 前50% / 前70% / 后30% / 无排名
  → ⚠️ **可能没有 25%** 这一档，按真实覆盖范围选。前 25% 可选前 30%，不能上调为前 20%。若区间定义不明，先核实。
- **到岗时间**：**只有相对时长**（一周…六个月 / 随时），**无具体月份**
  → 需要「某月到岗」时，选能覆盖该时间点的最近一档。
- **英语成绩**：未通过 / 通过 / 优秀
  → 按证书和本页分档标准选择。只有分数且缺少等级映射时需核实。

> 各公司站点的选项文案会微调，**每次先 dump 一遍**再选。
