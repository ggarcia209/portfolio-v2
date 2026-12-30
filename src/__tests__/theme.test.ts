import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const initThemeController = vi.fn();

vi.mock('@starwind-ui/astro/theme', () => ({
  initThemeController: (...args: unknown[]) =>
    initThemeController(...args) as unknown,
}));

const { applySystemTheme, clearStoredPreference } =
  await import('../scripts/theme');

describe('system theme', () => {
  const removed: string[] = [];

  beforeEach(() => {
    removed.length = 0;
    initThemeController.mockClear();
    globalThis.document = { documentElement: {} } as unknown as Document;
    globalThis.window = {
      localStorage: {
        removeItem: (key: string) => {
          removed.push(key);
        },
      },
    } as unknown as Window & typeof globalThis;
  });

  afterEach(() => {
    delete (globalThis as { document?: unknown }).document;
    delete (globalThis as { window?: unknown }).window;
  });

  it('removes any stored theme so the system setting wins', () => {
    clearStoredPreference();
    expect(removed).toContain('starwind-theme');
  });

  it('connects a controller that follows the system setting and stores nothing', () => {
    applySystemTheme();
    expect(initThemeController).toHaveBeenCalledWith(document, {
      defaultTheme: 'system',
      storage: false,
    });
  });
});
