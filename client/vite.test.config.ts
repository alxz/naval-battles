// `npm run build:test`: one HTML file with everything inside (code, pictures, sounds, fonts),
// for testers. It opens from the disk with a double click: no web server, no Python, no Node.
// No tuning panel; the version shows in a corner. Output: dist-test/naval-battles-test-<date>.html
import { renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { BUILD_LABEL } from './src/view/buildLabel';

const two = (n: number): string => String(n).padStart(2, '0');
const now = new Date();
const stamp = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}`;
const info = `${BUILD_LABEL} · ${stamp.slice(0, 10)} ${stamp.slice(11, 13)}:${stamp.slice(13)}`;

export default defineConfig({
  define: {
    'import.meta.env.VITE_TEST_BUILD': JSON.stringify('1'),
    'import.meta.env.VITE_BUILD_INFO': JSON.stringify(info),
  },
  resolve: {
    alias: [
      { find: /^\.\/assetSource$/, replacement: fileURLToPath(new URL('./src/assetSource.inline.ts', import.meta.url)) },
      { find: /^\.\/kidsSource$/, replacement: fileURLToPath(new URL('./src/kidsSource.inline.ts', import.meta.url)) }, // KID-1: the guide inside the one file
    ],
  },
  // The assets are inside the page; the public folder is not copied next to it.
  publicDir: false,
  build: {
    outDir: 'dist-test',
    emptyOutDir: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    chunkSizeWarningLimit: 20000,
    sourcemap: false,
  },
  plugins: [
    viteSingleFile(),
    {
      name: 'name-the-test-page',
      closeBundle() {
        renameSync('dist-test/index.html', `dist-test/naval-battles-test-${stamp}.html`);
        console.log(`\n  test build: dist-test/naval-battles-test-${stamp}.html  (${info})\n`);
      },
    },
  ],
});
