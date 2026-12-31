import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../../test-utils/render-astro';
import InquiryForm from '../InquiryForm.astro';

describe('InquiryForm', () => {
  const html = renderAstro(InquiryForm, {
    services: ['Software engineering', 'Web development', 'Photography'],
  });

  it('binds every field to a label', async () => {
    const markup = await html;
    for (const field of [
      'inquiry-name',
      'inquiry-email',
      'inquiry-service',
      'inquiry-message',
    ]) {
      expect(markup).toContain(`for="${field}"`);
      expect(markup).toContain(`id="${field}"`);
    }
  });

  it('offers the service picker options', async () => {
    const markup = await html;
    expect(markup).toContain('Software engineering');
    expect(markup).toContain('Not sure yet');
  });

  it('carries an error slot per validated field, wired with aria-describedby', async () => {
    const markup = await html;
    expect(markup).toContain('aria-describedby="inquiry-email-error"');
    expect(markup).toContain('data-error-for="email"');
    expect(markup).toContain('data-error-for="message"');
  });
});
