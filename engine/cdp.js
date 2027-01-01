/**
 * cdp.js — 裸 CDP 客户端（页面级 WebSocket）
 *
 * 为什么不用 Playwright：
 *   `chromium.connectOverCDP()` 在部分国产 Chromium 内核浏览器（夸克等）上会长时间卡死；
 *   而网申自动化的前提恰恰是「复用用户已登录的真实浏览器会话」，无法换成无头方案。
 *   因此这里退到最底层：直接对页面的 WebSocket 发 CDP 命令。
 *
 * 依赖：Node.js 22+（使用全局 WebSocket / fetch）。
 *
 * 端口可用环境变量覆盖：
 *   CDP_PORT=9222  CDP_HOST=127.0.0.1
 */

const fs = require('fs');

const CDP_HOST = process.env.CDP_HOST || '127.0.0.1';
const CDP_PORT = process.env.CDP_PORT || '9222';
const BASE = `http://${CDP_HOST}:${CDP_PORT}`;

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener('close', () => {
      for (const request of this.pending.values()) {
        clearTimeout(request.timer);
        request.reject(new Error('CDP connection closed'));
      }
      this.pending.clear();
    });
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject, timer } = this.pending.get(m.id);
        clearTimeout(timer);
        this.pending.delete(m.id);
        m.error ? reject(new Error(m.error.message)) : resolve(m.result);
      }
    });
  }

  /** 列出全部目标（用于排查 attach 失败） */
  static async list() {
    const r = await fetch(`${BASE}/json/list`);
    return r.json();
  }

  /**
   * 优先匹配完整页面 ID，否则要求 URL 子串唯一。
   * 注意：不要用 browser.close() —— 见 close() 注释。
   */
  static async attach(urlMatch) {
    if (typeof urlMatch !== 'string' || !urlMatch.trim()) {
      throw new Error('请指定页面 ID 或唯一 URL 片段');
    }
    const pages = (await CDP.list()).filter(page => page.type === 'page');
    const target = pages.find(page => page.id === urlMatch);
    const matches = target ? [target] : pages.filter(page => page.url?.includes(urlMatch));
    if (matches.length !== 1) {
      throw new Error(matches.length ? '匹配多个标签，请指定唯一 URL 片段或页面 ID' : 'target not found');
    }
    if (typeof WebSocket !== 'function') throw new Error('需要支持全局 WebSocket 的 Node.js 22+');
    const ws = new WebSocket(matches[0].webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('ws timeout'));
        ws.close();
      }, 15000);
      ws.onopen = () => {
        clearTimeout(timer);
        resolve();
      };
      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error('ws error'));
      };
    });
    return new CDP(ws);
  }

  /**
   * 新开一个标签页并导航，返回该页的 CDP 客户端。
   * 用 HTTP PUT /json/new 而不是 Target.createTarget，省掉 session 管理。
   */
  static async openTab(url, waitMs = 1000) {
    const r = await fetch(`${BASE}/json/new?${encodeURIComponent(url)}`, {
      method: 'PUT',
    });
    const t = await r.json();
    await new Promise((res) => setTimeout(res, waitMs));
    return CDP.attach(t.id);
  }

  /** 关闭单个标签页（安全的关闭方式，不会影响其他标签） */
  static async closeTab(targetId) {
    await fetch(`${BASE}/json/close/${targetId}`);
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`timeout ${method}`));
      }, 45000);
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  async eval(expr) {
    const r = await this.send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: false,
    });
    if (r.exceptionDetails) {
      const d =
        (r.exceptionDetails.exception && r.exceptionDetails.exception.description) ||
        r.exceptionDetails.text ||
        '';
      throw new Error('eval: ' + String(d).slice(0, 200));
    }
    return r.result ? r.result.value : undefined;
  }

  sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async clickAt(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed', x, y, button: 'left', clickCount: 1,
    });
    await this.sleep(80);
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased', x, y, button: 'left', clickCount: 1,
    });
  }

  /** 真实键盘插入文本（对 React 受控组件有效，fill() 会「假成功」） */
  async typeText(text) {
    await this.send('Input.insertText', { text });
  }

  async keyEvent(type, key, code, windowsVirtualKeyCode, modifiers = 0) {
    await this.send('Input.dispatchKeyEvent', {
      type, key, code, windowsVirtualKeyCode, modifiers,
    });
  }

  async pressEnter() {
    await this.keyEvent('keyDown', 'Enter', 'Enter', 13);
    await this.sleep(60);
    await this.keyEvent('keyUp', 'Enter', 'Enter', 13);
  }

  async pressEsc() {
    await this.keyEvent('keyDown', 'Escape', 'Escape', 27);
    await this.sleep(60);
    await this.keyEvent('keyUp', 'Escape', 'Escape', 27);
  }

  /** 全视口截图。注意：clip 参数在部分国产浏览器上返回空白图，只用全视口。 */
  async screenshotViewport(path) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path, Buffer.from(r.data, 'base64'));
  }

  /** 文件上传：把本地文件塞进 <input type=file> */
  async setFiles(jsExpr, files) {
    await this.send('DOM.getDocument', { depth: 1 });
    const ro = await this.send('Runtime.evaluate', {
      expression: jsExpr, returnByValue: false,
    });
    if (!ro.result || !ro.result.objectId) {
      throw new Error('no objectId for: ' + jsExpr.slice(0, 60));
    }
    const node = await this.send('DOM.requestNode', { objectId: ro.result.objectId });
    await this.send('DOM.setFileInputFiles', { files, nodeId: node.nodeId });
  }

  /**
   * 让页面进入「激活」状态。
   * 关键：页面处于后台标签时，风控 SDK（易盾 / 极验）可能不加载，
   * 提交按钮为 disabled 且点击零网络请求 —— 表现为「点了没反应」。
   */
  async activate() {
    await this.send('Page.setWebLifecycleState', { state: 'active' });
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await this.send('Page.bringToFront');
  }

  /** 视口仿真：高度要大于表单总高，否则底部按钮点不到 */
  async setViewport(width, height, deviceScaleFactor = 1) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor, mobile: false,
    });
  }

  disconnect() {
    try {
      this.ws.close();
    } catch (_) {
      /* ignore */
    }
  }
}

// ─────────────────────────────────────────────────────────────
//  ⚠️ 绝对不要调用 browser.close()
//
//  这类连接接管的是**用户正在使用的真实浏览器**，
//  在 CDP 连接上调 close() 会关掉用户整个浏览器（连同未保存的标签页）。
//  脚本收尾一律：cdp.disconnect(); process.exit(0);
//  需要关标签页时，用 CDP.closeTab(targetId)。
// ─────────────────────────────────────────────────────────────

module.exports = { CDP, BASE };
