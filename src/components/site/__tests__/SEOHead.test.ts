import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import SEOHead from '../SEOHead.astro';

describe('SEOHead', () => {
  it('renders the title verbatim', async () => {
    expect(await renderAstro(SEOHead, { title: 'gcodes.io' })).toContain(
      '<title>gcodes.io</title>',
    );
  });

  it('omits the description when absent and renders it when given', async () => {
    expect(await renderAstro(SEOHead, { title: 'x' })).not.toContain(
      'name="description"',
    );
    expect(
      await renderAstro(SEOHead, { title: 'x', description: 'A site' }),
    ).toContain('name="description" content="A site"');
  });

  it('emits robots when noindex is set', async () => {
    expect(await renderAstro(SEOHead, { title: 'x', noindex: true })).toContain(
      'name="robots" content="noindex"',
    );
  });
});
