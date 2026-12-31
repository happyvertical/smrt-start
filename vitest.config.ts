import { smrtVitestPlugin } from '@happyvertical/smrt-vitest';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    sveltekit({ preprocess: vitePreprocess() }),
    smrtVitestPlugin({
      include: ['src/lib/models/**/*.ts'],
      exclude: ['**/*.d.ts', '**/node_modules/**', '**/dist/**'],
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
