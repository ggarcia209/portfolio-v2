import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import NavMenu from '../NavMenu.astro';

const items = [
  { href: '#current-events', label: 'Current Events' },
  { href: '#people', label: 'People' },
];

describe('NavMenu', () => {
  it('renders the trigger with its label', async () => {
    const html = await renderAstro(NavMenu, {
      label: 'Jump to section',
      items,
    });
    expect(html).toContain('Jump to section');
  });

  it('renders one link item per entry with the right href', async () => {
    const html = await renderAstro(NavMenu, {
      label: 'Jump to section',
      items,
    });
    expect(html).toContain('href="#current-events"');
    expect(html).toContain('href="#people"');
  });

  it('renders no list marker', async () => {
    expect(
      await renderAstro(NavMenu, { label: 'Jump to section', items }),
    ).not.toContain('<ul');
  });

  it('wraps the trigger only, and keeps the panel styles on the panel', async () => {
    const html = await renderAstro(NavMenu, {
      label: 'Jump to section',
      items,
    });
    const aroundTrigger = html.slice(0, html.indexOf('<button'));

    // The wrapper is as wide as the button, not as wide as its container.
    expect(aroundTrigger).toContain('inline-block');
    expect(aroundTrigger).not.toContain('--menu-bg');

    // The menu panel itself still reads the menu tokens.
    const panel =
      /<div[^>]*data-slot="dropdown-content"[^>]*>/.exec(html)?.[0] ?? '';
    expect(panel).toContain('--menu-bg');
    expect(panel).toContain('--menu-radius');
  });
});
