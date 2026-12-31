import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import PageHeading from '../PageHeading.astro';

describe('PageHeading', () => {
  it('renders an h1 at the display size', async () => {
    const html = await renderAstro(PageHeading);
    expect(html).toContain('<h1');
    expect(html).toContain('text-display');
  });
});
