import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import LinkTag from '../LinkTag.astro';

describe('LinkTag', () => {
  it('renders a link with its relationship and destination', async () => {
    const html = await renderAstro(LinkTag, {
      rel: 'canonical',
      href: 'https://gcodes.io/',
    });
    expect(html).toContain('rel="canonical"');
    expect(html).toContain('href="https://gcodes.io/"');
  });

  it('renders an icon with type and sizes', async () => {
    const html = await renderAstro(LinkTag, {
      rel: 'icon',
      href: '/favicon.ico',
      type: 'image/x-icon',
      sizes: '32x32',
    });
    expect(html).toContain('type="image/x-icon"');
    expect(html).toContain('sizes="32x32"');
  });
});
