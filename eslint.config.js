import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Type-aware rules run on TypeScript sources only: Astro components and the
// plain JS config files are not part of the TypeScript program.
const typescriptFiles = ['**/*.{ts,tsx,mts,cts}'];

// Raw HTML belongs to the core package: only src/components/core/ renders
// elements, and every other component, layout and page composes them.
const corePackage = ['src/components/core/**'];

export default tseslint.config(
  {
    name: 'portfolio-v2/ignores',
    ignores: ['.astro/', 'coverage/', 'dist/', 'node_modules/'],
  },
  {
    name: 'portfolio-v2/server-globals',
    files: [
      // Astro frontmatter, endpoints, tool configs and tests run in Node.
      '**/*.astro',
      '**/*.{js,mjs,cjs}',
      '*.config.{ts,mts,cts}',
      'src/pages/**/*.{ts,tsx}',
      'src/**/*.{test,spec}.{ts,tsx}',
      'src/test-utils/**/*.{ts,tsx}',
    ],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    name: 'portfolio-v2/browser-globals',
    files: ['src/**/*.{ts,tsx}'],
    ignores: [
      'src/pages/**/*.{ts,tsx}',
      'src/**/*.{test,spec}.{ts,tsx}',
      'src/test-utils/**',
    ],
    languageOptions: {
      globals: { ...globals.browser },
    },
    rules: {
      // Client modules read config through import.meta.env, never Node globals.
      // `no-undef` is off for TypeScript, so name them explicitly.
      'no-restricted-globals': [
        'error',
        'Buffer',
        '__dirname',
        '__filename',
        'process',
        'require',
      ],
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
      'max-lines': [
        'error',
        { max: 500, skipBlankLines: true, skipComments: true },
      ],
    },
  },
  {
    name: 'portfolio-v2/core-package-only-markup',
    files: ['**/*.astro'],
    ignores: corePackage,
    rules: {
      // A lowercase element name is an HTML tag; a capitalised one is a
      // component. Nothing outside the core package may write a tag.
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'JSXElement[openingElement.name.type="JSXIdentifier"][openingElement.name.name=/^(?!slot$)[a-z]/]',
          message:
            'Raw HTML is only allowed in src/components/core/. Compose a core component instead.',
        },
      ],
    },
  },
  // Prettier owns formatting; switch off the rules that would fight it.
  prettier,
);
