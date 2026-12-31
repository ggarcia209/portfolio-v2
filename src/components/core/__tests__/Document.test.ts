import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Document from '../Document.astro';

describe('Document', () => {
  it('renders a document with a language, a charset and a viewport', async () => {
    // The container API renders a fragment, so the doctype is asserted against
    // the built page rather than here.
    const html = await renderAstro(Document);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('charset="utf-8"');
    expect(html).toContain('name="viewport"');
  });

  it('takes a language tag', async () => {
    expect(await renderAstro(Document, { lang: 'es' })).toContain(
      '<html lang="es">',
    );
  });

  it('renders the favicons in the head', async () => {
    const html = await renderAstro(Document);
    expect(html).toContain('favicon.ico');
    expect(html).toContain('favicon.svg');
  });
});
