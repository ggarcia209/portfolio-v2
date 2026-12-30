import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import List from '../List.astro';
import ListItem from '../ListItem.astro';

describe('List', () => {
  it('renders a ul by default and an ol when asked', async () => {
    expect(await renderAstro(List)).toContain('<ul');
    expect(
      await renderAstro(List, { as: 'ol', variant: 'numbered' }),
    ).toContain('<ol');
  });

  it('removes markers for the plain variant', async () => {
    expect(await renderAstro(List)).toContain('list-none');
    expect(await renderAstro(List, { variant: 'bulleted' })).toContain(
      'list-disc',
    );
  });
});

describe('ListItem', () => {
  it('renders an li and can drop its marker', async () => {
    expect(await renderAstro(ListItem)).toContain('<li');
    expect(await renderAstro(ListItem, { marker: false })).toContain(
      'list-none',
    );
  });
});
