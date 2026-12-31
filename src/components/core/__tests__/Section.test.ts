import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import Section from '../Section.astro';

describe('Section', () => {
  it('names the section with its heading', async () => {
    expect(await renderAstro(Section, { labelledBy: 'work' })).toContain(
      'aria-labelledby="work"',
    );
  });

  it('applies the container width token', async () => {
    expect(
      await renderAstro(Section, { labelledBy: 'work', container: 'wide' }),
    ).toContain('max-w-wide');
  });

  it('omits aria-labelledby when no heading names the section', async () => {
    // Better an unnamed region than one pointing at an id nothing renders.
    expect(await renderAstro(Section, {})).not.toContain('aria-labelledby');
  });
});
