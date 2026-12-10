// Builds the LAN host (host/lanHost.ts) into one file for Node: `npm run host`.
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    ssr: 'host/lanHost.ts',
    outDir: '.host',
    emptyOutDir: true,
    target: 'node20',
    minify: false,
  },
  logLevel: 'warn',
});
