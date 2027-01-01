// 离线回归，使用合成字段和模拟连接，不访问招聘网站。
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { CDP } = require('../engine/cdp');
const { norm, audit } = require('../engine/label-resolver');
const { pickRadio, pickSelect } = require('../engine/primitives');

test('同义标签归一，独立事实保持不同键', () => {
  for (const label of ['＊成绩（GPA）：', '成绩(GPA)', '平均绩点']) {
    assert.equal(norm(label), 'GPA');
  }
  const labels = ['户籍地址', '户籍类型', '籍贯', '生源地', '到岗时间', '实习时间'];
  assert.deepEqual(labels.map(norm), labels);
});

test('审计读取长文本并识别纯空格必填项', async () => {
  const values = ['描述'.repeat(40), '  '];
  const rows = values.map(value => ({
    querySelector(selector) {
      if (selector === 'textarea') return { value };
      if (selector === '.form-item__required') return {};
      return null;
    },
    querySelectorAll: () => [],
  }));
  const document = { querySelectorAll: () => rows };
  const result = await audit({ eval: expr => vm.runInNewContext(expr, { document }) });
  assert.equal(result.all[0].v, values[0]);
  assert.deepEqual(result.gaps.map(field => field.i), [1]);
});

test('多页拒绝模糊匹配，新页按 ID 连接，断线清理请求', async t => {
  const pages = ['a', 'b'].map(id => ({ id, type: 'page', url: '/form', webSocketDebuggerUrl: id }));
  t.mock.method(CDP, 'list', async () => pages);
  t.mock.method(global, 'fetch', async () => ({ json: async () => pages[1] }));
  const original = global.WebSocket;
  t.after(() => { global.WebSocket = original; });
  global.WebSocket = class extends EventTarget {
    constructor(url) {
      super();
      this.url = url;
      queueMicrotask(() => this.onopen());
    }
    send() {}
    close() { this.dispatchEvent(new Event('close')); }
  };
  await assert.rejects(CDP.attach('/form'), /多个/);
  const client = await CDP.openTab('https://example.org/form', 0);
  assert.equal(client.ws.url, 'b');
  const pending = client.send('Page.enable');
  client.disconnect();
  await assert.rejects(pending, /closed/);
  assert.equal(client.pending.size, 0);
});

test('只有未通过选项时不能误选通过', async () => {
  const option = { innerText: '未通过', getClientRects: () => [{}] };
  const field = { scrollIntoView() {}, querySelectorAll: () => [option] };
  const document = { querySelectorAll: selector => selector === '.form-item' ? [field] : [] };
  const client = { eval: expr => vm.runInNewContext(expr, { document }) };
  assert.match(await pickRadio(client, 0, '通过'), /^NO_MATCH/);
});

test('多选保留已有值，不触发页面外层确认投递', async () => {
  const selected = ['上海'];
  const rect = () => ({ width: 10, height: 10, x: 0, y: 0 });
  const select = { scrollIntoView() {}, getBoundingClientRect: rect };
  const field = {
    querySelector: selector => selector === '.phoenix-select' ? select : null,
    querySelectorAll: () => selected.map(innerText => ({ innerText })),
  };
  const options = ['上海', '北京'].map(innerText => ({
    innerText, getBoundingClientRect: rect, getClientRects: () => [rect()],
    querySelector: () => ({ click: () => selected.push(innerText) }),
  }));
  const document = {
    querySelectorAll(selector) {
      if (selector === '.form-item') return [field];
      if (selector.endsWith(' li')) return options;
      if (selector.includes('button')) assert.fail('不允许全局搜索确认按钮');
      return [];
    },
  };
  const client = { eval: expr => vm.runInNewContext(expr, { document }), send() {} };
  const result = await pickSelect(client, 0, ['上海', '北京'], null, { multi: true });
  assert.equal(result, '上海,北京');
});
