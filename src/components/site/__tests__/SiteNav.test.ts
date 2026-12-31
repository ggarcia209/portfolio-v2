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

  it('matches the mockup: sticky bar, capsule inner, brand at the heading size', async () => {
    const html = await renderAstro(SiteNav, { items, currentPath: '/' });
    expect(html).toContain('sticky top-0');
    expect(html).toContain('bg-[color:var(--nav-bg)]');
    expect(html).toContain('border-[color:var(--nav-border)]');
    expect(html).toContain('min-h-[length:var(--nav-height)]');
    expect(html).toContain('max-w-ultra');
    expect(html).toContain('px-[length:var(--nav-padding-x)]');
    expect(html).toContain('justify-between');
    expect(html).toContain('text-h3');
    expect(html).toContain('font-bold');
    expect(html).toContain('tracking-display');
  });

  it('lays the links out in a row, not a column', async () => {
    const html = await renderAstro(SiteNav, { items, currentPath: '/' });
    expect(html).toContain('flex-row');
    expect(html).not.toContain('flex-col');
  });

  it('styles the links and the current item to the mockup', async () => {
    const html = await renderAstro(SiteNav, { items, currentPath: '/' });
    expect(html).toContain('min-h-[length:var(--nav-min-height)]');
    expect(html).toContain('rounded-control');
    expect(html).toContain('px-[length:var(--nav-link-padding-x)]');
    expect(html).toContain('text-[color:var(--nav-link-active)]');
    expect(html).toContain('text-[color:var(--nav-link)]');
    expect(html).not.toMatch(/text-decoration|underline underline/);
  });
});
