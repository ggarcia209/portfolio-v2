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
 * The form carries `novalidate`, so the browser enforces nothing: every field
 * that must be filled has a check here and a message that prints under it.
 * Problems come back in document order, which is the order focus visits them.
 */
export function validateInquiry(values: InquiryValues): InquiryProblem[] {
  const problems: InquiryProblem[] = [];

  if (values.name.trim() === '') {
    problems.push({ field: 'name', message: 'Enter your name.' });
  }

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

/** Clear the message and invalid mark on one field, once it has been edited. */
export function clearProblemFor(form: HTMLFormElement, field: string): void {
  form
    .querySelector<HTMLElement>(`[name="${field}"]`)
    ?.removeAttribute('aria-invalid');
  const error = form.querySelector<HTMLElement>(`[data-error-for="${field}"]`);
  if (error) {
    error.textContent = '';
    error.setAttribute('hidden', '');
  }
}

/** Wire a form so an invalid field blocks submission and shows a message. */
export function connectInquiryForm(form: HTMLFormElement): void {
  // A field stops complaining the moment it is edited: waiting for the next
  // submit leaves the error and aria-invalid sitting on a fixed field.
  form.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const field = target.getAttribute('name');
    if (field) clearProblemFor(form, field);
  });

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
