import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import SiteFooter from '../SiteFooter.astro';

describe('SiteFooter', () => {
  it('renders the copyright line verbatim', async () => {
    const html = await renderAstro(SiteFooter);
    expect(html).toContain(
      'Copyright © Gilberto Garcia 2022 · All Rights Reserved',
    );
  });

  it('renders optional links', async () => {
    const html = await renderAstro(SiteFooter, {
      links: [{ href: '/contact', label: 'Contact' }],
    });
    expect(html).toContain('href="/contact"');
  });
});
