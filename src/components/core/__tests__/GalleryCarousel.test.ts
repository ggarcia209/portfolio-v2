import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import GalleryCarousel from '../GalleryCarousel.astro';

const slides = [
  { src: 'https://example.test/one.jpg', alt: 'A portrait' },
  { src: 'https://example.test/two.jpg', alt: 'A street scene' },
];

describe('GalleryCarousel', () => {
  it('renders every slide with its alt text', async () => {
    const html = await renderAstro(GalleryCarousel, {
      slides,
      label: 'Portraits',
    });
    expect(html).toContain('alt="A portrait"');
    expect(html).toContain('alt="A street scene"');
  });

  it('names the controls and the region', async () => {
    const html = await renderAstro(GalleryCarousel, {
      slides,
      label: 'Portraits',
    });
    expect(html).toContain('aria-label="Portraits"');
    expect(html).toContain('aria-label="Previous photo"');
    expect(html).toContain('aria-label="Next photo"');
  });
});
