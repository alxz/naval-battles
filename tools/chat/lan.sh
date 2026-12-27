#!/usr/bin/env bash
# A LAN game for the assistant's checks: the host on 4200, a door into its world on 4299 (this computer only), the page on 5199.
#   bash tools/chat/lan.sh          then open http://localhost:5199/?join=localhost:4200
#   curl -s -d "globalThis.__core.world.ships.length" localhost:4299
# Afterwards: pkill -f testHost.js; pkill -f "port 5199"
set -e
cd "$(dirname "$0")/../../client"
npx vite build --config vite.host.config.ts > /dev/null 2>&1
python3 - <<'P'
s = open('.host/lanHost.js').read()
i = s.index('function makeGame')
assert 'const core = new HostCore({' in s[i:]
s = s[:i] + s[i:].replace('const core = new HostCore({', 'const core = globalThis.__core = new HostCore({', 1)
s += "\nimport('node:http').then(h=>h.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{let o;try{o=eval(b)}catch(e){o='ERR '+e}r.end(JSON.stringify(o??null))})}).listen(4299,'127.0.0.1'));\n"
open('.host/testHost.js', 'w').write(s)
P
nohup node .host/testHost.js --port 4200 --seed 5150 --bots 25 --dir /tmp/lh > /tmp/lh.log 2>&1 &
curl -s -o /dev/null localhost:5199 || (nohup npx vite --port 5199 --strictPort > /tmp/vite.log 2>&1 &)
sleep 14
