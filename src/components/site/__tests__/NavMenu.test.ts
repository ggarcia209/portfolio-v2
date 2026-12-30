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
});
