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
    expect(markup.match(/data-sw-carousel-item/g)).toHaveLength(2);
    expect(markup).toContain('aria-label="Faces of Mission photographs"');
  });

  it('centres each photograph in its carousel item', async () => {
    const markup = await html;
    // A landscape frame is shorter than a portrait one, and a stretched item
    // would leave it at the top with the gap under it.
    const items =
      markup.match(/<[a-z]+[^>]*data-sw-carousel-item[^>]*>/g) ?? [];
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item).toContain('items-center');
      expect(item).toContain('justify-center');
    }
  });

  it('puts the collection id on the dialog root, where the runtime looks for it', async () => {
    const markup = await html;
    // The dialog runtime matches a trigger to the dialog ROOT's id, so the id
    // belongs on the root element and every trigger targets it.
    const root = markup.match(/<div[^>]*data-sw-dialog(?![\w-])[^>]*>/);
    expect(root?.[0]).toContain('id="gallery-faces-of-mission"');
    const triggers = markup.match(/data-sw-dialog-target-id="[^"]*"/g) ?? [];
    expect(triggers).toHaveLength(2);
    for (const trigger of triggers) {
      expect(trigger).toBe(
        'data-sw-dialog-target-id="gallery-faces-of-mission"',
      );
    }
  });

  it('counts the photographs in the caption', async () => {
    expect(await html).toContain('2 photographs');
  });
});
