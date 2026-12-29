#!/bin/zsh
# 数独道场 · Sudoku Dojo — 本地启动脚本
# 用法: ./start.sh [port]   (默认 8941)
set -e
PORT="${1:-8941}"
ROOT="$(cd "$(dirname "$0")" && pwd)"

# 已在我处运行则直接打开
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo "✓ 端口 $PORT 已在服务"
else
  echo "→ 启动 serve.py :$PORT (no-cache)"
  python3 "$ROOT/serve.py" $PORT "$ROOT" >/tmp/sudoku-dojo-http.log 2>&1 &
  sleep 1
fi

URL="http://localhost:$PORT/app/index.html"
echo "✓ 打开 $URL"
open "$URL" 2>/dev/null || true