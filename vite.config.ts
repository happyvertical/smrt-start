import { smrt } from '@happyvertical/smrt-core/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

import { notesEnabled } from './src/lib/features.ts';

export default defineConfig({
  plugins: [
    sveltekit({ adapter: adapter(), preprocess: vitePreprocess() }),
    smrt({
      objectsDir: 'src/lib/models',
      // The Notes example is built only while `notesEnabled()` (see features.ts).
      exclude: [
        '**/*.test.ts',
        '**/*.spec.ts',
        ...(notesEnabled() ? [] : ['**/Note.ts']),
      ],
    }),
  ],
});
