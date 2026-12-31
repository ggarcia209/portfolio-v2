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
});
