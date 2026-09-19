#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
#  隐私自检脚本
#  扫描仓库内所有「已纳入版本控制」的文本文件，检查是否残留：
#    1) 中国大陆手机号（1[3-9] + 9 位数字）
#    2) 邮箱地址
#    3) 18 位身份证号
#    4) 绝对路径中的真实用户名（C:\Users\<用户名> / C:/Users/<用户名>）
#  任何命中都会使脚本以非零退出，用于在 CI 中阻断。
#  本地使用：bash scripts/privacy-check.sh
# ─────────────────────────────────────────────────────────────
set -uo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

# 只扫文本文件：排除常见二进制 / 锁文件，避免误报与乱码
files="$(git ls-files | grep -Evi '\.(png|jpe?g|gif|ico|pdf|zip|lock)$')"

hits=0

report() {
  local tag="$1" pattern="$2"
  local out
  out="$(printf '%s\n' "$files" | xargs -r grep -HInE "$pattern" 2>/dev/null || true)"
  if [ -n "$out" ]; then
    echo ""
    echo "──────────────────────────────────────────────"
    echo "[$tag] 疑似命中："
    echo "$out"
    hits=$((hits + 1))
  fi
}

report "手机号"   '1[3-9][0-9]{9}'
report "邮箱"     '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(com|cn|net|org|edu|io)'
report "身份证"   '[1-9][0-9]{5}(18|19|20)[0-9]{2}(0[1-9]|1[0-2])(0[1-9]|[12][0-9]|3[01])[0-9]{3}[0-9Xx]'
report "绝对路径" 'C:[\\/]Users[\\/][A-Za-z0-9._-]+'

echo ""
if [ "$hits" -eq 0 ]; then
  echo "✅ 隐私自检通过：未发现疑似个人信息。"
  exit 0
else
  echo "❌ 发现 $hits 类疑似个人信息，请删除或替换为占位符后再提交。"
  exit 1
fi
