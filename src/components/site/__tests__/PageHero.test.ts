import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import PageHero from '../PageHero.astro';

describe('PageHero', () => {
  it('renders the heading as the page h1 with its subtitle on the page surface', async () => {
    const html = await renderAstro(PageHero, {
      heading: 'Photography',
      headingId: 'photography-heading',
      subtitle: 'Welcome to my photography page!',
    });
    expect(html).toContain('<h1');
    expect(html).toContain('Photography');
    expect(html).toContain('text-subheader-foreground');
    expect(html).not.toContain('hero-foreground');
  });

  it('puts the caller’s id on the h1 so a section can point at it', async () => {
    const html = await renderAstro(PageHero, {
      heading: 'Photography',
      headingId: 'photography-heading',
    });
    expect(html).toContain('id="photography-heading"');
  });
});
