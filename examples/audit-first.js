/**
 * audit-first.js —— 只读检查：连上已打开的申请表单页，列出全表结构与必填缺口。
 *
 * 用法：
 *   node audit-first.js "zhiye.com/form"
 *
 * 前提：浏览器已用 --remote-debugging-port=9222 启动，且该页面已手动打开。
 *
 * ⚠️ 本脚本不修改任何字段，也不提交任何东西。
 */

const { CDP } = require('../engine/cdp.js');
const R = require('../engine/label-resolver.js');

const log = (m) => console.log(m);

(async () => {
  const match = process.argv[2] || 'zhiye.com/form';

  const c = await CDP.attach(match);

  // 页面必须处于激活态：后台标签会让风控 SDK 不加载、提交按钮变 disabled
  await c.activate();

  // 视口高度要大于表单总高，否则底部按钮点不到
  await c.setViewport(1500, 5200);

  const { items, gaps } = await R.audit(c, log);

  console.log(`\n表单字段数 items=${items}，必填缺口=${gaps.length}`);

  console.log('\n--- 全表结构 ---');
  const all = await R.scan(c);
  all.forEach((x) => {
    console.log(
      `[${String(x.i).padStart(2)}] ${x.key.padEnd(16)} ` +
      `${x.kind.padEnd(6)} ${x.req ? '必填' : '  '} ${x.v || '(空)'}`
    );
  });

  console.log(
    '\n下一步：按 items 数查 skills/beisen-apply/references/01-templates.md，' +
    '确认该模板的必填清单与经历落位。'
  );

  // ⚠️ 绝不调 browser.close() —— 这是用户的真实浏览器
  c.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
