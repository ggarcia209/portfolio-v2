import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import ResourceCard from '../ResourceCard.astro';

describe('ResourceCard', () => {
  const resource = {
    title: 'The Go Programming Language',
    credit: 'Book by Alan A. A. Donovan and Brian W. Kernighan',
    description: 'An in-depth overview of Go.',
    url: 'https://www.gopl.io/',
  };

  it('names the resource and credits the source', async () => {
    const html = await renderAstro(ResourceCard, resource);
    expect(html).toContain('The Go Programming Language');
    expect(html).toContain('Book by Alan A. A. Donovan and Brian W. Kernighan');
  });

  it('links out safely with a label that names the destination', async () => {
    const html = await renderAstro(ResourceCard, resource);
    expect(html).toContain('href="https://www.gopl.io/"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('target="_blank"');
  });

  it('prints extra destinations beside the link', async () => {
    const html = await renderAstro(ResourceCard, {
      ...resource,
      alsoSee: [
        { label: "Blind's Top 75", href: 'https://www.teamblind.com/' },
      ],
    });
    expect(html).toContain('Top 75');
    expect(html).toContain('https://www.teamblind.com/');
  });
});
