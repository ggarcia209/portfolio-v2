import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import SiteNav from '../SiteNav.astro';

const items = [
  { href: '/', label: 'Home' },
  { href: '/photography', label: 'Photography' },
  { href: '/services', label: 'Services' },
  { href: '/about', label: 'About Me' },
  { href: '/resources', label: 'Resources' },
  { href: '/contact', label: 'Contact' },
];

describe('SiteNav', () => {
  it('renders a labelled primary navigation with every route', async () => {
    const html = await renderAstro(SiteNav, { items, currentPath: '/' });
    expect(html).toContain('<header');
    expect(html).toContain('aria-label="Primary"');
    for (const item of items) expect(html).toContain(item.label);
  });

  it('marks the current path once', async () => {
    const html = await renderAstro(SiteNav, { items, currentPath: '/about' });
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('href="/about"');
  });

  it('links the brand home', async () => {
    const html = await renderAstro(SiteNav, { items, currentPath: '/' });
    expect(html).toContain('href="/"');
    expect(html).toContain('gcodes.io');
  });
});
