import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import BrandHero from '../BrandHero.astro';

const props = {
  identity: 'Gilberto Garcia',
  tagline: 'Engineer | Designer | Photographer',
  statement: "Let's build something they'll remember",
  quote: {
    text: ['A recommendation line.'],
    attribution:
      '- David Tian, Senior Software Engineer, Uber Technologies, Inc.',
    source: {
      label: 'AngelList.co',
      href: 'https://angel.co/u/gilbertogarcia209',
    },
  },
};

describe('BrandHero', () => {
  it('renders the name as the page h1 and the statement beside it', async () => {
    const html = await renderAstro(BrandHero, props);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('Gilberto Garcia');
    expect(html).toContain('build something');
  });

  it('keeps the tagline verbatim on the hero text tokens', async () => {
    const html = await renderAstro(BrandHero, props);
    expect(html).toContain('Engineer | Designer | Photographer');
    expect(html).toContain('hero-muted-foreground');
  });

  it('carries the testimonial in its own panel and no button', async () => {
    const html = await renderAstro(BrandHero, props);
    expect(html).toContain('A recommendation line.');
    expect(html).toContain('hero-quote-bg');
    expect(html).not.toContain('target="_blank"');
    expect(html).not.toContain('role="button"');
  });

  it('masks the background photograph with the scrim', async () => {
    const html = await renderAstro(BrandHero, props);
    expect(html).toContain('hero.jpg');
    expect(html).toContain('hero-scrim');
    expect(html).toContain('hero-full-height');
  });
});
