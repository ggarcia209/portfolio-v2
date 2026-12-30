import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Type-aware rules run on TypeScript sources only: Astro components and the
// plain JS config files are not part of the TypeScript program.
const typescriptFiles = ['**/*.{ts,tsx,mts,cts}'];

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
  ...tseslint.configs.strictTypeChecked.map((config) => ({
    ...config,
    files: typescriptFiles,
  })),
  {
    name: 'portfolio-v2/type-aware-options',
    files: typescriptFiles,
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  ...astro.configs.recommended,
  ...astro.configs['jsx-a11y-strict'],
  {
    name: 'portfolio-v2/limits',
    rules: {
      complexity: ['error', { max: 12 }],
      'max-depth': ['error', { max: 4 }],
      'max-lines': ['error', 500],
    },
  },
  // Prettier owns formatting; switch off the rules that would fight it.
  prettier,
);
