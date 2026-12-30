import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Text from '../Text.astro';

describe('Text', () => {
  it('renders a p by default', async () => {
    expect(await renderAstro(Text)).toContain('<p');
  });

  it('renders the requested element', async () => {
    expect(await renderAstro(Text, { as: 'span' })).toContain('<span');
  });

  it('defaults tone to default', async () => {
    expect(await renderAstro(Text)).toContain('text-foreground');
  });

  it('maps tone to its token class', async () => {
    const html = await renderAstro(Text, { tone: 'subheader' });
    expect(html).toContain('text-subheader-foreground');
  });

  it('maps size and caps the measure for prose', async () => {
    const html = await renderAstro(Text, { size: 'body-lg', prose: true });
    expect(html).toContain('text-body-lg');
    expect(html).toContain('max-w-measure');
  });
});
