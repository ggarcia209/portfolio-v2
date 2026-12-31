import { describe, expect, it } from 'vitest';

import { renderAstro } from '../test-utils/render-astro';
import AboutPage from '../pages/about.astro';
import IndexPage from '../pages/index.astro';
import PhotographyPage from '../pages/photography.astro';
import ResourcesPage from '../pages/resources.astro';
import ServicesPage from '../pages/services.astro';

const pages = [
  { path: '/', page: IndexPage, heading: 'Gilberto Garcia' },
  { path: '/photography', page: PhotographyPage, heading: 'Photography' },
  { path: '/about', page: AboutPage, heading: 'About Me' },
  { path: '/resources', page: ResourcesPage, heading: 'Resources' },
  { path: '/services', page: ServicesPage, heading: 'Professional Services' },
];

describe('content pages', () => {
  it.each(pages)(
    '$path opens with its heading inside the shell',
    async ({ path, page, heading }) => {
      const html = await renderAstro(page);
      expect(html).toContain(heading);
      expect(html.match(/<h1/g)).toHaveLength(1);
      // One marker per rendered navigation: the phone disclosure and the row.
      const navBlocks =
        html.match(/<nav aria-label="Primary"[\s\S]*?<\/nav>/g) ?? [];
      expect(navBlocks.length).toBeGreaterThan(0);
      for (const block of navBlocks) {
        expect(block.match(/aria-current="page"/g)).toHaveLength(1);
      }
      expect(html).toContain(`href="${path}"`);
      expect(html).toContain('id="main"');
    },
  );

  it('keeps the page surface heroes off the hero-photograph tokens', async () => {
    // The Home page carries the brand hero, which is the one place the
    // hero-photograph tokens belong; the other pages keep their subtitles on
    // the page surface.
    for (const { path, page } of pages.filter((entry) => entry.path !== '/')) {
      const html = await renderAstro(page);
      expect(html, path).not.toContain('color-hero-foreground');
    }
  });
});
