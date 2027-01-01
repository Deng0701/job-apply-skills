/**
 * primitives.js — 北森 phoenix 组件操作原语
 *
 * 覆盖：文本输入 / 下拉（普通 · 多选 · 级联 · 区域）/ 单选复选 / 日期（三种形态）。
 * 所有函数都以 `.form-item` 的**序号 idx** 定位字段，并统一做「先清场 → 再操作 → 回读校验」。
 *
 * 依赖：./cdp.js 提供的 CDP 实例。
 * 用法：const P = require('./primitives.js');
 *       const v = await P.pickSelect(cdp, 12, '三个月内', log);
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─────────────────────────────────────────────
// 基础动作
// ─────────────────────────────────────────────

async function mc(c, x, y) {
  await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
  await sleep(110);
  await c.send('Input.dispatchMouseEvent', {
    type: 'mousePressed', x, y, button: 'left', clickCount: 1, buttons: 1,
  });
  await sleep(90);
  await c.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', x, y, button: 'left', clickCount: 1, buttons: 0,
  });
  await sleep(150);
}

async function esc(c) {
  await c.send('Input.dispatchKeyEvent', {
    type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27,
  });
  await c.send('Input.dispatchKeyEvent', {
    type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27,
  });
  await sleep(400);
}

/**
 * 关闭所有遗留弹层（下拉列表 / 日历 / 区域选择器）。
 *
 * ⚠️ 不要用「点击页面顶部空白」来关弹层 —— 在部分 Chromium 内核浏览器上
 *    会触发渲染进程卡死。只用 Escape，最多 4 次；关不掉就交给下一个字段的点击自然关闭。
 */
async function closeAll(c) {
  const cnt = () =>
    c.eval(`(() => {
      let n = 0;
      document.querySelectorAll('[class*="phoenix-selectList"], .phoenix-calendar, .area-selector-container')
        .forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) n++; });
      return n;
    })()`);
  for (let i = 0; i < 4; i++) {
    if (!(await cnt())) return true;
    await esc(c);
    await sleep(350);
  }
  return (await cnt()) === 0;
}

/** 读取某字段当前值（跨控件类型归一化） */
const valOf = (c, idx) =>
  c.eval(`(() => {
    const it = document.querySelectorAll('.form-item')[${idx}];
    if (!it) return '(no-item)';
    const ce   = it.querySelector('.phoenix-select__calcEle');
    const tags = [...it.querySelectorAll('.phoenix-select__tag')].map(e => (e.innerText || '').trim()).filter(Boolean);
    const chk  = it.querySelector('.phoenix-radio--checked, .phoenix-checkbox--checked');
    const inp  = it.querySelector('input.phoenix-input__input');
    const ta   = it.querySelector('textarea');
    if (tags.length) return tags.join(',');
    if (ce && ce.innerText.trim()) return ce.innerText.trim();
    if (chk) return '[chk]' + (chk.innerText || '').trim();
    if (ta && ta.value) return '[ta]' + ta.value.slice(0, 50);
    if (inp && inp.value) return inp.value;
    return '(empty)';
  })()`);

// ─────────────────────────────────────────────
// 下拉
// ─────────────────────────────────────────────

// 旧面板关闭后读取可见选项，兼容复用列表节点的控件。
const NEW_OPTS = `(() => {
  const out = [];
  document.querySelectorAll('[class*="phoenix-selectList"] li').forEach(li => {
    const t = (li.innerText || '').trim();
    const rc = li.getBoundingClientRect();
    if (t && rc.width > 0 && rc.height > 0) {
      out.push({ t, x: Math.round(rc.x + rc.width / 2), y: Math.round(rc.y + rc.height / 2) });
    }
  });
  return JSON.stringify(out);
})()`;

/**
 * 选下拉。支持单选与多选（opts.multi）。
 *
 * 关键经验：
 *  1. 面板会「串位」——打开 A 却弹出上一个字段的面板。所以每次先 closeAll，再核对唯一可见选项。
 *  2. 选项匹配必须用 **li.innerText**（显示文本）而不是 input.value —— 二者常常不一致。
 *  3. 点击选项要用**坐标真实点击**；但多选场景下对 li 内 input 调 .click() 才有效。
 *  4. 选完**必须回读校验**：批量选值时偶发选成相邻选项。
 */
async function pickSelect(c, idx, want, log, opts = {}) {
  const multi = !!opts.multi;
  const wants = Array.isArray(want) ? want : [want];

  for (let attempt = 1; attempt <= 3; attempt++) {
    if (!(await closeAll(c))) return 'FAILED';

    const open = await c.eval(`(() => {
      const it = document.querySelectorAll('.form-item')[${idx}];
      if (!it) return 'NO_ITEM';
      const s = it.querySelector('.phoenix-select');
      if (!s) return 'NO_SEL';
      s.scrollIntoView({ block: 'center' });
      const rc = s.getBoundingClientRect();
      return JSON.stringify({ x: Math.round(rc.x + rc.width / 2), y: Math.round(rc.y + rc.height / 2) });
    })()`);
    if (String(open).startsWith('NO_')) {
      log && log(`  [${idx}] ${open}`);
      return open;
    }
    const o = JSON.parse(open);
    await mc(c, o.x, o.y);

    let items = [];
    for (let k = 0; k < 12; k++) {
      await sleep(400);
      items = JSON.parse(await c.eval(NEW_OPTS));
      if (items.length) break;
    }
    if (!items.length) {
      log && log(`  [${idx}] attempt${attempt}: 面板空`);
      continue;
    }

    // ---------- 多选 ----------
    if (multi) {
      const selected = (await valOf(c, idx)).split(',');
      const pending = [...new Set(wants)].filter(value => !selected.includes(value));
      if (pending.some(value => items.filter(item => item.t === value).length !== 1)) {
        await closeAll(c);
        return 'FAILED';
      }
      for (const value of pending) {
        const result = await c.eval(`(() => {
          const hits = [...document.querySelectorAll('[class*="phoenix-selectList"] li')]
            .filter(li => li.getClientRects().length && li.innerText.trim() === ${JSON.stringify(value)});
          if (hits.length !== 1) return false;
          const checkbox = hits[0].querySelector('input[type=checkbox]');
          if (checkbox?.disabled) return false;
          if (!checkbox?.checked) (checkbox || hits[0]).click();
          return true;
        })()`);
        if (!result) {
          await closeAll(c);
          return 'FAILED';
        }
        await sleep(500);
      }
      // 只允许当前下拉面板内的确认按钮，不能误点页面上的「确认投递」。
      const result = await c.eval(`(() => {
        const panels = [...document.querySelectorAll('[class*="phoenix-selectList"]')]
          .filter(panel => panel.getClientRects().length && panel.querySelector('li'));
        const buttons = new Set();
        for (const panel of panels) {
          for (const el of panel.querySelectorAll('button, .phoenix-button__content')) {
            if (el.getClientRects().length && /^(确定|确认)$/.test(el.innerText.trim())) {
              buttons.add(el.closest('button') || el);
            }
          }
        }
        if (buttons.size > 1) return 'AMBIGUOUS';
        if (!buttons.size) return 'NONE';
        const [button] = buttons;
        button.click();
        return 'OK';
      })()`);
      if (result !== 'OK') await closeAll(c);
      if (result === 'AMBIGUOUS') return 'FAILED';
      await sleep(500);
      const cur0 = await valOf(c, idx);
      const actual = cur0.split(',');
      return wants.every(value => actual.includes(value)) ? cur0 : 'FAILED';
    }

    // ---------- 单选 ----------
    let clicked = 0;
    for (const w of wants) {
      const matches = items.filter(item => item.t === w);
      const hit = matches.length === 1 && matches[0];
      if (!hit) {
        log && log(`  [${idx}] 无"${w}"，本面板选项=${items.map((x) => x.t).join('/')}`);
        continue;
      }
      await mc(c, hit.x, hit.y);
      await sleep(900);
      clicked++;
      break;
    }
    const cur = await valOf(c, idx);
    log && log(`  [${idx}] attempt${attempt} clicked=${clicked} => ${cur}`);
    if (!clicked) {
      await closeAll(c);
      return 'FAILED';
    }
    if (wants.includes(cur)) return cur;
    return 'FAILED';
  }
  return 'FAILED';
}

// ─────────────────────────────────────────────
// 单选 radio
// ─────────────────────────────────────────────

async function pickRadio(c, idx, want, log) {
  await closeAll(c);
  const g = await c.eval(`(() => {
    const it = document.querySelectorAll('.form-item')[${idx}];
    if (!it) return 'NO_ITEM';
    const rs = [...it.querySelectorAll('.phoenix-radio')];
    if (!rs.length) return 'NO_RADIO';
    it.scrollIntoView({ block: 'center' });
    const matches = rs.filter(r => r.getClientRects().length && r.innerText.trim() === ${JSON.stringify(want)});
    const hit = matches.length === 1 && matches[0];
    if (!hit) return 'NO_MATCH:' + rs.map(r => (r.innerText || '').trim()).join('/');
    const rc = hit.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(rc.x + rc.width / 2), y: Math.round(rc.y + rc.height / 2) });
  })()`);
  if (String(g).startsWith('NO_')) {
    log && log(`  [${idx}] ${g}`);
    return g;
  }
  const q = JSON.parse(g);
  await mc(c, q.x, q.y);
  await sleep(600);

  let cur = await valOf(c, idx);
  if (cur !== '[chk]' + want) {
    // 退化为 JS click（部分 radio 的点击被遮罩拦截）
    const r = await c.eval(`(() => {
      const it = document.querySelectorAll('.form-item')[${idx}];
      const rs = [...it.querySelectorAll('.phoenix-radio')];
      const matches = rs.filter(r => r.getClientRects().length && r.innerText.trim() === ${JSON.stringify(want)});
      const hit = matches.length === 1 && matches[0];
      if (!hit) return 'MISS';
      const inp = hit.querySelector('input');
      if (inp) inp.click(); else hit.click();
      return 'OK';
    })()`);
    log && log(`  [${idx}] radio jsclick -> ${r}`);
    await sleep(600);
    cur = await valOf(c, idx);
  }
  log && log(`  [${idx}] radio => ${cur}`);
  return cur === '[chk]' + want ? cur : 'FAILED';
}

// ─────────────────────────────────────────────
// 文本输入
// ─────────────────────────────────────────────

/**
 * 写文本。
 *
 * ⚠️ 账号级档案预填过的受控 input：Ctrl+A / Backspace 无效，且直接设值会**追加**在旧值后面。
 *    这里统一走「定位 → 聚焦 → Ctrl+A → Backspace → 分段 insertText → 派发 input/change」。
 * ⚠️ 长文本要分段插入（默认每段 240 字符），一次性插太长会被吞。
 */
async function setText(c, idx, text, log, opts = {}) {
  await closeAll(c);
  const kind = await c.eval(`(() => {
    const it = document.querySelectorAll('.form-item')[${idx}];
    if (!it) return 'NO_ITEM';
    it.scrollIntoView({ block: 'center' });
    return it.querySelector('textarea') ? 'TEXTAREA'
         : (it.querySelector('input.phoenix-input__input') ? 'INPUT' : 'NONE');
  })()`);
  if (kind === 'NO_ITEM' || kind === 'NONE') {
    log && log(`  [${idx}] ${kind}`);
    return kind;
  }
  const sel = kind === 'TEXTAREA' ? 'textarea' : 'input.phoenix-input__input';

  const g = JSON.parse(await c.eval(`(() => {
    const it = document.querySelectorAll('.form-item')[${idx}];
    const e = it.querySelector('${sel}');
    e.focus();
    const rc = e.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(rc.x + rc.width / 2), y: Math.round(rc.y + Math.min(rc.height, 20) / 2) });
  })()`));
  await mc(c, g.x, g.y);
  await sleep(250);
  await c.eval(`document.querySelectorAll('.form-item')[${idx}].querySelector('${sel}').focus()`);
  await sleep(200);

  // 确认焦点后再清空，防止快捷键作用到其他控件。
  const focused = await c.eval(`document.activeElement === document.querySelectorAll('.form-item')[${idx}].querySelector('${sel}')`);
  if (!focused) return 'FAILED';
  await c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
  await sleep(120);
  await c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  await sleep(200);
  const cleared = await c.eval(`(() => {
    const input = document.querySelectorAll('.form-item')[${idx}].querySelector('${sel}');
    return document.activeElement === input && input.value === '';
  })()`);
  if (!cleared) return 'FAILED';

  const chunkSize = Number.isInteger(opts.chunk) && opts.chunk > 0 ? opts.chunk : 240;
  for (let i = 0; i < text.length; i += chunkSize) {
    await c.send('Input.insertText', { text: text.slice(i, i + chunkSize) });
    await sleep(180);
  }
  await sleep(500);

  await c.eval(`(() => {
    const e = document.querySelectorAll('.form-item')[${idx}].querySelector('${sel}');
    e.dispatchEvent(new Event('input',  { bubbles: true }));
    e.dispatchEvent(new Event('change', { bubbles: true }));
    e.blur();
    return 1;
  })()`);
  await sleep(300);
  const cur = await c.eval(`document.querySelectorAll('.form-item')[${idx}].querySelector('${sel}').value`);
  log && log(`  [${idx}] text(${kind}) len=${cur.length}`);
  return cur === text ? cur : 'FAILED';
}

// ─────────────────────────────────────────────
// 日期（三种形态）
// ─────────────────────────────────────────────

/**
 * 日选择器：点开日历 → 翻到目标年月 → 点日格。
 *
 * 三条关键：
 *  1. 绝不复用已打开的日历（会写到上一个字段）——每次都点目标字段并用**矩形归属**校验。
 *  2. 日格要 JS click 到 td.phoenix-calendar-cell，并排除上月/下月格。
 *  3. 年月用 prev/next 按钮翻页，比在面板里选年月更稳。
 */
async function pickDate(c, idx, y, m, d, log) {
  const nCal = () => c.eval(`document.querySelectorAll('.phoenix-calendar').length`);
  const own = () => c.eval(`(() => {
    const cal = document.querySelector('.phoenix-calendar');
    if (!cal) return 'NOCAL';
    const it = document.querySelectorAll('.form-item')[${idx}];
    const s = it && it.querySelector('.phoenix-select');
    if (!s) return 'NOSEL';
    const cr = cal.getBoundingClientRect(), sr = s.getBoundingClientRect();
    return (Math.abs(cr.x - sr.x) < 200 && (cr.y - sr.y) > -25 && (cr.y - sr.y) < 600) ? 'MINE' : 'OTHER';
  })()`);

  let ok = false;
  for (let i = 0; i < 5 && !ok; i++) {
    const g = await c.eval(`(() => {
      const it = document.querySelectorAll('.form-item')[${idx}];
      it.scrollIntoView({ block: 'center' });
      const s = it.querySelector('.phoenix-select');
      const rc = s.getBoundingClientRect();
      return JSON.stringify({ x: Math.round(rc.x + rc.width / 2), y: Math.round(rc.y + rc.height / 2) });
    })()`);
    const o = JSON.parse(g);
    try { await mc(c, o.x, o.y); } catch (e) { log && log(`  [${idx}] click err ${e.message}`); }
    await sleep(1100);
    if (await nCal()) {
      const w = await own();
      if (w === 'MINE') { ok = true; break; }
      log && log(`  [${idx}] 日历归属=${w}，重试`);
    }
  }
  if (!ok) { log && log(`  [${idx}] 日历未能归属本字段`); return 'NO_CAL'; }

  const hdr = () => c.eval(`(() => {
    const e = document.querySelector('.phoenix-calendar-ym-select');
    return e ? e.innerText.trim() : '';
  })()`);
  const jclick = (sel) => c.eval(`(() => {
    const e = document.querySelector(${JSON.stringify(sel)});
    if (!e) return 'MISS';
    e.click();
    return 'OK';
  })()`);

  const target = y * 12 + (m - 1);
  for (let i = 0; i < 44; i++) {
    const h = await hdr();
    const mm = h.match(/(\d{4})\D+(\d{1,2})/);
    if (!mm) { log && log(`  [${idx}] 表头解析失败: ${h}`); break; }
    const cur = (+mm[1]) * 12 + ((+mm[2]) - 1);
    if (cur === target) break;
    const diff = target - cur;
    let sel;
    if (diff <= -12) sel = '.phoenix-calendar-prev-year-btn';
    else if (diff >= 12) sel = '.phoenix-calendar-next-year-btn';
    else if (diff < 0) sel = '.phoenix-calendar-prev-month-btn';
    else sel = '.phoenix-calendar-next-month-btn';
    if ((await jclick(sel)) === 'MISS') { log && log(`  [${idx}] 缺少翻页按钮 ${sel}`); break; }
    await sleep(420);
  }
  log && log(`  [${idx}] 表头 ${await hdr()} (目标 ${y}-${m})`);

  const mode = await c.eval(`(() => {
    const months = [...document.querySelectorAll('.phoenix-calendar-month-panel-month')].filter(e => e.getBoundingClientRect().width > 0);
    const days   = [...document.querySelectorAll('td.phoenix-calendar-cell')].filter(e => e.getBoundingClientRect().width > 0);
    if (days.length) return 'DAY';
    if (months.length) return 'MONTH';
    return 'UNKNOWN';
  })()`);

  if (mode === 'MONTH') {
    return await pickMonthPanel(c, idx, y, m, log, jclick, hdr);
  }

  const dayClick = () => c.eval(`(() => {
    const cal = document.querySelector('.phoenix-calendar');
    if (!cal) return 'NOCAL';
    const cells = [...cal.querySelectorAll('td.phoenix-calendar-cell')].filter(e => {
      const cls = (typeof e.className === 'string' ? e.className : '');
      if (/last-month|next-month|lastMonth|nextMonth/.test(cls)) return false;
      return (e.innerText || '').trim() === ${JSON.stringify(String(d))} && e.getBoundingClientRect().width > 0;
    });
    if (!cells.length) return 'MISS_DAY';
    cells[0].click();
    const inner = cells[0].querySelector('div,a,span');
    if (inner) inner.click();
    return 'OK';
  })()`);

  let dr = await dayClick();
  await sleep(1200);
  if (dr === 'MISS_DAY') {
    // 退一格再进一格，处理「目标日落在上月/下月格」的边界情况
    await jclick('.phoenix-calendar-prev-month-btn'); await sleep(500);
    await jclick('.phoenix-calendar-next-month-btn'); await sleep(700);
    dr = await dayClick();
    await sleep(1200);
  }
  const v = await valOf(c, idx);
  log && log(`  [${idx}] day=${dr} => ${v}`);
  return v;
}

/**
 * 年月面板（只有年 + 月，无日格）。用于表单里的「实践/项目时间」这类字段。
 * 月份格是 a.phoenix-calendar-month-panel-month，年份有独立的 prev/next-year-btn。
 */
async function pickMonthPanel(c, idx, y, m, log, jclickIn, hdrIn) {
  const jclick = jclickIn || ((sel) => c.eval(`(() => {
    const e = document.querySelector(${JSON.stringify(sel)});
    if (!e) return 'MISS';
    e.click();
    return 'OK';
  })()`));

  let hasPanel = await c.eval(`[...document.querySelectorAll('.phoenix-calendar-month-panel-month')].filter(e => e.getBoundingClientRect().width > 0).length`);
  if (!hasPanel) {
    await jclick('.phoenix-calendar-month-select');
    await sleep(700);
    hasPanel = await c.eval(`[...document.querySelectorAll('.phoenix-calendar-month-panel-month')].filter(e => e.getBoundingClientRect().width > 0).length`);
  }
  if (!hasPanel) { log && log(`  [${idx}] 月份面板未出现`); return 'NO_MONTH_PANEL'; }

  const yr = () => c.eval(`(() => {
    const e = document.querySelector('.phoenix-calendar-month-panel-year-select-content');
    return e ? (e.innerText || '').trim() : '';
  })()`);
  for (let i = 0; i < 30; i++) {
    const cur = parseInt(String(await yr()).replace(/\D/g, ''), 10);
    if (!cur || cur === y) break;
    const sel = cur < y
      ? '.phoenix-calendar-month-panel-next-year-btn'
      : '.phoenix-calendar-month-panel-prev-year-btn';
    if ((await jclick(sel)) === 'MISS') { log && log(`  [${idx}] 缺年份翻页按钮 ${sel}`); break; }
    await sleep(380);
  }
  log && log(`  [${idx}] 年=${await yr()} 目标=${y}`);

  const clickMonth = () => c.eval(`(() => {
    const ms = [...document.querySelectorAll('.phoenix-calendar-month-panel-month')].filter(e => e.getBoundingClientRect().width > 0);
    const hit = ms.find(e => (e.innerText || '').trim() === ${JSON.stringify(m + '月')});
    if (!hit) return 'MISS_MONTH';
    hit.click();
    return 'OK';
  })()`);

  let mr = await clickMonth();
  await sleep(1200);
  if (mr === 'MISS_MONTH') {
    // 月份面板偶发不刷新，抖动一次再点
    await jclick('.phoenix-calendar-month-panel-next-year-btn'); await sleep(400);
    await jclick('.phoenix-calendar-month-panel-prev-year-btn'); await sleep(600);
    mr = await clickMonth();
    await sleep(1200);
  }
  const v = await valOf(c, idx);
  log && log(`  [${idx}] month=${mr} => ${v}`);
  return v;
}

/** 打开日历后自动判定是「年月面板」还是「日选择器」 */
async function detectCalKind(c, idx, log) {
  await closeAll(c);
  const g = JSON.parse(await c.eval(`(() => {
    const it = document.querySelectorAll('.form-item')[${idx}];
    it.scrollIntoView({ block: 'center' });
    const s = it.querySelector('.phoenix-select');
    if (!s) return JSON.stringify({ x: -1, y: -1 });
    const rc = s.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(rc.x + rc.width / 2), y: Math.round(rc.y + rc.height / 2) });
  })()`));
  if (g.x < 0) return 'NO_SEL';
  await mc(c, g.x, g.y);
  await sleep(1200);
  const k = await c.eval(`(() => {
    const cal = document.querySelector('.phoenix-calendar');
    if (!cal) return 'NO_CAL';
    const months = [...document.querySelectorAll('.phoenix-calendar-month-panel-month')].filter(e => e.getBoundingClientRect().width > 0);
    const days   = [...document.querySelectorAll('td.phoenix-calendar-cell')].filter(e => e.getBoundingClientRect().width > 0);
    if (months.length && !days.length) return 'MONTH';
    if (days.length) return 'DAY';
    if (months.length) return 'MONTH';
    return 'UNKNOWN';
  })()`);
  await closeAll(c);
  log && log(`  [${idx}] 日期控件类型=${k}`);
  return k;
}

/** 自动判别类型后填日期；d 缺省为 1 */
async function pickDateAuto(c, idx, y, m, d, log) {
  const k = await detectCalKind(c, idx, log);
  if (k === 'MONTH') return await pickMonthPanel(c, idx, y, m, log);
  return await pickDate(c, idx, y, m, d || 1, log);
}

/**
 * 日期型 select（.phoenix-select--editable，**无日历格**）。
 * 用于「期望实习起止时间」「获得时间」「获奖时间」这类字段。
 * 点开后弹 .phoenix-calendar-panel，面板顶部有一个可输入的 input。
 * 流程：清场 → 点开 → 清空面板 input → insertText "YYYY-MM-DD" → Enter → 回读。
 */
async function pickEditableDate(c, idx, dateStr, log) {
  for (let i = 0; i < 3; i++) { await esc(c); await sleep(200); }

  const g = await c.eval(`(() => {
    const it = document.querySelectorAll('.form-item')[${idx}];
    if (!it) return 'NO_ITEM';
    it.scrollIntoView({ block: 'center' });
    const s = it.querySelector('.phoenix-select');
    if (!s) return 'NO_SEL';
    const rc = s.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(rc.x + rc.width / 2), y: Math.round(rc.y + rc.height / 2) });
  })()`);
  if (String(g).startsWith('NO_')) { log && log(`  [${idx}] ${g}`); return g; }
  const o = JSON.parse(g);
  await mc(c, o.x, o.y);
  await sleep(1300);

  const has = await c.eval(`!!document.querySelector('.phoenix-calendar-panel')`);
  if (!has) { log && log(`  [${idx}] NO_PANEL`); return 'NO_PANEL'; }

  const inp = await c.eval(`(() => {
    const p = document.querySelector('.phoenix-calendar-panel');
    const i = p && p.querySelector('input');
    if (!i) return 'NO_INPUT';
    i.focus();
    const rc = i.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(rc.x + rc.width / 2), y: Math.round(rc.y + rc.height / 2) });
  })()`);
  if (inp === 'NO_INPUT') { log && log(`  [${idx}] NO_INPUT`); return 'NO_INPUT'; }
  const p = JSON.parse(inp);
  await mc(c, p.x, p.y);
  await sleep(300);

  // 原生 setter 清空面板输入框
  await c.eval(`(() => {
    const i = document.querySelector('.phoenix-calendar-panel input');
    const d = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    d.set.call(i, '');
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.focus();
    return 1;
  })()`);
  await sleep(250);

  await c.typeText(dateStr);
  await sleep(500);
  await c.pressEnter();
  await sleep(900);

  const v = await valOf(c, idx);
  log && log(`  [${idx}] editableDate(${dateStr}) => ${v}`);
  return v;
}

// ─────────────────────────────────────────────
// 复选框
// ─────────────────────────────────────────────

/**
 * 勾选复选框（含隐私协议类）。
 *
 * ⚠️ CDP 坐标点击对这类复选框**无效**（常被 opacity:0 / 绝对定位覆盖）。
 *    必须走原生 input.click()，并循环直到 input.checked === true。
 */
async function checkBox(c, idx, log, opts = {}) {
  const last = !!opts.last;
  const r = await c.eval(`(() => {
    const its = document.querySelectorAll('.form-item');
    const scope = ${last ? 'its[its.length - 1]' : `its[${idx}]`};
    if (!scope) return 'NO_ITEM';
    const inputs = [...scope.querySelectorAll('input[type=checkbox]')];
    if (!inputs.length) return 'NO_CB';
    for (let k = 0; k < 3; k++) {
      const cb = inputs[0];
      if (cb.checked) return 'OK';
      cb.click();
    }
    return inputs[0].checked ? 'OK' : 'FAILED';
  })()`);
  log && log(`  [${idx}] checkbox => ${r}`);
  return r;
}

module.exports = {
  mc, esc, closeAll, valOf,
  pickSelect, pickRadio, setText,
  pickDate, pickMonthPanel, detectCalKind, pickDateAuto, pickEditableDate,
  checkBox, sleep,
};
