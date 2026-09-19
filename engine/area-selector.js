/**
 * area-selector.js — 北森「区域选择器」操作
 *
 * 形态：点开字段后弹出 `common-unmodeled-layer` 弹层，内含 `.area-selector-container`，
 *       左侧是搜索框 + 候选列表，右侧/下方是已选列表。
 * 用于：当前居住地 / 户籍地址 / 期望面试地 / 期望工作城市 / 实习地点 / 生源地。
 *
 * ⚠️ 三个坑：
 *  1. 选项行**只有左侧 `.icon-container` 里的单选图标挂了监听器** —— 点文字或整行都无效。
 *  2. 必须**最后统一点「确定」**才写回表单；只选不点确定 = 白选。
 *  3. 打开后如果面板没出现，先用搜索框敲一个字（触发过滤）再点输入框；
 *     连点同一个 select 会让面板状态机错乱，所以每次尝试前先 Escape 清场。
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function mc(c, x, y) {
  await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, buttons: 0 });
  await sleep(120);
  await c.send('Input.dispatchMouseEvent', {
    type: 'mousePressed', x, y, button: 'left', clickCount: 1, buttons: 1,
  });
  await sleep(100);
  await c.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased', x, y, button: 'left', clickCount: 1, buttons: 0,
  });
}

const ISOPEN = `!!document.querySelector('.area-selector-container')`;

/**
 * 打开某个 .form-item 的区域选择面板。
 * @param {string} seedText 用于触发过滤的种子字（如目标省份首字）；留空则直接点开
 */
async function openPanel(c, idx, log, seedText = '') {
  for (let k = 0; k < 3; k++) {
    if (!(await c.eval(ISOPEN))) break;
    await c.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27,
    });
    await c.send('Input.dispatchKeyEvent', {
      type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27,
    });
    await sleep(500);
  }

  for (let attempt = 0; attempt < 4; attempt++) {
    const g = JSON.parse(await c.eval(`(() => {
      const it = document.querySelectorAll('.form-item')[${idx}];
      it.scrollIntoView({ block: 'center' });
      const inp = it.querySelector('.phoenix-select__input');
      const ri  = inp.getBoundingClientRect();
      const s   = it.querySelector('.phoenix-select');
      const rs  = s.getBoundingClientRect();
      return JSON.stringify({
        lx: Math.round(ri.x + 5), ly: Math.round(ri.y + ri.height / 2),
        cx: Math.round(rs.x + rs.width / 2), cy: Math.round(rs.y + rs.height / 2),
      });
    })()`));
    await sleep(250);

    if (attempt % 2 === 0 && seedText) {
      await c.eval(`document.querySelectorAll('.form-item')[${idx}].querySelector('.phoenix-select__input').focus()`);
      await sleep(250);
      await c.send('Input.insertText', { text: seedText });
      await sleep(400);
      await mc(c, g.lx, g.ly);
    } else {
      await mc(c, g.cx, g.cy);
    }

    for (let i = 0; i < 8; i++) {
      await sleep(400);
      if (await c.eval(ISOPEN)) {
        log && log(`  panel opened (attempt ${attempt})`);
        return true;
      }
    }
    log && log(`  attempt ${attempt} failed`);
  }
  log && log('  openPanel FAILED');
  return false;
}

/** 在已打开的面板里：搜索关键字 → 点第一个结果的单选图标 → 点「确定」 */
async function pick(c, keyword, log) {
  const sg = await c.eval(`(() => {
    const s = document.querySelector('.area-search-input input, .area-search-input textarea');
    if (!s) return 'null';
    s.scrollIntoView({ block: 'center' });
    s.focus();
    const r = s.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) });
  })()`);
  if (sg === 'null') { log && log('  no search input'); return false; }
  const sPos = JSON.parse(sg);
  await mc(c, sPos.x, sPos.y);
  await sleep(300);

  // 清空搜索框
  await c.eval(`document.querySelector('.area-search-input input, .area-search-input textarea').focus()`);
  await c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
  await c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  await sleep(500);

  await c.eval(`document.querySelector('.area-search-input input, .area-search-input textarea').focus()`);
  await c.send('Input.insertText', { text: keyword });
  await sleep(2200);

  // ⚠️ 点「单选图标」而不是文字/整行
  const it = await c.eval(`(() => {
    const cont = document.querySelector('.area-selector-container');
    const e = cont.querySelector('.area-item-container');
    if (!e) return 'null';
    const ic = e.querySelector('.icon-container') || e;
    const r = ic.getBoundingClientRect();
    return JSON.stringify({
      t: (e.innerText || '').replace(/\\s+/g, '/').trim().slice(0, 20),
      x: Math.round(r.x + r.width / 2),
      y: Math.round(r.y + r.height / 2),
    });
  })()`);
  if (it === 'null') { log && log(`  no result for ${keyword}`); return false; }
  const item = JSON.parse(it);
  log && log(`  pick item: ${item.t} (click radio icon)`);
  await mc(c, item.x, item.y);
  await sleep(1500);

  const sel = await c.eval(`(() => {
    const n = document.querySelector('.select-data-num-text');
    const e = document.querySelector('.select-data-empty');
    return JSON.stringify({ n: n ? n.innerText : '?', empty: !!e });
  })()`);
  log && log(`  selected=${sel}`);

  // ⚠️ 必须点「确定」，否则不写回
  const btnStr = await c.eval(`(() => {
    const f = document.querySelector('.area-footer-button');
    if (!f) return 'null';
    const bs = [...f.querySelectorAll('.phoenix-button__wraper')];
    const b = bs[bs.length - 1];
    const r = b.getBoundingClientRect();
    return JSON.stringify({
      t: (b.innerText || '').trim(),
      x: Math.round(r.x + r.width / 2),
      y: Math.round(r.y + r.height / 2),
    });
  })()`);
  if (btnStr === 'null') { log && log('  no confirm btn'); return false; }
  const btn = JSON.parse(btnStr);
  log && log(`  click ${btn.t} @${btn.x},${btn.y}`);
  await mc(c, btn.x, btn.y);
  await sleep(2000);

  const still = await c.eval(ISOPEN);
  log && log(`  panel closed=${!still}`);
  return !still;
}

/** 完整流程：打开 → 选一个 → 确定 → 回读该字段文本 */
async function selectArea(c, idx, cityKeyword, log, seedText = '') {
  if (!(await openPanel(c, idx, log, seedText))) return false;
  if (!(await pick(c, cityKeyword, log))) return false;
  const v = await c.eval(`(() => document.querySelectorAll('.form-item')[${idx}].innerText.replace(/\\s+/g, ' ').trim().slice(0, 50))()`);
  log && log(`  ITEM${idx} => ${v}`);
  return true;
}

/** 多城市：先全部选完，最后只点一次确定 */
async function selectAreas(c, idx, keywords, log, seedText = '') {
  if (!(await openPanel(c, idx, log, seedText))) return false;
  for (const kw of keywords) {
    const ok = await pickWithoutConfirm(c, kw, log);
    if (!ok) log && log(`  WARN: ${kw} 未选中`);
  }
  const btnStr = await c.eval(`(() => {
    const f = document.querySelector('.area-footer-button');
    if (!f) return 'null';
    const bs = [...f.querySelectorAll('.phoenix-button__wraper')];
    const b = bs[bs.length - 1];
    const r = b.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) });
  })()`);
  if (btnStr === 'null') return false;
  const btn = JSON.parse(btnStr);
  await mc(c, btn.x, btn.y);
  await sleep(2000);
  return !(await c.eval(ISOPEN));
}

/** 只选不确认（供选完多个后统一确认） */
async function pickWithoutConfirm(c, keyword, log) {
  const sg = await c.eval(`(() => {
    const s = document.querySelector('.area-search-input input, .area-search-input textarea');
    if (!s) return 'null';
    s.focus();
    const r = s.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) });
  })()`);
  if (sg === 'null') return false;
  const sPos = JSON.parse(sg);
  await mc(c, sPos.x, sPos.y);
  await sleep(300);
  await c.eval(`document.querySelector('.area-search-input input, .area-search-input textarea').focus()`);
  await c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
  await c.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  await sleep(400);
  await c.eval(`document.querySelector('.area-search-input input, .area-search-input textarea').focus()`);
  await c.send('Input.insertText', { text: keyword });
  await sleep(2200);

  const it = await c.eval(`(() => {
    const cont = document.querySelector('.area-selector-container');
    const e = cont.querySelector('.area-item-container');
    if (!e) return 'null';
    const ic = e.querySelector('.icon-container') || e;
    const r = ic.getBoundingClientRect();
    return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) });
  })()`);
  if (it === 'null') { log && log(`  no result for ${keyword}`); return false; }
  const item = JSON.parse(it);
  await mc(c, item.x, item.y);
  await sleep(1400);
  log && log(`  + ${keyword}`);
  return true;
}

module.exports = { selectArea, selectAreas, openPanel, pick, pickWithoutConfirm, mc, sleep };
