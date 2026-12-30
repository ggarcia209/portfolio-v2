/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    // Page tests stay out of src/pages: Astro routes every file in that
    // directory, so a .test.ts there becomes a real endpoint.
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reportsDirectory: 'coverage',
      reporter: ['text', 'html'],
      include: ['src/**/*.{astro,ts,tsx}'],
      exclude: [
        'coverage/**',
        'node_modules/**',
        '**/*.d.ts',
        'src/test-utils/**',
        'src/**/*.{test,spec}.{ts,tsx}',
        // Starwind UI components are vendored by its CLI, not written here.
        'src/components/core/starwind/**',
      ],
      thresholds: {
        branches: 90,
        functions: 90,
        lines: 90,
        statements: 90,
      },
    },
  },
});
