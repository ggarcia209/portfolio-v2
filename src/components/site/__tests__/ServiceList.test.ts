import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import ServiceList from '../ServiceList.astro';

const services = [
  {
    index: '01',
    title: 'Software engineering',
    deliverables: ['System design'],
  },
  {
    index: '02',
    title: 'Web development',
    deliverables: ['SEO optimization'],
    links: [
      { label: 'Abacaxi Resume Builder', href: 'https://abacaxiapp.com' },
    ],
  },
];

describe('ServiceList', () => {
  it('renders a numbered row per service in order', async () => {
    const html = await renderAstro(ServiceList, { services });
    expect(html.indexOf('>01<')).toBeLessThan(html.indexOf('>02<'));
    expect(html).toContain('Software engineering');
    expect(html).toContain('System design');
  });

  it('renders links only on the row that has them', async () => {
    const html = await renderAstro(ServiceList, { services });
    expect(html.match(/target="_blank"/g)).toHaveLength(1);
    expect(html).toContain('https://abacaxiapp.com');
  });
});
