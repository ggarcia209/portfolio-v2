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

  it('puts the number and the title on one line at phone width', async () => {
    const html = await renderAstro(ServiceList, { services });
    // Two columns from the smallest width: the number sizes itself and the
    // title takes the rest, so the row reads "01 Software engineering".
    expect(html).toContain('grid-cols-[auto_1fr]');
    expect(html).toContain('items-baseline');
    // The deliverables follow as a full width row under the title.
    expect(html).toContain('col-span-2 md:col-span-1 md:col-start-2');
    // From md the number keeps its own column, as before.
    expect(html).toContain(
      'md:grid-cols-[length:var(--service-index-width)_1fr]',
    );
  });

  it('renders links only on the row that has them', async () => {
    const html = await renderAstro(ServiceList, { services });
    expect(html.match(/target="_blank"/g)).toHaveLength(1);
    expect(html).toContain('https://abacaxiapp.com');
  });

  it('divides two links with a pipe, hidden from assistive tech', async () => {
    const html = await renderAstro(ServiceList, {
      services: [
        {
          index: '02',
          title: 'Web development',
          deliverables: ['SEO optimization'],
          links: [
            {
              label: 'Abacaxi Resume Builder',
              href: 'https://abacaxiapp.com',
            },
            {
              label: 'Gilberto Garcia Photography',
              href: 'https://ggarciaphoto.com',
            },
          ],
        },
      ],
    });
    const first = html.indexOf('Abacaxi Resume Builder');
    const divider = html.indexOf('|');
    const second = html.indexOf('Gilberto Garcia Photography');

    expect(divider).toBeGreaterThan(first);
    expect(second).toBeGreaterThan(divider);
    expect(html).toContain('aria-hidden="true"');
  });
});
