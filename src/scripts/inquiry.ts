/** Field values of the Professional Services inquiry form. */
export interface InquiryValues {
  name: string;
  email: string;
  service: string;
  message: string;
}

/** Field name and message of a validation failure. */
export interface InquiryProblem {
  field: keyof InquiryValues;
  message: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validate the inquiry form.
 *
 * An empty or malformed email blocks the submission and names the field with a
 * message that prints under it; the other fields carry the native `required`
 * attribute, so the browser and this check agree.
 */
export function validateInquiry(values: InquiryValues): InquiryProblem[] {
  const problems: InquiryProblem[] = [];

  if (values.email.trim() === '') {
    problems.push({ field: 'email', message: 'Enter your email address.' });
  } else if (!EMAIL.test(values.email.trim())) {
    problems.push({ field: 'email', message: 'Enter a valid email address.' });
  }

  if (values.message.trim() === '') {
    problems.push({
      field: 'message',
      message: 'Tell me a little about the work.',
    });
  }

  return problems;
}

/** Print a problem under its field and mark the control invalid. */
export function showProblem(
  form: HTMLFormElement,
  problem: InquiryProblem,
): void {
  const control = form.querySelector<HTMLElement>(`[name="${problem.field}"]`);
  const error = form.querySelector<HTMLElement>(
    `[data-error-for="${problem.field}"]`,
  );
  control?.setAttribute('aria-invalid', 'true');
  if (error) {
    error.textContent = problem.message;
    error.removeAttribute('hidden');
  }
}

/** Clear every error message and invalid mark. */
export function clearProblems(form: HTMLFormElement): void {
  for (const control of form.querySelectorAll<HTMLElement>(
    '[aria-invalid="true"]',
  )) {
    control.removeAttribute('aria-invalid');
  }
  for (const error of form.querySelectorAll<HTMLElement>('[data-error-for]')) {
    error.textContent = '';
    error.setAttribute('hidden', '');
  }
}

/** Wire a form so an invalid email blocks submission and shows a message. */
export function connectInquiryForm(form: HTMLFormElement): void {
  form.addEventListener('submit', (event) => {
    clearProblems(form);
    const data = new FormData(form);
    const text = (field: string): string => {
      const value = data.get(field);
      return typeof value === 'string' ? value : '';
    };
    const values: InquiryValues = {
      name: text('name'),
      email: text('email'),
      service: text('service'),
      message: text('message'),
    };

    const problems = validateInquiry(values);
    if (problems.length > 0) {
      event.preventDefault();
      for (const problem of problems) showProblem(form, problem);
      const first = form.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus();
    }
  });
}
