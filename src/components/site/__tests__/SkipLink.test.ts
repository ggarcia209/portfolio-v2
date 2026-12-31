import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import SkipLink from '../SkipLink.astro';

describe('SkipLink', () => {
  it('links to the main landmark and hides until focused', async () => {
    const html = await renderAstro(SkipLink);
    expect(html).toContain('href="#main"');
    expect(html).toContain('Skip to content');
    expect(html).toContain('sr-only');
    expect(html).toContain('focus:not-sr-only');
  });

  it('takes another target and label', async () => {
    const html = await renderAstro(SkipLink, {
      target: 'content',
      label: 'Skip',
    });
    expect(html).toContain('href="#content"');
    expect(html).toContain('>Skip<');
  });
});
