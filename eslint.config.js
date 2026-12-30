import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    name: 'portfolio-v2/ignores',
    ignores: ['.astro/', 'coverage/', 'dist/', 'node_modules/'],
  },
  {
    name: 'portfolio-v2/language-options',
    languageOptions: {
      // Astro frontmatter and configs run in Node, components in the browser.
      globals: { ...globals.browser, ...globals.node },
    },
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
);
