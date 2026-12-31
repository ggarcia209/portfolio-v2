import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import SectionHeading from '../SectionHeading.astro';

describe('SectionHeading', () => {
  it('renders an h2 at the section size', async () => {
    const html = await renderAstro(SectionHeading);
    expect(html).toContain('<h2');
    expect(html).toContain('text-h2');
  });
});
