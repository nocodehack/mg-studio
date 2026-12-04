#!/bin/sh
# MG Studio on macOS / Linux: sh start.sh, then open http://127.0.0.1:4400
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "MG Studio needs Node.js 22 or newer: https://nodejs.org"; exit 1; }
( sleep 3; (command -v open >/dev/null && open http://127.0.0.1:4400) || (command -v xdg-open >/dev/null && xdg-open http://127.0.0.1:4400) ) &
exec node server.mjs --port 4400
