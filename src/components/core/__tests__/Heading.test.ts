import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Heading from '../Heading.astro';

describe('Heading', () => {
  it('renders an h2 by default', async () => {
    expect(await renderAstro(Heading)).toContain('<h2');
  });

  it('renders the requested level', async () => {
    expect(await renderAstro(Heading, { as: 'h4' })).toContain('<h4');
  });

  it('keeps level and size separate', async () => {
    const html = await renderAstro(Heading, { as: 'h2', size: 'display' });
    expect(html).toContain('<h2');
    expect(html).toContain('text-display');
  });

  it('forwards id and class', async () => {
    const html = await renderAstro(Heading, {
      id: 'work',
      class: 'mt-stack-lg',
    });
    expect(html).toContain('id="work"');
    expect(html).toContain('mt-stack-lg');
  });
});
