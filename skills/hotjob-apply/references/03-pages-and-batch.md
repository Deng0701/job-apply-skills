# 跨公司站点 · 批量选岗 · 官网入口

## 1. 跨公司站点

- **同一 hotjob 账号跨 SU 站点通用**，但**登录态按站点独立** —— 换公司要重新登录一次。
- 简历模板跨站点共享，**无需重填**。
- 入口域名模式：`cms.hotjob.cn` 常 302 到
  `wecruit.hotjob.cn/<SU>/pb/index.html#/`。
- 列表页是 SPA 无 href，点击 `.pos-name` 行**新开标签**
  `posDetail.html?postId=…&postType=intern`；
  用「点击前 URL 快照差集」或 `window.open` 钩子捕获新标签。

## 2. 批量选岗（推荐打法）

### 2.1 用 `window.open` 钩子拿 postId（比 URL 快照差集更稳）

列表页先注入：

```js
window.__captured = [];
window.open = function (u) { window.__captured.push(u); return null; };
```

再 JS 点击 `.pos-name`。
（synthetic click 开新标签常被弹窗拦截，**钩子能 100% 捕获 URL**。）
然后从捕获的 `posDetail.html?postId=<id>&postType=intern` 提取 `postId`。

### 2.2 URL 参数分页

列表分页是 `interns.html?currentPage=N`，
**直接 `location.href` 导航**，不要去找分页按钮。

### 2.3 一条龙批量扫描

单个脚本循环：

```
导航列表页 → 注入钩子 → 逐行点击捕获 postId
          → 逐个打开 posDetail → 抓 body 文本 → 存 JSON
```

全程不靠新标签，**token 与时间最省**
（实测 60 个岗位约 5 分钟扫完）。

### 2.4 学历批量判定

详情文本**前 400 字**匹配：

```
硕士及以上|硕士在读|硕士研究生|博士|研究生在读|在校研究生
```

⚠️ 注意「**在校研究生**」「**在读研究生**」也**包含硕士要求**（本科生不可投），
正则务必带上这两个词 —— 漏了会导致整批误判为「可投」。

### 2.5 同 tab 重定向陷阱

主站 SU 标签页点「实习生招聘」栏目会 **302 到实习专用 SU 站**（SU 段变化），
旧 URL 再 `attach` 会报 `target not found`。

→ **每个脚本开头先 `attach(当前存活页面的特征串)`，并主动导航到目标 URL**，
不要依赖上一次的 URL。

## 3. 官网门户地图（形态归纳）

| 形态 | 特征 | 处理 |
|---|---|---|
| **北森 `zhiye.com`** | 列表 + 详情 `jobAdId`；登录常需扫码 | 用 `skills/beisen-apply` |
| **hotjob 单站** | `cms.hotjob.cn` → 302 到 `wecruit.hotjob.cn/<SU>` | 本节打法 |
| **hotjob 双站** | 校招主站 + 实习专用站（SU 段不同） | 注意 §2.5 的重定向陷阱 |
| **官网邮件投递** | 只给一个邮箱 / 表单页 | 脚本化程度低，**优先级放后** |

**通用提醒**：

- 域名猜测不可靠 —— **先用搜索引擎确认真实地址**再访问。
- **学历门槛藏在详情页头部行**（如「某市 2026-06-04 更新 本科及以上 0年」），**投前必查**。
- 岗位详情页按钮对匿名访客恒为「申请职位」，**无法用它区分已投 / 未投**
  —— 状态一律以投递记录页为准。
