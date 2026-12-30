import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import ThemeScript from '../ThemeScript.astro';

describe('ThemeScript', () => {
  it('renders a script element for the system theme', async () => {
    expect(await renderAstro(ThemeScript)).toContain('<script');
  });
});
