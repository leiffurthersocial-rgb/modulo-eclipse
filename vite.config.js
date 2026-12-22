import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the build works from any folder or sub-path
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] } },
    },
  },
  test: { include: ['tests/**/*.test.js'], environment: 'node' },
});
