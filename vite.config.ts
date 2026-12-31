import { smrt } from '@happyvertical/smrt-core/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    sveltekit({ adapter: adapter(), preprocess: vitePreprocess() }),
    smrt({
      objectsDir: 'src/lib/models',
      // The app hosts its local models only. An explicit list disables the
      // preset's implicit exposure of package models from a Cookbook.
      expose: [],
      exclude: ['**/*.test.ts', '**/*.spec.ts'],
    }),
  ],
});
