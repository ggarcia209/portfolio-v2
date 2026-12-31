/**
 * Collectors that run one check over the built HTML of every page.
 *
 * They live apart from `check-pages.mjs` so that script stays a readable list
 * of what each page must contain. Each collector pushes into the shared
 * `checks` array; the caller reports and exits.
 */

export const checks = [];

export const check = (name, condition, detail) => {
  checks.push({ name, ok: Boolean(condition), detail });
};

/** Every one of these strings has to appear in the page in this order. */
export const inOrder = (name, html, values) => {
  let previous = -1;
  for (const value of values) {
    const at = html.indexOf(value);
    check(
      `${name}: ${value}`,
      at > previous,
      at === -1 ? 'missing' : at > previous ? 'ok' : 'out of order',
    );
    previous = at === -1 ? previous : at;
  }
};

/** Ids the page renders — `id="…"`, never the tail of `target-id="…"`. */
export const idsIn = (html) =>
  [...html.matchAll(/(?<![\w:-])id="([^"]+)"/g)].map((match) => match[1]);

/**
 * Every in-page reference has to resolve to an id the page renders.
 *
 * A dangling `aria-labelledby` leaves a region unnamed and a dangling `#anchor`
 * makes a link do nothing, and neither shows up in any other kind of check —
 * which is how ten dead jump-menu links and three unnamed sections once shipped
 * green. The ids must also be unique: `getElementById` and a fragment link both
 * quietly take the first match.
 */
export const referencesResolve = (name, html) => {
  const ids = idsIn(html);
  const rendered = new Set(ids);
  const labelled = [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map(
    (match) => match[1],
  );
  const anchors = [...html.matchAll(/href="#([^"]+)"/g)].map(
    (match) => match[1],
  );
  const duplicated = [
    ...new Set(ids.filter((id) => ids.indexOf(id) !== ids.lastIndexOf(id))),
  ];

  check(
    `${name}: every aria-labelledby resolves`,
    labelled.every((id) => rendered.has(id)),
    labelled.filter((id) => !rendered.has(id)).join(', ') || 'all resolve',
  );
  check(
    `${name}: every in-page anchor resolves`,
    anchors.every((id) => rendered.has(id)),
    anchors.filter((id) => !rendered.has(id)).join(', ') || 'all resolve',
  );
  check(
    `${name}: every id is unique`,
    duplicated.length === 0,
    duplicated.join(', ') || 'no duplicates',
  );
};

/**
 * The page opens with its single h1 and never skips a level below it.
 *
 * `Section`/`SectionHeading` exist to keep the outline walkable; nothing else
 * would notice an h3 landing under an h1.
 */
export const headingLevels = (name, html) => {
  const levels = [...html.matchAll(/<h([1-4])\b/g)].map((match) =>
    Number(match[1]),
  );
  const skipped = levels.filter(
    (level, index) => index > 0 && level > levels[index - 1] + 1,
  );
  const h1s = levels.filter((level) => level === 1);

  check(
    `${name}: one h1 and no skipped heading level`,
    h1s.length === 1 && skipped.length === 0,
    `${h1s.length} h1, ${skipped.length} skipped`,
  );
};
