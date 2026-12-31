import { describe, expect, it } from 'vitest';

import { renderAstro } from '../test-utils/render-astro';
import AboutPage from '../pages/about.astro';
import PhotographyPage from '../pages/photography.astro';
import ResourcesPage from '../pages/resources.astro';
import ServicesPage from '../pages/services.astro';

const pages = [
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
      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      expect(html).toContain(`href="${path}"`);
      expect(html).toContain('id="main"');
    },
  );

  it('keeps the page subtitles off the hero-only tokens', async () => {
    for (const { page } of pages) {
      const html = await renderAstro(page);
      expect(html).not.toContain('hero-foreground');
    }
  });
});
