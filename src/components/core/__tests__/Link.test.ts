import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Link from '../Link.astro';

describe('Link', () => {
  it('renders an anchor', async () => {
    expect(await renderAstro(Link, { href: '/about' })).toContain('<a');
  });

  it('adds target and rel for an external link and announces it', async () => {
    const html = await renderAstro(Link, {
      href: 'https://gcodes.io',
      external: true,
    });
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('(opens in a new tab)');
  });

  it('renders the button variant as a link', async () => {
    const html = await renderAstro(Link, {
      href: '/contact',
      variant: 'button',
    });
    expect(html).toContain('<a');
    expect(html).toContain('href="/contact"');
  });

  it('refuses an empty href', async () => {
    await expect(renderAstro(Link, { href: '#' })).rejects.toThrow();
  });
});
