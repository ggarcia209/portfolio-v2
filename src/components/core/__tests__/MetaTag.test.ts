import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import MetaTag from '../MetaTag.astro';

describe('MetaTag', () => {
  it('renders a named meta tag', async () => {
    const html = await renderAstro(MetaTag, {
      name: 'description',
      content: 'A site',
    });
    expect(html).toContain('name="description"');
    expect(html).toContain('content="A site"');
  });

  it('renders a property meta tag', async () => {
    const html = await renderAstro(MetaTag, {
      property: 'og:title',
      content: 'gcodes.io',
    });
    expect(html).toContain('property="og:title"');
  });
});
