# 控件操作手册（北森 phoenix 组件）

对应实现：`engine/primitives.js`、`engine/area-selector.js`

## 0. 通用：先降噪再操作

面板会「串位」—— 打开 A 字段却弹出上一个字段的面板。每次操作前必须清场：

```js
await P.closeAll(c);   // Escape ×N，最多 4 次
await P.esc(c);
await sleep(400);
```

**绝不复用已打开的面板**。点开目标 select 后，用矩形是否贴近该字段来校验归属，否则会写到上一个字段。

> ⚠️ 不要用「点击页面顶部空白区域」关弹层 —— 在部分 Chromium 内核浏览器上会触发渲染进程卡死。

## 1. 输入框

| 场景 | 做法 |
|---|---|
| 多行文本 `textarea`（职责 / 项目描述 / 开放题） | 常规 `setText`（真实键盘事件） |
| 短输入框 `input.phoenix-input__input`，**账号级已预填同值** | **必须先 native setter 清空**再键入，否则新值会**追加**在旧值后面 |

```js
// 1) 聚焦并清空（触发 React onChange 收到空值）
const d = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
d.set.call(el, '');
el.dispatchEvent(new Event('input', { bubbles: true }));

// 2) Input.insertText 真实键入
//    （不要用 fill()：受控输入会「看着写进去、失焦还原」）
await c.typeText(val);

// 3) 派发 change 并回读 el.value 校验
```

- `Ctrl+A` / `Backspace` 对这类受控输入**无效**，别浪费轮次。
- 长文本要**分段插入**（每段 ~240 字符），一次性插太长会被吞。
- 输入文本**只用中文标点**，禁用 `·`。

## 2. 下拉（三类，先判型再操作）

用 `dump-options.js <idx>` 探查：它按「面板矩形与目标字段 x 邻近」过滤选项，
避免拿到上一个字段残留面板的选项。

| 类型 | 特征 | 操作 |
|---|---|---|
| **普通列表** `[class*=selectList] li` | 点开出现 li 列表 | 按 `li.innerText` **精确匹配**（`input.value` 与显示文本不一致，按 value 找会 MISS）→ 点 `li.querySelector('input')`。**坐标点击常常无效** |
| **可搜索多选** | 值渲染成 `.phoenix-select__tag` 列表，`calcEle` 为空 | `pickSelect(c, idx, [...], log, { multi: true })`。增量补选：只勾当前缺的项。**回读要读 `item.innerText`，不要读 `calcEle`** |
| **级联选择器** `.constant-main-selector-container`（民族、期望实习起止时间等） | 打开后出现 `已选 N/M` 计数 | 必须点选项行左侧 `.icon-container` 里的**单选图标**（点文字 / 整行无效）→ 再点面板内「确定」 |
| **区域选择器** `.area-selector-container`（当前居住地 / 期望面试地 / 实习地点 / 期望工作城市 / 生源地） | 弹层 `common-unmodeled-layer`，左侧搜索框 + 候选列表 | 用 `engine/area-selector.js`：搜索关键字 → 点 `.area-item-container` 的 `.icon-container` → 清空搜索 → 下一个 → **最后统一点「确定」** |

**⚠️ `pickSelect` 必须回读校验**：批量选值时偶发选成另一个选项
（实测：`学历` 被选成「中技（中专、技校、职高）」而不是「本科」）。
选完回读 `.phoenix-select__calcEle`，不符就用单字段脚本 `select-one.js <idx> <值>` 重选。

## 3. 日期控件（三种，打开后先判型）

```js
const months = [...document.querySelectorAll('.phoenix-calendar-month-panel-month')]
  .filter(e => e.getBoundingClientRect().width > 0);
const days = [...document.querySelectorAll('td.phoenix-calendar-cell')]
  .filter(e => e.getBoundingClientRect().width > 0);
// days.length → 日格模式；否则 months.length → 年月模式
```

### 3.1 日格模式
`td.phoenix-calendar-cell`（排除 `.last-month` / `.next-month`），
`cells[0].click()` + 内部 `div/a/span` 再 click。

### 3.2 年月面板（实践 / 项目时间）
只有 `a.phoenix-calendar-month-panel-month`（"1月"…"12月"）；
年份用 `.phoenix-calendar-month-panel-year-select-content` 读、
`.phoenix-calendar-month-panel-next-year-btn` / `prev-year-btn` 翻。

### 3.3 日期型 `.phoenix-select--editable`（**无日历格**）
用于「期望实习开始/结束时间」「获得时间」「获奖时间」。点开后弹 `.phoenix-calendar-panel`，
面板顶部有一个 `placeholder=请输入` 的 input：

1. `esc()` ×3 + 清场；
2. 点该 select 中心 → 等 1.3s → 确认 `.phoenix-calendar-panel` 存在；
3. 点面板里的 input → native setter 置 `''` + dispatch input；
4. `Input.insertText` 输入 `YYYY-MM-DD` → `pressEnter()`；
5. 回读 `.phoenix-select__calcEle` 校验。

实现：`engine/primitives.js#pickEditableDate`，命令行包装 `fill-editable-date.js <idx> <日期>`。

### 3.4 通用禁忌
- **「至今」与「结束时间」互斥联动**（实测）：结束时间初始为 `phoenix-select--disabled`（点不开，报 `NO_CAL`）；
  **勾「至今」后才变可编辑**；一旦取消勾选「至今」，已选日期被清空且重新 disabled。
  可用组合：**勾「至今」+ 结束时间填当月** → 必填缺口 0。
- 判断字段可操作性：`item.querySelector('input').disabled` 或类名 `.phoenix-select--disabled`。
- 月份面板反复点击会循环 月 → 年 → 十年 视图，**只点一次**目标 select。

## 4. 单选 / 复选

- 单选（性别 / 是否海外 / 禁入情形 / 司法考试）：`.phoenix-radio`，选中项带 `.phoenix-radio--checked`。
- 「至今」复选框：**`input.checked` 恒为 false**，真实状态在 `.phoenix-checkbox` 的 class 上（`--checked`）。
- 隐私协议复选框（`.phoenix-checkbox`，预览页最后一个）：
  **CDP 坐标点击无效**，必须循环 `input.click()` 直到 `input.checked === true`（最多 3 次）。
  实现：`engine/primitives.js#checkBox`。

## 5. 文件上传

```js
await c.setFiles("<js 表达式返回 input[type=file]>", [绝对路径]);
```

- 证件照：在 `.form-item` 内，直接 `setFiles`。
- 顶部「上传简历」独立拖拽区**不在** `.form-item` 内，`audit` 抓不到
  —— 这也正是它容易被误触发的原因，见 SKILL.md 的「不要重复上传简历」铁律。
