import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Form from '../Form.astro';

describe('Form', () => {
  it('renders a form posting to its action', async () => {
    const html = await renderAstro(Form, { action: '/api/inquiry' });
    expect(html).toContain('<form');
    expect(html).toContain('action="/api/inquiry"');
    expect(html).toContain('method="post"');
  });
});
