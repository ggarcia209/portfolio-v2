import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Main from '../Main.astro';

describe('Main', () => {
  it('renders the main landmark with the id the skip link targets', async () => {
    const html = await renderAstro(Main);
    expect(html).toContain('<main');
    expect(html).toContain('id="main"');
  });

  it('takes another id', async () => {
    expect(await renderAstro(Main, { id: 'content' })).toContain(
      'id="content"',
    );
  });
});
