import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import PhotoGallery from '../PhotoGallery.astro';

const photos = [
  {
    src: 'https://example.test/1.jpg',
    alt: 'Faces of Mission, photograph 1',
    width: 1000,
    height: 1500,
  },
  {
    src: 'https://example.test/2.jpg',
    alt: 'Faces of Mission, photograph 2',
    width: 1000,
    height: 1500,
  },
];

describe('PhotoGallery', () => {
  const html = renderAstro(PhotoGallery, {
    collection: 'faces-of-mission',
    title: 'Faces of Mission',
    photos,
  });

  it('renders a thumbnail per photograph with its alt text and dimensions', async () => {
    const markup = await html;
    expect(markup.match(/data-gallery-trigger/g)).toHaveLength(2);
    expect(markup).toContain('alt="Faces of Mission, photograph 1"');
    expect(markup).toContain('width="1000"');
  });

  it('scopes one dialog and one carousel to the collection', async () => {
    const markup = await html;
    expect(markup).toContain('id="gallery-faces-of-mission"');
    expect(markup.match(/data-sw-carousel-item/g)).toHaveLength(2);
    expect(markup).toContain('aria-label="Faces of Mission photographs"');
  });

  it('counts the photographs in the caption', async () => {
    expect(await html).toContain('2 photographs');
  });
});
