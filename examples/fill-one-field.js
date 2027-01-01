/**
 * 真实写入一个已核实的北森字段，页面可能自动保存。
 * node examples/fill-one-field.js "<唯一 URL 片段>" "<字段名>" "<目标值>"
 */
const { CDP } = require('../engine/cdp.js');
const controls = require('../engine/primitives.js');
const { scan, norm } = require('../engine/label-resolver.js');

async function uniqueField(client, key) {
  const hits = (await scan(client)).filter(field => field.key === norm(key));
  if (hits.length !== 1) throw new Error('字段缺失或重复，请核对所在区块。');
  return hits[0];
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 3 || args.some(arg => !arg.trim())) {
    throw new Error('请明确提供唯一页面片段、字段名和目标值。');
  }
  const [match, key, value] = args;
  const client = await CDP.attach(match);
  try {
    await client.activate();
    const field = await uniqueField(client, key);
    const multi = field.kind === 'multi';
    const expected = multi ? [...new Set([...field.v.split(','), value].filter(Boolean))] : [value];
    if (field.v === value || (multi && field.v.split(',').includes(value))) {
      console.log('已是目标值，跳过写入。');
      return;
    }
    switch (field.kind) {
      case 'multi':
      case 'sel':
        await controls.pickSelect(client, field.i, value, null, { multi });
        break;
      case 'radio':
        await controls.pickRadio(client, field.i, value);
        break;
      case 'ta':
      case 'inp':
        await controls.setText(client, field.i, value);
        break;
      default:
        throw new Error('该控件需要单独核对，已停止。');
    }
    const after = await uniqueField(client, key);
    const actual = multi ? after.v.split(',') : [after.v];
    if (field.lab !== after.lab || field.kind !== after.kind ||
        actual.length !== expected.length || !expected.every(item => actual.includes(item))) {
      throw new Error('回读与目标不符，请检查页面，勿盲目重试。');
    }
    console.log('字段回读一致。请另行核对保存状态。');
  } finally {
    client.disconnect();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
