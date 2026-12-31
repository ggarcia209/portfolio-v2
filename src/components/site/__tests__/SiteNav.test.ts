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

  it('marks the current path once in each navigation', async () => {
    const html = await renderAstro(SiteNav, { items, currentPath: '/about' });
    // The phone panel and the desktop row are alternative renderings of the
    // same list; only one of them is on screen at any width.
    const navBlocks =
      html.match(/<nav aria-label="Primary"[\s\S]*?<\/nav>/g) ?? [];
    expect(navBlocks).toHaveLength(2);
    for (const block of navBlocks) {
      expect(block.match(/aria-current="page"/g)).toHaveLength(1);
      expect(block).toContain('href="/about"');
    }
  });

  it('collapses the links behind a disclosure on small screens', async () => {
    const html = await renderAstro(SiteNav, { items, currentPath: '/' });
    // A details element needs no JavaScript, unlike the section jump dropdowns.
    expect(html).toContain('<details');
    expect(html).toContain('<summary');
    expect(html).toContain('Menu');
    expect(html).toContain('sm:hidden');
    // The panel hangs under the bar at full width, not as a floating menu.
    expect(html).toContain('absolute inset-x-0 top-full');
    expect(html).not.toContain('data-slot="dropdown-content"');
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
    // One row: the bar itself no longer wraps the links onto a second line.
    expect(html).not.toContain('flex-wrap items-center justify-between');
    expect(html).toContain('hidden sm:block');
    expect(html).toContain('text-h3');
    expect(html).toContain('font-bold');
    expect(html).toContain('tracking-display');
  });

  it('lays the desktop links out in a row and the phone panel in a column', async () => {
    const html = await renderAstro(SiteNav, { items, currentPath: '/' });
    const [panel, row] =
      html.match(/<nav aria-label="Primary"[\s\S]*?<\/nav>/g) ?? [];
    expect(panel).toContain('flex-col');
    expect(row).toContain('flex-row');
    expect(row).toContain('flex-wrap');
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
