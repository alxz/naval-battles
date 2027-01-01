#!/usr/bin/env bash
# All the checks before a delivery, one after another (about 35 minutes). Start it in the background from anywhere:
#   (setsid nohup bash tools/chat/checks.sh >/dev/null 2>&1 &)          everything
#   (setsid nohup bash tools/chat/checks.sh quick >/dev/null 2>&1 &)    no arenas, no fuzz: when neither sim/ nor commands nor net/ changed
# Results: /tmp/checks/result, one "name code" a line, last line END. 0 is good. The logs lie beside it.
# The old results are removed first: a result of yesterday once passed for one of today.
D=/tmp/checks
rm -rf "$D"; mkdir -p "$D"
cd "$(dirname "$0")/../../client" || exit 1
run() { local name=$1; shift; "$@" >"$D/$name.log" 2>&1; echo "$name $?" >>"$D/result"; }
run test npm test
run tsc npx tsc --noEmit
run tsc-node npx tsc --noEmit -p tsconfig.node.json
run build npm run build
run build-test npm run build:test
run build-host npx vite build --config vite.host.config.ts
if [ "$1" != quick ]; then
  run baseline npm run baseline
  run fuzz npm run fuzz -- --minutes 12 --seeds 1,2,3
fi
echo END >>"$D/result"
