import { describe, expect, it } from 'vitest';

import IndexPage from '../pages/index.astro';
import { renderAstro } from '../test-utils/render-astro';

describe('index page', () => {
  it('renders the document title', async () => {
    expect(await renderAstro(IndexPage)).toContain('<title>gcodes.io</title>');
  });

  it('renders the page heading', async () => {
    expect(await renderAstro(IndexPage)).toContain('<h1');
  });

  it('declares the document language', async () => {
    expect(await renderAstro(IndexPage)).toContain('<html lang="en">');
  });

  it('carries a viewport meta tag', async () => {
    expect(await renderAstro(IndexPage)).toContain('name="viewport"');
  });

  it('renders the theme init script in the head', async () => {
    const html = await renderAstro(IndexPage);
    expect(html).toContain('data-starwind-theme-init');
    expect(html.indexOf('data-starwind-theme-init')).toBeLessThan(
      html.indexOf('</head>'),
    );
  });
});
