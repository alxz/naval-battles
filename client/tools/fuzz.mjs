// AU2-2: random orders against the rules: `npm run fuzz`, or `npm run fuzz -- --minutes 20 --seeds 7,8 --only career`.
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const option = (name, usual) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : usual);
const minutes = option('minutes', '5');
const seeds = option('seeds', '1,2');
const only = option('only', '');
if (only && !['lan', 'career'].includes(only)) throw new Error('--only lan or --only career');
console.log(`Fuzz: ${minutes} minutes of the game, seeds ${seeds}${only ? `, only ${only}` : ''}`);
const run = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', '--config', 'vitest.fuzz.config.ts', ...(only ? [`fuzz/${only}.fuzz.ts`] : [])], { stdio: 'inherit', env: { ...process.env, FUZZ_MINUTES: minutes, FUZZ_SEEDS: seeds } });
process.exit(run.status ?? 1);
