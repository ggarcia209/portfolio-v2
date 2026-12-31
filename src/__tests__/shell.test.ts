import { describe, expect, it } from 'vitest';

import { renderAstro } from '../test-utils/render-astro';
import AboutPage from '../pages/about.astro';
import IndexPage from '../pages/index.astro';

describe('BaseLayout shell', () => {
  it('puts the skip link first in the body', async () => {
    const html = await renderAstro(IndexPage);
    const skipLink = html.indexOf('Skip to content');
    expect(skipLink).toBeGreaterThan(-1);
    expect(skipLink).toBeLessThan(html.indexOf('<header'));
    expect(html).toContain('href="#main"');
  });

  it('renders the primary navigation with the six routes', async () => {
    const html = await renderAstro(IndexPage);
    for (const label of [
      'Home',
      'Photography',
      'Services',
      'About Me',
      'Resources',
      'Contact',
    ]) {
      expect(html).toContain(label);
    }
  });

  it('marks the current route in the navigation', async () => {
    const html = await renderAstro(AboutPage);
    const navBlocks =
      html.match(/<nav aria-label="Primary"[\s\S]*?<\/nav>/g) ?? [];
    expect(navBlocks.length).toBeGreaterThan(0);
    for (const block of navBlocks) {
      expect(block.match(/aria-current="page"/g)).toHaveLength(1);
    }
  });

  it('renders the main landmark and the footer', async () => {
    const html = await renderAstro(IndexPage);
    expect(html).toContain('id="main"');
    expect(html).toContain('<footer');
    expect(html).toContain(
      'Copyright © Gilberto Garcia 2027 · All Rights Reserved',
    );
  });
});
