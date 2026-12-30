import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Quote from '../Quote.astro';

describe('Quote', () => {
  it('renders figure, blockquote and figcaption', async () => {
    const html = await renderAstro(Quote, { attribution: 'David Tian' });
    expect(html).toContain('<figure');
    expect(html).toContain('<blockquote');
    expect(html).toContain('<figcaption');
    expect(html).toContain('David Tian');
  });

  it('renders every paragraph', async () => {
    const html = await renderAstro(Quote, { paragraphs: ['First', 'Second'] });
    expect(html).toContain('First');
    expect(html).toContain('Second');
  });

  it('renders the credit link', async () => {
    const html = await renderAstro(Quote, {
      source: {
        label: 'AngelList.co',
        href: 'https://angel.co/u/gilbertogarcia209',
      },
    });
    expect(html).toContain('AngelList.co');
    expect(html).toContain('https://angel.co/u/gilbertogarcia209');
  });

  it('carries no border class', async () => {
    expect(await renderAstro(Quote, { attribution: 'David Tian' })).not.toMatch(
      /border-/,
    );
  });
});
