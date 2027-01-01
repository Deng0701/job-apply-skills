/**
 * label-resolver.js — 按「字段标签」而不是「固定序号」定位表单字段
 *
 * 为什么需要它：同一平台下不同岗位的表单字段数与顺序都不一样（实测过 27/46/70/71/80 项五种模板），
 * 写死 idx 的脚本换个岗位就失效。这里把 label 归一化成**规范键**，
 * 再用 (规范键, 第几次出现) 定位，脚本就能跨模板复用。
 *
 * 用法：
 *   const R = require('./label-resolver.js');
 *   const items = await R.scan(cdp);              // 全表结构与现状
 *   const t = await R.resolve(cdp, 'GPA', 0);     // 拿到该字段的 {i, kind, ...}
 *   await P.setText(cdp, t.i, '...', log);
 */

// 平台上的 label 写法千变万化 → 统一收敛到规范键
const ALIAS = [
  [/^籍贯/, '籍贯'],
  [/^生源地/, '生源地'],
  [/^户籍类型|^户口性质|^户口类型/, '户籍类型'],
  [/^户籍地址|^户籍所在地|^户口所在地/, '户籍地址'],
  [/^现居住地|^现居地|^居住地/, '现居住地'],
  [/^期望.*(实习|工作).*(地点|城市)|^意向.*(地点|城市)|^期望工作城市/, '期望地点'],
  [/^投递行业|^意向行业|^研究方向/, '投递行业'],
  [/^您是通过以下渠道|^获知渠道|^信息来源|^了解到/, '获知渠道'],
  [/^是否有家属或亲戚|^是否有亲友|^是否有近亲属/, '亲友任职'],
  [/^海外留学经历|^是否为海外留学/, '海外留学'],
  [/^兼职情况|^有无兼职/, '兼职'],
  [/^持有上市公司股票|^有无持有上市公司/, '持股'],
  [/违反证券期货经营机构廉洁从业/, '廉洁'],
  [/涉及刑事犯罪|犯罪记录/, '刑事'],
  [/^相关处分处罚人员|处分处罚/, '处分'],
  [/被取消考试成绩|不诚信记录|违反证券.*自律规则/, '失信'],
  // ⚠️ GPA 标签有全角「成绩（GPA）」与半角「成绩(GPA)」两种写法，正则必须同时覆盖，
  //    否则会被**静默跳过**（不报错、不填值）。
  [/^成绩\s*[(（]?\s*GPA\s*[)）]?|^GPA$|^平均绩点|^绩点/, 'GPA'],
  [/^单位名称|^公司名称|^实习单位/, '单位名称'],
  [/^实习内容|^工作职责|^实习职责/, '实习内容'],
  [/^证明人姓名|^证明人$/, '证明人'],
  [/^证明人联系方式|^证明人电话/, '证明人联系方式'],
  [/^实践名称|^项目名称/, '实践名称'],
  [/^实践描述|^项目描述/, '实践描述'],
  [/^实习时间安排|^实习时间|^可实习时间/, '实习时间'],
  [/^到岗时间/, '到岗时间'],
  [/^自我评价|^个人评价/, '自我评价'],
  [/^获得荣誉|^获奖情况|^荣誉/, '荣誉'],
  [/^兴趣爱好/, '兴趣'],
  [/^特长|^专业特长/, '特长'],
  [/^薪金要求|^期望薪资|^期望月薪/, '薪金'],
  [/^其他要求/, '其他要求'],
  [/^学校名称|^毕业院校/, '学校名称'],
  [/^专业名称|^专业$/, '专业名称'],
  [/^学历$|^最高学历/, '学历'],
  [/^学位$|^最高学位/, '学位'],
  [/^学习形式/, '学习形式'],
  [/^与本人关系|^关系$/, '家庭关系'],
  [/^开始时间/, '开始时间'],
  [/^结束时间/, '结束时间'],
];

function norm(label) {
  const t = (label || '').replace(/\s+/g, '').replace(/^[*＊]+|[：:*＊]+$/g, '');
  for (const [re, name] of ALIAS) if (re.test(t)) return name;
  return t;
}

/**
 * 扫描全表，返回每个 .form-item 的：
 *   i     序号（后续所有原语都用它定位）
 *   lab   原始标签
 *   key   归一化键
 *   req   是否必填
 *   kind  控件类型：ta / radio / sel / multi / inp / upload
 *   v     当前值（空串 = 未填）
 */
async function scan(c) {
  const raw = await c.eval(`(() => {
    const out = [];
    document.querySelectorAll('.form-item').forEach((it, i) => {
      const lab = (it.querySelector('label, .form-item__text') || { innerText: '' })
        .innerText.replace(/\\s+/g, ' ').trim();
      const req = it.querySelector('.form-item__required') ? 1 : 0;

      const sel   = it.querySelector('.phoenix-select');
      const multi = sel ? /--multi/.test(sel.className) : false;
      const ta    = !!it.querySelector('textarea');
      const inp   = !!it.querySelector('input.phoenix-input__input');
      const radio = !!it.querySelector('.phoenix-radio');
      const kind  = ta ? 'ta'
                  : radio ? 'radio'
                  : sel ? (multi ? 'multi' : 'sel')
                  : inp ? 'inp'
                  : 'upload';

      const ce   = it.querySelector('.phoenix-select__calcEle');
      const tags = [...it.querySelectorAll('.phoenix-select__tag')]
        .map(e => e.innerText.replace(/\\s+/g, '').trim()).filter(Boolean);
      const chk  = it.querySelector('.phoenix-radio--checked');
      const INP  = it.querySelector('input.phoenix-input__input');
      const TA   = it.querySelector('textarea');

      let v = '';
      if (tags.length) v = tags.join(',');
      else if (chk) v = (chk.innerText || '').trim();
      else if (ce && ce.innerText.trim()) v = ce.innerText.trim();
      else if (TA && TA.value) v = TA.value;
      else if (INP && INP.value) v = INP.value;

      out.push({ i, lab, key: '', req, kind, multi, v, empty: !v.trim() });
    });
    return JSON.stringify(out);
  })()`);

  const arr = JSON.parse(raw);
  arr.forEach((x) => { x.key = norm(x.lab); });
  return arr;
}

/** 按 (规范键, 第几次出现) 定位字段 */
async function resolve(c, key, occ, log) {
  const s = await scan(c);
  const hits = s.filter((x) => x.key === norm(key));
  if (!hits.length) {
    log && log(`  [resolve] 未找到 ${key}`);
    return null;
  }
  const t = hits[occ || 0];
  if (!t) {
    log && log(`  [resolve] ${key} 第${occ || 0}个不存在（共${hits.length}个）`);
    return null;
  }
  return t;
}

/** 审计：列出所有必填且为空的字段 —— 提交前应做到 0 缺口 */
async function audit(c, log) {
  const s = await scan(c);
  const gaps = s.filter((x) => x.req && x.empty);
  log && log(`items=${s.length} 必填缺口=${gaps.length}`);
  gaps.forEach((g) => log && log(`  缺口 [${g.i}] ${g.lab} (${g.kind})`));
  return { items: s.length, gaps, all: s };
}

module.exports = { norm, scan, resolve, audit, ALIAS };
