import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Stack from '../Stack.astro';

describe('Stack', () => {
  it('renders a column flex container with the gap token', async () => {
    const html = await renderAstro(Stack, { gap: 'lg' });
    expect(html).toContain('flex-col');
    expect(html).toContain('gap-stack-lg');
  });

  it('only wraps in a row', async () => {
    expect(await renderAstro(Stack, { wrap: true })).not.toContain('flex-wrap');
    expect(
      await renderAstro(Stack, { direction: 'row', wrap: true }),
    ).toContain('flex-wrap');
  });

  it('renders the requested element', async () => {
    expect(await renderAstro(Stack, { as: 'ul' })).toContain('<ul');
  });
});
