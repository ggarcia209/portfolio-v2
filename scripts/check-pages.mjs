#!/usr/bin/env node
/**
 * Check the built content pages against their acceptance criteria.
 *
 * Usage:
 *   node scripts/check-pages.mjs
 *
 * The content collections only resolve inside the Astro build, so the page
 * facts that depend on them are asserted here against dist/, after `astro
 * build`: every v1 collection, resource and narrative section has to be in the
 * output, the preserved quotes have to be verbatim, and no external link may
 * go out without rel="noopener noreferrer".
 *
 * Exits non-zero on the first page that misses a check.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '..', 'dist');

const page = (name) => readFileSync(resolve(dist, name, 'index.html'), 'utf8');

const stylesheet = readdirSync(resolve(dist, '_astro'))
  .filter((file) => file.endsWith('.css'))
  .map((file) => readFileSync(resolve(dist, '_astro', file), 'utf8'))
  .join('\n');

const checks = [];
const expect = (name, condition, detail) => {
  checks.push({ name, ok: Boolean(condition), detail });
};

/** Every one of these strings has to appear in the page in this order. */
const inOrder = (name, html, values) => {
  let previous = -1;
  for (const value of values) {
    const at = html.indexOf(value);
    expect(
      `${name}: ${value}`,
      at > previous,
      at === -1 ? 'missing' : at > previous ? 'ok' : 'out of order',
    );
    previous = at === -1 ? previous : at;
  }
};

// GC-17 — Home: brand hero, engineering first, photography as a preview.
const home = page('.');
expect('home: single h1', (home.match(/<h1/g) ?? []).length === 1);
expect(
  'home: tagline verbatim',
  home.includes('Engineer | Designer | Photographer'),
);
expect(
  'home: brand hero statement',
  home.includes('build something they&#39;ll remember'),
);
expect('home: brand hero backdrop', home.includes('sample-img.jpg'));
expect('home: preserved testimonial', home.includes('David Tian'));
for (const project of [
  'uBook',
  'acamoprjct.com',
  'Uber Legal Team Apps',
  'My Portfolio!',
  'Other Work',
]) {
  expect(`home: project card ${project}`, home.includes(`>${project}</h3>`));
}
expect(
  'home: five project cards',
  (home.match(/<article/g) ?? []).length === 5,
  `${(home.match(/<article/g) ?? []).length} cards`,
);
expect(
  'home: photography preview sits below the engineering section',
  home.indexOf('id="engineering"') < home.indexOf('id="photography"'),
);
expect(
  'home: preview links to the photography route',
  (home.match(/href="\/photography#/g) ?? []).length === 6,
  `${(home.match(/href="\/photography#/g) ?? []).length} tiles`,
);
expect(
  'home: link to the photography page',
  home.includes('href="/photography"'),
);
expect('home: link to the about page', home.includes('href="/about"'));

// GC-18 — Photography: three themes, ten collections, a gallery per collection.
const photography = page('photography');

// Photograph gallery: the dialog clips, the carousel loops, and the controls
// sit inside it rather than 3rem outside where they could overflow the popup.
const dialogs = [
  ...photography.matchAll(/<dialog[^>]*data-slot="dialog-content"[^>]*>/g),
].map((match) => match[0]);
expect(
  'photography: ten gallery dialogs',
  dialogs.length === 10,
  `${dialogs.length} dialogs`,
);
expect(
  'photography: the dialog clips instead of scrolling',
  dialogs.every((dialog) => dialog.includes('overflow-hidden')),
);
expect(
  'photography: the carousel loops',
  (photography.match(/data-opts="[^"]*loop[^"]*"/g) ?? []).length === 10,
  `${(photography.match(/data-opts="[^"]*loop[^"]*"/g) ?? []).length} looping carousels`,
);
expect(
  'photography: the carousel controls sit inside the carousel',
  (photography.match(/--sw-carousel-outside:0\.75rem/g) ?? []).length === 20,
  `${(photography.match(/--sw-carousel-outside:0\.75rem/g) ?? []).length} controls`,
);

// Prose and note rules live in the built stylesheet.
expect('stylesheet: prose paragraph rhythm', stylesheet.includes('.prose p'));
expect('stylesheet: note block', stylesheet.includes('.note{'));

expect(
  'photography: single h1',
  (photography.match(/<h1/g) ?? []).length === 1,
);
for (const theme of ['Current Events', 'People', 'Places']) {
  expect(`photography: theme ${theme}`, photography.includes(`>${theme}</h2>`));
}
for (const collection of [
  'You Are My Other Me',
  'Faces of Mission',
  'No Justice, No Peace',
  'Lockdown',
  'Portraits',
  'Scenes',
  'Eagle Lake',
  'Treasure Island',
  'Yosemite',
  'Los Angeles',
]) {
  expect(
    `photography: collection ${collection}`,
    photography.includes(`>${collection}</h3>`),
  );
}
for (const slug of [
  'you-are-my-other-me',
  'faces-of-mission',
  'no-justice-no-peace',
  'lockdown',
  'portraits',
  'scenes',
  'eagle-lake',
  'treasure-island',
  'yosemite',
  'los-angeles',
]) {
  expect(
    `photography: gallery for ${slug}`,
    photography.includes(`id="gallery-${slug}"`),
  );
}
// The dialog runtime matches a trigger to the dialog ROOT's id: an id on the
// popup leaves every trigger unbound and no carousel ever opens.
const dialogRoots = [
  ...photography.matchAll(/<div[^>]*data-sw-dialog(?![\w-])[^>]*>/g),
].map((match) => match[0]);
expect(
  'photography: every dialog root carries its collection id',
  dialogRoots.length === 10 &&
    dialogRoots.every((root) => /id="gallery-[a-z-]+"/.test(root)),
  `${dialogRoots.length} dialog roots`,
);
const rootIds = new Set(
  dialogRoots.map((root) => /id="([^"]+)"/.exec(root)?.[1]).filter(Boolean),
);
const targetIds = new Set(
  [...photography.matchAll(/data-sw-dialog-target-id="([^"]+)"/g)].map(
    (match) => match[1],
  ),
);
expect(
  'photography: every trigger targets an existing dialog root',
  targetIds.size > 0 && [...targetIds].every((id) => rootIds.has(id)),
  `${targetIds.size} targets for ${rootIds.size} dialogs`,
);
expect(
  'photography: one carousel per dialog',
  (photography.match(/data-sw-carousel(?![\w-])/g) ?? []).length === 10,
);

const galleryImages =
  photography.match(/<img[^>]*data-gallery-photo[^>]*>/g) ?? [];
expect(
  'photography: every photograph has alt text',
  !/<img[^>]*alt=""/.test(photography),
);
expect(
  'photography: 82 photographs in the galleries',
  (photography.match(/data-gallery-trigger/g) ?? []).length === 82,
  `${(photography.match(/data-gallery-trigger/g) ?? []).length} triggers, ${galleryImages.length} images`,
);
expect(
  'photography: jump menu lists every collection',
  photography.includes('href="#treasure-island"'),
);

// Photos are ordered by their own `order`, not by the order of the files.
// Each collection restarts at 1, so the sequence of thumbnails per collection
// must read 1, 2, 3, … in the built page.
const numbered = [
  ...photography.matchAll(/Open ([^"]+), photograph (\d+) full size/g),
].map((match) => ({ title: match[1], number: Number(match[2]) }));
const numbersByTitle = new Map();
for (const { title, number } of numbered) {
  const numbers = numbersByTitle.get(title) ?? [];
  numbers.push(number);
  numbersByTitle.set(title, numbers);
}
expect(
  'photography: thumbnails render in each photograph’s order',
  numbersByTitle.size > 0 &&
    [...numbersByTitle].every(([, numbers]) =>
      numbers.every((number, index) => number === index + 1),
    ),
  `${numbersByTitle.size} collections numbered from 1`,
);

// GC-19 — About Me: the preserved quote and the ten v1 sections in order.
const about = page('about');
expect(
  'about: Malcom X quote verbatim',
  about.includes(
    '&quot;The future belongs to those who prepare for it today&quot;',
  ),
);
expect('about: quote attribution', about.includes('- Malcom X'));
inOrder('about', about, [
  'Elevator Pitch',
  'Background',
  'Modesto Junior College',
  'Mobile Device Repair',
  'Web Design',
  'Photography and Filmmaking',
  'Uber Headquarters',
  'Just Learn to Code',
  'Practical Application',
  'Next Moves',
]);
expect(
  'about: v1 link to Team Treehouse',
  about.includes('https://teamtreehouse.com/'),
);
expect(
  'about: v1 link to acamoprjct.com',
  about.includes('https://acamoprjct.com'),
);
expect(
  'about: narrative paragraphs sit in a prose wrapper',
  (about.match(/class="prose/g) ?? []).length >= 10,
  `${(about.match(/class="prose/g) ?? []).length} prose blocks`,
);
expect('about: sign-off', about.includes('- Gilberto'));

// GC-20 — Resources: four topics, fourteen entries, safe external links.
const resources = page('resources');
for (const topic of [
  'Software Engineering',
  'Personal Growth',
  'Finance',
  'Health and Fitness',
]) {
  expect(`resources: topic ${topic}`, resources.includes(`>${topic}</h2>`));
}
expect(
  'resources: the disclaimer is a note inside a prose container',
  /class="prose"><p id="resources-intro" class="note">/.test(
    resources.replace(/\s+/g, ' '),
  ),
);
const resourceTitles = [
  'Team Treehouse',
  'Automate the Boring Stuff with Python',
  'Cracking the Coding Interview',
  'Grokking Algorithms',
  'Designing Data-Intensive Applications',
  'The Go Programming Language',
  'Code Complete: A Practical Handbook of Software Construction',
  'LeetCode',
  'On Writing Tests as an Induction Proof of System Correctness',
  'The Alchemist',
  'Think and Grow Rich',
  'The Investment Answer',
  'How Not to Die',
  'The New Encyclopedia of Modern Bodybuilding',
];
expect(
  'resources: all fourteen entries render',
  resourceTitles.every((title) => resources.includes(title)),
);
expect(
  'resources: Think and Grow Rich points at its own page',
  resources.includes(
    'https://www.barnesandnoble.com/w/think-and-grow-rich-napoleon-hill/1137597288',
  ),
);
expect(
  'resources: The Investment Answer points at its own page',
  resources.includes(
    'https://www.barnesandnoble.com/w/the-investment-answer-gordon-murray/1119569376',
  ),
);
const unsafeLinks = [...resources.matchAll(/<a [^>]*target="_blank"[^>]*>/g)]
  .map((match) => match[0])
  .filter((anchor) => !anchor.includes('rel="noopener noreferrer"'));
expect(
  'resources: every external link carries rel=noopener noreferrer',
  unsafeLinks.length === 0,
);

// GC-64 — Professional Services: three numbered rows and a bound inquiry form.
const services = page('services');
inOrder('services', services, ['>01</p>', '>02</p>', '>03</p>']);
expect(
  'services: the three rows carry their deliverables',
  [
    'Full stack application development',
    'System design',
    'Website design and development',
    'Web hosting',
    'Videography',
    'Drone',
  ].every((item) => services.includes(item)),
);
expect(
  'services: Web development links to its two products',
  services.includes('https://abacaxiapp.com') &&
    services.includes('https://ggarciaphoto.com'),
);
expect(
  'services: only the Web development row links out',
  (services.match(/target="_blank"/g) ?? []).length === 2,
);
for (const field of [
  'inquiry-name',
  'inquiry-email',
  'inquiry-service',
  'inquiry-message',
]) {
  expect(
    `services: ${field} is bound to a label`,
    services.includes(`for="${field}"`) && services.includes(`id="${field}"`),
  );
}
expect(
  'services: the email error slot is wired',
  services.includes('data-error-for="email"'),
);
expect(
  'services: hero copy is not the placeholder',
  !services.includes('Placeholder copy'),
);

const failed = checks.filter((check) => !check.ok);
for (const check of checks) {
  if (!check.ok)
    console.error(
      `FAIL  ${check.name}${check.detail ? ` (${check.detail})` : ''}`,
    );
}
if (failed.length > 0) {
  console.error(`\n${failed.length} of ${checks.length} page checks failed.`);
  process.exit(1);
}
console.log(`${checks.length} built-page checks passed.`);
