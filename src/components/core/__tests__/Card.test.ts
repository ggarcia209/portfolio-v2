import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Card from '../Card.astro';

describe('Card', () => {
  it('renders an article carrying the card surface tokens', async () => {
    const html = await renderAstro(Card, {});

    expect(html).toContain('<article');
    expect(html).toContain('rounded-card');
    expect(html).toContain('border-[color:var(--card-border)]');
    expect(html).toContain('bg-[color:var(--card-bg)]');
    expect(html).toContain('p-[length:var(--card-padding)]');
  });

  it('lets a caller add its own layout classes', async () => {
    expect(await renderAstro(Card, { class: 'mt-stack-lg' })).toContain(
      'mt-stack-lg',
    );
  });

  it('renders the element it is asked for', async () => {
    const html = await renderAstro(Card, { as: 'li' });
    expect(html).toContain('<li');
    expect(html).not.toContain('<article');
  });
});
