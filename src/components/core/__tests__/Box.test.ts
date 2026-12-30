import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Box from '../Box.astro';

describe('Box', () => {
  it('renders a div by default', async () => {
    expect(await renderAstro(Box)).toContain('<div');
  });

  it('renders the requested element', async () => {
    expect(await renderAstro(Box, { as: 'article' })).toContain('<article');
  });

  it('applies padding, background and radius tokens', async () => {
    const html = await renderAstro(Box, {
      padding: 'sm',
      background: 'card',
      radius: 'card',
    });
    expect(html).toContain('p-stack-md');
    expect(html).toContain('bg-card');
    expect(html).toContain('rounded-card');
  });

  it('forwards attributes', async () => {
    const html = await renderAstro(Box, { id: 'intro', 'data-testid': 'box' });
    expect(html).toContain('id="intro"');
    expect(html).toContain('data-testid="box"');
  });
});
