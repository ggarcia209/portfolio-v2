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

  it('sets the pull quote larger, on the heading ink', async () => {
    const html = await renderAstro(Quote, {
      centered: true,
      variant: 'pull',
      paragraphs: ['The future belongs to those who prepare for it today'],
      attribution: '- Malcom X',
    });
    const blockquote = /<blockquote[^>]*>/.exec(html)?.[0] ?? '';

    expect(blockquote).toContain('--card-intro-quote-size');
    expect(blockquote).toContain('--card-intro-quote-line-height');
    expect(blockquote).toContain('--card-intro-quote-fg');
    expect(blockquote).not.toContain('--quote-font-size');
  });

  it('keeps the attribution muted in every variant', async () => {
    for (const variant of ['default', 'pull'] as const) {
      const html = await renderAstro(Quote, {
        centered: true,
        variant,
        paragraphs: ['A line worth keeping.'],
        attribution: '- Malcom X',
      });
      const figcaption = /<figcaption[^>]*>/.exec(html)?.[0] ?? '';

      expect(figcaption, variant).toContain('--quote-attribution');
      expect(figcaption, variant).not.toContain('--card-intro-quote');
    }
  });

  it('sets the pull quote attribution a step larger than the body small', async () => {
    const html = await renderAstro(Quote, {
      centered: true,
      variant: 'pull',
      paragraphs: ['A line worth keeping.'],
      attribution: '- Malcom X',
    });
    const figcaption = /<figcaption[^>]*>/.exec(html)?.[0] ?? '';

    expect(figcaption).toContain('text-body-lg');
    expect(figcaption).not.toContain('text-small');
  });
});
