import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Grid from '../Grid.astro';

describe('Grid', () => {
  it('renders two equal tracks that collapse to one column', async () => {
    const html = await renderAstro(Grid);
    expect(html).toContain('grid');
    expect(html).toContain('grid-cols-1 md:grid-cols-2');
  });

  it('renders a single track when asked', async () => {
    expect(await renderAstro(Grid, { columns: 1 })).toContain('grid-cols-1');
  });

  it('forwards an aria-label', async () => {
    expect(await renderAstro(Grid, { 'aria-label': 'Projects' })).toContain(
      'aria-label="Projects"',
    );
  });
});
