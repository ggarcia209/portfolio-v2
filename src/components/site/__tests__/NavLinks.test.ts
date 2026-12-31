import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import NavLinks from '../NavLinks.astro';

const items = [
  { href: '/', label: 'Home' },
  { href: '/photography', label: 'Photography' },
  { href: '/about', label: 'About Me' },
];

describe('NavLinks', () => {
  it('renders every route as a link', async () => {
    const html = await renderAstro(NavLinks, { items, currentPath: '/' });
    for (const item of items) {
      expect(html).toContain(`href="${item.href}"`);
      expect(html).toContain(item.label);
    }
  });

  it('marks only the current route', async () => {
    const html = await renderAstro(NavLinks, {
      items,
      currentPath: '/about/',
    });
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/href="\/about"[^>]*aria-current="page"/);
  });

  it('reads as a row by default and a column when asked', async () => {
    const row = await renderAstro(NavLinks, {
      items,
      currentPath: '/',
      wrap: true,
    });
    expect(row).toContain('flex-row');
    expect(row).toContain('flex-wrap');

    const column = await renderAstro(NavLinks, {
      items,
      currentPath: '/',
      direction: 'column',
    });
    expect(column).toContain('flex-col');
    expect(column).not.toContain('flex-wrap');
  });

  it('sizes the links to the nav tokens without underlining them', async () => {
    const html = await renderAstro(NavLinks, { items, currentPath: '/' });
    expect(html).toContain('min-h-[length:var(--nav-min-height)]');
    expect(html).toContain('rounded-control');
    expect(html).toContain('text-[color:var(--nav-link)]');
    expect(html).not.toMatch(/underline underline/);
  });
});
