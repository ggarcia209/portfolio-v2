import { describe, expect, it } from 'vitest';

import { renderAstro } from '../test-utils/render-astro';
import AboutPage from '../pages/about.astro';
import ContactPage from '../pages/contact.astro';
import IndexPage from '../pages/index.astro';
import PhotographyPage from '../pages/photography.astro';
import ResourcesPage from '../pages/resources.astro';
import ServicesPage from '../pages/services.astro';

const routes = [
  { path: '/', page: IndexPage, heading: 'gcodes.io' },
  { path: '/photography', page: PhotographyPage, heading: 'Photography' },
  { path: '/services', page: ServicesPage, heading: 'Professional Services' },
  { path: '/about', page: AboutPage, heading: 'About Me' },
  { path: '/resources', page: ResourcesPage, heading: 'Resources' },
  { path: '/contact', page: ContactPage, heading: 'Contact' },
];

describe('routes', () => {
  it.each(routes)(
    'renders $path inside the shell',
    async ({ path, page, heading }) => {
      const html = await renderAstro(page);
      expect(html).toContain(heading);
      expect(html).toContain('id="main"');
      expect(html).toContain('aria-label="Primary"');
      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      expect(html).toContain(`href="${path}"`);
    },
  );
});
