import { describe, expect, it } from 'vitest';

import { validateInquiry } from '../scripts/inquiry';

const values = {
  name: 'Gilberto',
  email: 'gilberto@example.com',
  service: 'Web development',
  message: 'A new site for my studio.',
};

describe('inquiry validation', () => {
  it('accepts a complete inquiry', () => {
    expect(validateInquiry(values)).toEqual([]);
  });

  it('blocks a malformed email and names the field', () => {
    const problems = validateInquiry({ ...values, email: 'not-an-email' });
    expect(problems).toEqual([
      { field: 'email', message: 'Enter a valid email address.' },
    ]);
  });

  it('blocks an empty email', () => {
    expect(validateInquiry({ ...values, email: '  ' })[0]?.field).toBe('email');
  });

  it('blocks an empty message and names the field', () => {
    expect(validateInquiry({ ...values, message: ' ' })[0]?.field).toBe(
      'message',
    );
  });

  it('reports both problems when both are wrong', () => {
    expect(
      validateInquiry({ ...values, email: 'x', message: '' }),
    ).toHaveLength(2);
  });
});
