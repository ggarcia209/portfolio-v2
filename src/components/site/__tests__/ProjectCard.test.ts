import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import ProjectCard from '../ProjectCard.astro';

describe('ProjectCard', () => {
  const project = {
    title: 'uBook',
    subtitle:
      'IT Appointment Scheduling for Uber Technologies, Inc. employees.',
    description: 'Appointment scheduling application.',
  };

  it('renders the title, subtitle and description', async () => {
    const html = await renderAstro(ProjectCard, project);
    expect(html).toContain('uBook');
    expect(html).toContain('IT Appointment Scheduling');
    expect(html).toContain('Appointment scheduling application.');
  });

  it('renders links safely when the card has them', async () => {
    const html = await renderAstro(ProjectCard, {
      ...project,
      links: [{ label: 'GitHub', href: 'https://github.com/ggarcia209' }],
    });
    expect(html).toContain('https://github.com/ggarcia209');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('renders no link row when there are none', async () => {
    expect(await renderAstro(ProjectCard, project)).not.toContain(
      'target="_blank"',
    );
  });

  it('divides several links with a pipe, hidden from assistive tech', async () => {
    const html = await renderAstro(ProjectCard, {
      ...project,
      title: 'Other Work',
      links: [
        { label: 'GitHub', href: 'https://github.com/ggarcia209' },
        { label: 'LeetCode', href: 'https://leetcode.com/ggarcia209/' },
        { label: 'HackerRank', href: 'https://www.hackerrank.com/ggarciaxcv' },
      ],
    });
    const divider = html.indexOf('|');
    const first = html.indexOf('GitHub');
    const last = html.indexOf('HackerRank');

    expect((html.match(/\|/g) ?? []).length).toBe(2);
    expect(divider).toBeGreaterThan(first);
    expect(last).toBeGreaterThan(divider);
    expect(html).toContain('aria-hidden="true"');
    // No middle dot left behind from the old separator.
    expect(html).not.toContain('·');
  });

  it('prints a single year when the work started and ended in it', async () => {
    const html = await renderAstro(ProjectCard, {
      ...project,
      startYear: 2021,
      endYear: 2021,
    });
    expect(html).toContain('>2021<');
    expect(html).not.toContain('2021 – 2021');
  });

  it('prints a range across years', async () => {
    const html = await renderAstro(ProjectCard, {
      ...project,
      startYear: 2019,
      endYear: 2021,
    });
    expect(html).toContain('>2019 – 2021<');
  });

  it('prints no year when the card has none', async () => {
    expect(await renderAstro(ProjectCard, project)).not.toMatch(
      /\b(19|20)\d{2}\b/,
    );
  });
});
