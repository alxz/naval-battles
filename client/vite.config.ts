import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: {
    // Lets the iPad and the MacBook open the game over the local network.
    host: true,
    port: 5173,
  },
  build: {
    // E2-2 (your note 16 Dec: "Some chunks are larger than 1600 kB"): Phaser (about 1.2 MB) goes into its own file, the game into
    // another. The browser keeps Phaser in its cache when only the game changes. The game file is still over 1 MB (the map data
    // is in it), so the warning limit is set above it.
    chunkSizeWarningLimit: 1600,
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] },
      },
    },
  },
  test: {
    // The unit tests of the old rules run on the old test sea (6 x 4 km, data/islands.json); the game, the arena and the builds use the Caribbean map (D83). Tests of the map itself: map.test.ts.
    env: { VITE_SEA: 'test' },
    // Review 22 Nov: the scenario tests run several game minutes; on a slow machine (Brainbox) 5 s was too short.
    testTimeout: 60000, // 29 Dec: 90 s were too short for one arena on the Windows PC with everything running at once; the long tests have 300 s of their own
  },
});
