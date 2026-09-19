/**
 * fill-one-field.js —— 单字段试填，验证操作链路是否打通。
 *
 * 用法：
 *   node fill-one-field.js "zhiye.com/form" 实习时间 三个月内
 *       参数：        <URL 子串>          <规范键>  <目标值>
 *
 * 设计要点：**每写一次就回读一次**。
 * 选错相邻选项、输入被追加、面板串位 —— 这些问题只有回读才能发现。
 */

const { CDP } = require('../engine/cdp.js');
const P = require('../engine/primitives.js');
const R = require('../engine/label-resolver.js');

const log = (m) => console.log(m);

(async () => {
  const [, , match = 'zhiye.com/form', key = '实习时间', value = '三个月内'] =
    process.argv;

  const c = await CDP.attach(match);
  await c.activate();
  await c.setViewport(1500, 5200);

  const t = await R.resolve(c, key, 0, log);
  if (!t) {
    console.log(`未找到规范键 "${key}"，先跑 audit-first.js 看全表有哪些字段`);
    c.disconnect();
    process.exit(1);
  }
  console.log(`命中 [${t.i}] ${t.lab} (${t.kind})`);

  const before = await P.valOf(c, t.i);
  console.log('填前:', before);

  let after;
  switch (t.kind) {
    case 'sel':
    case 'multi':
      after = await P.pickSelect(c, t.i, value, log, { multi: t.kind === 'multi' });
      break;
    case 'radio':
      after = await P.pickRadio(c, t.i, value, log);
      break;
    case 'ta':
    case 'inp':
      after = await P.setText(c, t.i, value, log);
      break;
    default:
      console.log(`控件类型 ${t.kind} 需要单独处理（如文件上传 / 日期型 select）`);
      c.disconnect();
      process.exit(0);
  }

  console.log('填后:', after);

  // ★ 回读校验：值没变或变成意外内容 → 本次操作无效
  if (after === before || after === '(empty)' || after === 'FAILED') {
    console.log('⚠️ 回读校验未通过，检查：面板是否串位 / 选项文本是否一致 / 是否需要先清场');
  } else {
    console.log('✅ 回读校验通过');
  }

  c.disconnect();   // ⚠️ 绝不调 browser.close()
  process.exit(0);
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
