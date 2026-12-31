import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import SiteFooter from '../SiteFooter.astro';

describe('SiteFooter', () => {
  it('renders the copyright line verbatim', async () => {
    const html = await renderAstro(SiteFooter);
    expect(html).toContain(
      'Copyright © Gilberto Garcia 2027 · All Rights Reserved',
    );
  });

  it('centres the footer text at every width', async () => {
    const html = await renderAstro(SiteFooter);
    const inner = /<div class="([^"]*)"/.exec(html)?.[1] ?? '';

    expect(inner).toContain('text-center');
    expect(inner).toContain('items-center');
    // No left-aligned, edge-to-edge row once the viewport widens.
    expect(inner).not.toContain('md:text-left');
    expect(inner).not.toContain('md:justify-between');
  });

  it('renders optional links', async () => {
    const html = await renderAstro(SiteFooter, {
      links: [{ href: '/contact', label: 'Contact' }],
    });
    expect(html).toContain('href="/contact"');
  });
});
