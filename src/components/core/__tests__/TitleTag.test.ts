import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import TitleTag from '../TitleTag.astro';

describe('TitleTag', () => {
  it('renders the title verbatim', async () => {
    expect(await renderAstro(TitleTag, { title: 'gcodes.io' })).toContain(
      '<title>gcodes.io</title>',
    );
  });
});
