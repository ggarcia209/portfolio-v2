import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Type-aware rules run on TypeScript sources only: Astro components and the
// plain JS config files are not part of the TypeScript program.
const typescriptFiles = ['**/*.{ts,tsx,mts,cts}'];

// Raw HTML primitives belong to the core primitives: a page or a feature
// component composes them instead of rendering the element itself.
const htmlPrimitives = [
  'a',
  'article',
  'aside',
  'blockquote',
  'button',
  'code',
  'details',
  'div',
  'em',
  'figcaption',
  'figure',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'img',
  'input',
  'label',
  'li',
  'main',
  'nav',
  'ol',
  'p',
  'picture',
  'pre',
  'section',
  'select',
  'small',
  'span',
  'strong',
  'summary',
  'table',
  'textarea',
  'ul',
];

// The layout and the vendored Starwind components render elements directly.
const primitiveOwners = [
  'src/components/core/**',
  'src/layouts/**',
  'src/components/starwind/**',
];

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
    name: 'portfolio-v2/core-primitives-only',
    files: ['**/*.astro'],
    ignores: primitiveOwners,
    rules: {
      'no-restricted-syntax': [
        'error',
        ...htmlPrimitives.map((tag) => ({
          selector: `JSXElement[openingElement.name.name="${tag}"]`,
          message: `<${tag}> is a raw HTML primitive. Compose a component from src/components/core/ instead.`,
        })),
      ],
    },
  },
  // Prettier owns formatting; switch off the rules that would fight it.
  prettier,
);
