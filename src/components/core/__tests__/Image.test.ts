import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Image from '../Image.astro';

describe('Image', () => {
  const props = {
    src: 'https://example.test/photo.jpg',
    alt: 'A portrait',
    width: 1200,
    height: 800,
  };

  it('renders an img with its dimensions and alt text', async () => {
    const html = await renderAstro(Image, props);
    expect(html).toContain('<img');
    expect(html).toContain('alt="A portrait"');
    expect(html).toContain('width="1200"');
    expect(html).toContain('height="800"');
  });

  it('loads lazily by default and eagerly when asked', async () => {
    expect(await renderAstro(Image, props)).toContain('loading="lazy"');
    expect(await renderAstro(Image, { ...props, loading: 'eager' })).toContain(
      'loading="eager"',
    );
  });
});
