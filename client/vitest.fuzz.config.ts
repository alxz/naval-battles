// AU2-2: `npm run fuzz`: random orders (fuzz/*.fuzz.ts) on the real map. Not a part of `npm test`: it takes minutes.
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { env: { VITE_SEA: 'caribbean' }, include: ['fuzz/*.fuzz.ts'], testTimeout: 3_600_000 } });
