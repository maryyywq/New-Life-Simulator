import { defineConfig } from 'vitest/config';

// base: './' uses relative paths so the site works on GitHub Pages
// at https://<user>.github.io/New-Life-Simulator/
export default defineConfig({
  base: './',
  test: { include: ['tests/**/*.test.ts'] },
});
