// E1-4 (your wish 15 Dec): one start for the server side: `npm run serve [-- host options] [--rebuild]`.
// It builds the game (dist/) and the LAN host (.host/), then runs the host; the host serves the start page of the game (TO BATTLE! /
// ARENA / LAN), Solo and the arena run in the browser, LAN captains join the host. When the host ends with the code 42 (the gears item
// "restart server") it is started again, a new world and the lobby; with --rebuild the game and the host are built again first (new code).
// Ctrl+C ends everything. Host options (--port, --seed, --side, --bots ...) go to the host as they are: see host/lanHost.ts.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const RESTART_CODE = 42;
const args = process.argv.slice(2);
const rebuild = args.includes('--rebuild');
const hostArgs = args.filter((a) => a !== '--rebuild');

function build() {
  for (const config of [[], ['--config', 'vite.host.config.ts']]) {
    const r = spawnSync('npx', ['vite', 'build', ...config], { stdio: 'inherit', shell: true });
    if (r.status !== 0) {
      console.error('the build failed: the host is not started');
      process.exit(r.status ?? 1);
    }
  }
}

build();
for (;;) {
  if (!existsSync('.host/lanHost.js')) {
    console.error('.host/lanHost.js is missing');
    process.exit(1);
  }
  const r = spawnSync('node', ['.host/lanHost.js', ...hostArgs], { stdio: 'inherit' });
  if (r.status === RESTART_CODE) {
    console.log(rebuild ? '--- restart asked: building again, then the host starts afresh ---' : '--- restart asked: the host starts afresh ---');
    if (rebuild) build();
    continue;
  }
  process.exit(r.status ?? 0);
}
