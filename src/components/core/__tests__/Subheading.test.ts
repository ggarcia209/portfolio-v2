import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Subheading from '../Subheading.astro';

describe('Subheading', () => {
  it('renders an h3 at the subheading size', async () => {
    const html = await renderAstro(Subheading);
    expect(html).toContain('<h3');
    expect(html).toContain('text-h3');
  });
});
