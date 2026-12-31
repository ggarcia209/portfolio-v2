import { initThemeController } from '@starwind-ui/astro/theme';

/**
 * Starwind's storage key for the theme it resolved before first paint
 * (`DEFAULT_STORAGE_KEY` in @starwind-ui/runtime).
 *
 * `ThemeInitScript` writes the theme it applied here. The site has no theme
 * control and no stored preference, so the key is cleared rather than kept:
 * the operating system setting is the only theme source.
 */
const STORAGE_KEY = 'colorTheme';

/**
 * Follow the operating system colour preference for the life of the page.
 *
 * `ThemeInitScript` in the document head applies the resolved theme before
 * first paint. It does not listen for a change to the system setting, and it
 * persists the resolved theme; this connects a controller with storage
 * disabled, so the theme updates on a system change and nothing is stored.
 */
export function applySystemTheme(): void {
  clearStoredPreference();
  initThemeController(document, { defaultTheme: 'system', storage: false });
}

/**
 * Remove any stored theme so a system change always wins.
 */
export function clearStoredPreference(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode, blocked cookies). The theme
    // still resolves from the system setting, so there is nothing to recover.
  }
}
