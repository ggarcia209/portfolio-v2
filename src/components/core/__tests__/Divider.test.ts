import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Divider from '../Divider.astro';

describe('Divider', () => {
  it('renders a real separator with a spacing token', async () => {
    const html = await renderAstro(Divider, { spacing: 'lg' });
    expect(html).toContain('<hr');
    expect(html).toContain('my-stack-lg');
    expect(html).not.toContain('role="presentation"');
  });
});
