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

const html = renderAstro(BrandHero, props);

describe('BrandHero', () => {
  it('renders the name as the page h1 and the statement beside it', async () => {
    const markup = await html;
    expect(markup.match(/<h1/g)).toHaveLength(1);
    expect(markup).toContain('Gilberto Garcia');
    expect(markup).toContain('build something');
  });

  it('sizes and colours the hero text with the hero tokens, not the page scale', async () => {
    const markup = await html;
    expect(markup).toContain('hero-identity-size');
    expect(markup).toContain('hero-tagline-size');
    expect(markup).toContain('hero-muted-foreground');
    // The h1 opts out of the heading colour: on the photograph it reads light.
    expect(markup).not.toContain('text-heading');
    expect(markup).not.toContain('text-h2');
  });

  it('sets the statement in the heading face at the hero scale', async () => {
    const markup = await html;
    expect(markup).toContain(
      'font-heading text-[length:var(--hero-statement-size)]',
    );
    expect(markup).toContain('tracking-display');
  });

  it('puts the testimonial on its own panel in the hero text colours', async () => {
    const markup = await html;
    expect(markup).toContain('A recommendation line.');
    expect(markup).toContain('hero-quote-bg');
    expect(markup).toContain('hero-quote-panel-padding');
    expect(markup).toContain('hero-quote-size');
    expect(markup).toContain('hero-quote-gap');
    // The quotation reads light on the panel, never the dark page quote colour.
    expect(markup).not.toContain('--quote-fg');
  });

  it('keeps the tagline verbatim and the hero free of buttons', async () => {
    const markup = await html;
    expect(markup).toContain('Engineer | Designer | Photographer');
    expect(markup).not.toContain('role="button"');
  });

  it('masks the photograph and centres the two columns', async () => {
    const markup = await html;
    expect(markup).toContain('sample-img.jpg');
    expect(markup).toContain('hero-scrim');
    expect(markup).toContain('hero-full-height');
    expect(markup).toContain('items-center');
    expect(markup).toContain('hero-max-width');
    expect(markup).toContain('hero-column-gap');
    expect(markup).toContain('divider-width');
  });
});
