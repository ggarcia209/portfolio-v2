import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';

import IndexPage from '../pages/index.astro';

describe('index page', () => {
  let html: string;

  beforeAll(async () => {
    const container = await AstroContainer.create();
    html = await container.renderToString(IndexPage);
  });

  it('renders the document title', () => {
    expect(html).toContain('<title>gcodes.io</title>');
  });

  it('renders the page heading', () => {
    expect(html).toContain('<h1>gcodes.io</h1>');
  });

  it('declares the document language', () => {
    expect(html).toContain('<html lang="en">');
  });
});
