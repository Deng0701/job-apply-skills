/**
 * 只读扫描已打开的北森表单。仅输出结构，不打印候选人答案。
 * node examples/audit-first.js "zhiye.com/form"
 */
const { CDP } = require('../engine/cdp.js');
const { audit } = require('../engine/label-resolver.js');

async function main() {
  const client = await CDP.attach(process.argv[2] || 'zhiye.com/form');
  try {
    const { items, gaps, all } = await audit(client);
    if (!items) throw new Error('未识别北森表单。请核对页面类型、登录态及加载状态。');
    console.log(`字段 ${items} 项，待核对必填项 ${gaps.length} 个`);
    for (const field of all) {
      const state = field.kind === 'upload' ? '需人工检查' : field.empty ? '空' : '有值';
      console.log(`[${field.i}] ${field.key} ${field.kind} ${field.req ? '必填' : '选填'} ${state}`);
    }
    console.log('另查独立附件、条件必填和页面报错。此检查无法判定受理状态。');
  } finally {
    client.disconnect();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
