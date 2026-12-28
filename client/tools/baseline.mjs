// AU2-2: did a change alter the play? Two arenas with fixed seeds, and a fingerprint of each log against tools/baseline.json.
//   npm run baseline              the same play, or not
//   npm run baseline -- --write   the play was changed on purpose: keep the new fingerprints
// A fingerprint is a hash of the log without the lines that differ every time (the time of the start, the label of the build).
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FILE = 'tools/baseline.json';
const kept = JSON.parse(readFileSync(FILE, 'utf8'));
const node = process.execPath;

/** The log without what differs from run to run. */
export function clean(text) {
  return text
    .split('\n')
    .filter((line) => !/(^| )started|build:/.test(line))
    .map((line) => line.replace(/"build":"[^"]*"/, ''))
    .join('\n');
}

const built = spawnSync(node, ['node_modules/vite/bin/vite.js', 'build', '--config', 'vite.headless.config.ts'], { stdio: 'inherit' });
if (built.status !== 0) process.exit(built.status ?? 1);
const dir = mkdtempSync(join(tmpdir(), 'naval-baseline-'));
const seeds = Object.keys(kept.fingerprints);
console.log(`Two arenas of ${kept.minutes} minutes, seeds ${seeds.join(' and ')}: this takes some minutes. Logs: ${dir}`);
await Promise.all(
  seeds.map(
    (seed) =>
      new Promise((done, fail) => {
        const run = spawn(node, ['.headless/arena.js', '--minutes', String(kept.minutes), '--runs', '1', '--seed', seed, '--port', '0', '--dir', dir], { stdio: 'ignore' });
        run.on('exit', (code) => (code === 0 ? done() : fail(new Error(`the arena of seed ${seed} ended with ${code}`))));
      }),
  ),
);

let same = true;
let warnings = 0;
const now = {};
for (const seed of seeds) {
  const text = readFileSync(join(dir, readdirSync(dir).find((name) => name.endsWith(`seed${seed}.txt`))), 'utf8');
  now[seed] = createHash('sha256').update(clean(text)).digest('hex').slice(0, 16);
  const found = (text.match(/WARNING:/g) ?? []).length;
  warnings += found;
  const equal = now[seed] === kept.fingerprints[seed];
  same &&= equal;
  console.log(`seed ${seed}: ${now[seed]} ${equal ? 'the same play' : `CHANGED (was ${kept.fingerprints[seed]})`}, warnings ${found}`);
}
if (process.argv.includes('--write')) {
  writeFileSync(FILE, `${JSON.stringify({ ...kept, fingerprints: now }, null, 2)}\n`);
  console.log(`${FILE} holds the new fingerprints.`);
} else if (!same) console.log('Changed on purpose? npm run baseline -- --write');
process.exit(warnings > 0 || (!same && !process.argv.includes('--write')) ? 1 : 0);
