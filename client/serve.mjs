// E1-4 (your wish 15 Dec): one start for the server side: `npm run serve [-- host options] [--rebuild]`.
// It builds the game (dist/) and the LAN host (.host/), then runs the host; the host serves the start page of the game (TO BATTLE! /
// ARENA / LAN), Solo and the arena run in the browser, LAN captains join the host. When the host ends with the code 42 (the gears item
// "restart server") it is started again, a new world and the lobby; with --rebuild the game and the host are built again first (new code).
// `--no-build` skips the first build when dist/ and .host/ exist. E1-5a: the host keeps its settings (bots, speed, seed, side) in host-logs/host-settings.json
// and has an admin page /admin: no other options are needed, `npm run serve` is the one way to start. Ctrl+C ends everything. Host options (--port, --seed, --side, --bots ...) go to the host as they are: see host/lanHost.ts.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const RESTART_CODE = 42;
// AUD-1a: a host that ran this long and then ended with an error is started again (a new sea, the lobby). One that ends at once is not: it
// would only fail again and again (the port is taken, a broken build).
const CRASH_AFTER_MS = 30000;
const args = process.argv.slice(2);
const rebuild = args.includes('--rebuild');
const noBuild = args.includes('--no-build'); // E1-5a: the game and the host are built already (a quick start)
const hostArgs = args.filter((a) => a !== '--rebuild' && a !== '--no-build');

function build() {
  for (const config of [[], ['--config', 'vite.host.config.ts']]) {
    const r = spawnSync('npx', ['vite', 'build', ...config], { stdio: 'inherit', shell: true });
    if (r.status !== 0) {
      console.error('the build failed: the host is not started');
      process.exit(r.status ?? 1);
    }
  }
}

if (noBuild && existsSync('dist/index.html') && existsSync('.host/lanHost.js')) console.log('--no-build: the game and the host are used as they are');
else build();
for (;;) {
  if (!existsSync('.host/lanHost.js')) {
    console.error('.host/lanHost.js is missing');
    process.exit(1);
  }
  const startedAt = Date.now();
  const r = spawnSync('node', ['.host/lanHost.js', ...hostArgs], { stdio: 'inherit' });
  if (r.status === RESTART_CODE) {
    console.log(rebuild ? '--- restart asked: building again, then the host starts afresh ---' : '--- restart asked: the host starts afresh ---');
    if (rebuild) build();
    continue;
  }
  if (r.status !== null && r.status !== 0 && Date.now() - startedAt >= CRASH_AFTER_MS) {
    console.error(`--- the host ended with an error (code ${r.status}; see HOST CRASHED in its log): it starts afresh ---`);
    continue;
  }
  process.exit(r.status ?? 0);
}
