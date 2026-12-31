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
 * output, the preserved quotes have to be verbatim, every in-page reference has
 * to resolve, and no external link may go out without rel="noopener
 * noreferrer".
 *
 * The checks are collected as they run and every failure is reported at the
 * end; the script exits non-zero if any of them failed.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  check,
  checks,
  headingLevels,
  inOrder,
  referencesResolve,
} from './page-audit.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '..', 'dist');

const page = (name) => readFileSync(resolve(dist, name, 'index.html'), 'utf8');

const stylesheet = readdirSync(resolve(dist, '_astro'))
  .filter((file) => file.endsWith('.css'))
  .map((file) => readFileSync(resolve(dist, '_astro', file), 'utf8'))
  .join('\n');

// GC-17 — Home: brand hero, engineering first, photography as a preview.
const home = page('.');
check('home: single h1', (home.match(/<h1/g) ?? []).length === 1);
check(
  'home: tagline verbatim',
  home.includes('Engineer | Designer | Photographer'),
);
check(
  'home: brand hero statement',
  home.includes('build something they&#39;ll remember'),
);
check('home: brand hero backdrop', home.includes('sample-img.jpg'));
check('home: preserved testimonial', home.includes('David Tian'));

// The backdrop is a CSS background, which the preload scanner cannot see: the
// head has to announce it, and the file the contrast check measures has to be
// the file the site serves.
check(
  'home: the hero photograph is preloaded',
  /<link rel="preload" href="\/sample-img\.jpg" as="image" fetchpriority="high">/.test(
    home,
  ),
);
check(
  'design: the served hero image matches the one the contrast check measures',
  readFileSync(resolve(here, '..', 'public', 'sample-img.jpg')).equals(
    readFileSync(resolve(here, '..', 'docs', 'sample-img.jpg')),
  ),
);

// Hero spacing. On a phone the statement leads the stack, and its bottom
// margin matches the hero's top padding so it sits evenly spaced: 64px above,
// 64px below, measured at 390x780. Nothing here may touch the 0.5rem gap
// between the name and the titles.
check(
  'home: the name-to-titles gap is the untouched 0.5rem token',
  /--hero-title-gap:\s*0?\.5rem/.test(stylesheet),
);
check(
  'home: the statement sits evenly spaced on a phone only',
  home.includes('max-md:mb-[var(--hero-padding-y)]') &&
    /<p[^>]*mt-\[var\(--hero-title-gap\)\][^>]*>Engineer \| Designer \| Photographer/.test(
      home,
    ),
);
for (const project of [
  'uBook',
  'acamoprjct.com',
  'Uber Legal Team Apps',
  'My Portfolio!',
  'Other Work',
]) {
  check(`home: project card ${project}`, home.includes(`>${project}</h3>`));
}
check(
  'home: five project cards',
  (home.match(/<article/g) ?? []).length === 5,
  `${(home.match(/<article/g) ?? []).length} cards`,
);
check(
  'home: photography preview sits below the engineering section',
  home.indexOf('id="engineering"') < home.indexOf('id="photography"'),
);
check(
  'home: preview links to the photography route',
  (home.match(/href="\/photography#/g) ?? []).length === 6,
  `${(home.match(/href="\/photography#/g) ?? []).length} tiles`,
);
check(
  'home: link to the photography page',
  home.includes('href="/photography"'),
);
check('home: link to the about page', home.includes('href="/about"'));

// The long-form page copy lives in the page-copy collection, so a parity check
// can finally see it: these are the v1 intros, verbatim.
check(
  'home: the engineering intro comes from the collection verbatim',
  home.includes('About my engineering background: I first became interested'),
);
check(
  'home: the photography intro comes from the collection verbatim',
  home.includes('Photography and videography are two of my favorite hobbies'),
);

// Other Work's three links are divided by the same pipe the services rows use.
check(
  'home: Other Work reads "GitHub | LeetCode | HackerRank"',
  /href="https:\/\/github\.com\/ggarcia209"[\s\S]*?\|[\s\S]*?href="https:\/\/leetcode\.com\/ggarcia209\/"[\s\S]*?\|[\s\S]*?href="https:\/\/www\.hackerrank\.com\/ggarciaxcv"/.test(
    home,
  ),
);

// The testimonial is quoted without a credit link, and each project card
// prints its year beside the title.
check(
  'home: testimonial carries no credit link',
  !home.includes('angel.co') && !home.includes('AngelList.co'),
);
check(
  'home: project years beside the titles',
  (home.match(/>2021</g) ?? []).length === 3 &&
    (home.match(/>2019</g) ?? []).length === 1,
  `${(home.match(/>2021</g) ?? []).length} × 2021, ${(home.match(/>2019</g) ?? []).length} × 2019`,
);

// GC-18 — Photography: three themes, ten collections, a gallery per collection.
const photography = page('photography');

// Photograph gallery: the dialog clips, the carousel loops, and the controls
// sit inside it rather than 3rem outside where they could overflow the popup.
const dialogs = [
  ...photography.matchAll(/<dialog[^>]*data-slot="dialog-content"[^>]*>/g),
].map((match) => match[0]);
check(
  'photography: ten gallery dialogs',
  dialogs.length === 10,
  `${dialogs.length} dialogs`,
);
check(
  'photography: the dialog clips instead of scrolling',
  dialogs.every((dialog) => dialog.includes('overflow-hidden')),
);
check(
  'photography: the carousel loops',
  (photography.match(/data-opts="[^"]*loop[^"]*"/g) ?? []).length === 10,
  `${(photography.match(/data-opts="[^"]*loop[^"]*"/g) ?? []).length} looping carousels`,
);
check(
  'photography: the carousel controls sit inside the carousel',
  (photography.match(/--sw-carousel-outside:0\.75rem/g) ?? []).length === 20,
  `${(photography.match(/--sw-carousel-outside:0\.75rem/g) ?? []).length} controls`,
);

// Prose and note rules live in the built stylesheet.
check('stylesheet: prose paragraph rhythm', stylesheet.includes('.prose p'));
check('stylesheet: note block', stylesheet.includes('.note{'));
check(
  'stylesheet: prose paragraphs open with an indent',
  /\.prose p\{[^}]*text-indent:var\(--spacing-stack-md\)/.test(stylesheet),
);
check(
  'stylesheet: the note clears the indent',
  /\.prose p\.note\{[^}]*text-indent:0/.test(stylesheet),
);
// The jump-to-section control wraps its button, not the whole container.
for (const [name, html] of [
  ['about', page('about')],
  ['photography', page('photography')],
]) {
  check(
    `${name}: the jump menu wraps its button only`,
    /<div class="inline-block">\s*<div class="relative" data-slot="dropdown"/.test(
      html,
    ),
  );
}

check('photography: single h1', (photography.match(/<h1/g) ?? []).length === 1);
for (const theme of ['Current Events', 'People', 'Places']) {
  check(`photography: theme ${theme}`, photography.includes(`>${theme}</h2>`));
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
  check(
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
  check(
    `photography: gallery for ${slug}`,
    photography.includes(`id="gallery-${slug}"`),
  );
}
// The dialog runtime matches a trigger to the dialog ROOT's id: an id on the
// popup leaves every trigger unbound and no carousel ever opens.
const dialogRoots = [
  ...photography.matchAll(/<div[^>]*data-sw-dialog(?![\w-])[^>]*>/g),
].map((match) => match[0]);
check(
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
check(
  'photography: every trigger targets an existing dialog root',
  targetIds.size > 0 && [...targetIds].every((id) => rootIds.has(id)),
  `${targetIds.size} targets for ${rootIds.size} dialogs`,
);
check(
  'photography: one carousel per dialog',
  (photography.match(/data-sw-carousel(?![\w-])/g) ?? []).length === 10,
);

const galleryImages =
  photography.match(/<img[^>]*data-gallery-photo[^>]*>/g) ?? [];
// The attribute must be present and non-empty: `/alt=""/` would pass an image
// with no alt attribute at all, which is the likelier regression.
const photographyImages = [...photography.matchAll(/<img\b[^>]*>/g)].map(
  (match) => match[0],
);
const withoutAlt = photographyImages.filter(
  (img) => !/\balt="[^"]+"/.test(img),
);
check(
  'photography: every image has non-empty alt text',
  photographyImages.length > 0 && withoutAlt.length === 0,
  `${withoutAlt.length} of ${photographyImages.length} images without alt`,
);
check(
  'photography: 82 photographs in the galleries',
  (photography.match(/data-gallery-trigger/g) ?? []).length === 82,
  `${(photography.match(/data-gallery-trigger/g) ?? []).length} triggers, ${galleryImages.length} images`,
);
check(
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
check(
  'photography: thumbnails render in each photograph’s order',
  numbersByTitle.size > 0 &&
    [...numbersByTitle].every(([, numbers]) =>
      numbers.every((number, index) => number === index + 1),
    ),
  `${numbersByTitle.size} collections numbered from 1`,
);

// GC-19 — About Me: the preserved quote and the ten v1 sections in order.
const about = page('about');
check(
  'about: Malcom X quote verbatim',
  about.includes(
    '&quot;The future belongs to those who prepare for it today&quot;',
  ),
);
check('about: quote attribution', about.includes('- Malcom X'));
// The opening quotation is the card's pull quote: its own size, leading and
// ink, and an attribution a step larger than the body small.
const aboutQuote = /<blockquote[^>]*>/.exec(about)?.[0] ?? '';
check(
  'about: the opening quote reads the pull quote tokens',
  aboutQuote.includes('var(--card-intro-quote-size)') &&
    aboutQuote.includes('var(--card-intro-quote-line-height)') &&
    aboutQuote.includes('var(--card-intro-quote-fg)'),
);
check(
  'about: the quote attribution is a step larger, still muted',
  /<figcaption[^>]*class="text-body-lg[^"]*--quote-attribution/.test(about),
);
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
check(
  'about: v1 link to Team Treehouse',
  about.includes('https://teamtreehouse.com/'),
);
check(
  'about: v1 link to acamoprjct.com',
  about.includes('https://acamoprjct.com'),
);
check(
  'about: narrative paragraphs sit in a prose wrapper',
  (about.match(/class="prose/g) ?? []).length >= 10,
  `${(about.match(/class="prose/g) ?? []).length} prose blocks`,
);
// "Jump to section" and the ten narrative sections below it run as wide as the
// Services column — the menu aligns with the paragraphs it jumps to — and the
// prose wrapper drops the 68ch measure cap so the text reaches that width. The
// intro card above keeps the narrow prose column.
check(
  'about: the jump menu and ten narrative sections run the Services width',
  (about.match(/class="mx-auto px-gutter w-full max-w-default"/g) ?? [])
    .length === 11,
  `${(about.match(/class="mx-auto px-gutter w-full max-w-default"/g) ?? []).length} default containers`,
);
check(
  'about: the intro card keeps the prose column',
  (
    about.match(
      /class="mx-auto px-gutter w-full max-w-\[var\(--container-prose\)\]"/g,
    ) ?? []
  ).length === 1,
);
check(
  'about: the prose wrapper drops the measure cap',
  (about.match(/class="prose mt-stack-md max-w-none"/g) ?? []).length === 10,
);
check('about: sign-off', about.includes('- Gilberto'));
// The welcome copy and its profile photograph come from the page-copy
// collection rather than from the page component.
check(
  'about: the welcome copy comes from the collection verbatim',
  about.includes('Thank you for visiting my website!'),
);
check(
  'about: the profile photograph comes from the collection',
  about.includes('https://d2bus5irtau496.cloudfront.net/web/img/index/me.jpeg'),
);
// The narrative no longer repeats the copyright line: the footer owns it.
check(
  'about: the narrative prints no copyright line of its own',
  (about.match(/All Rights Reserved/g) ?? []).length === 1 &&
    !about.includes('Gilberto Garcia 2022'),
  `${(about.match(/All Rights Reserved/g) ?? []).length} copyright line(s) on the page`,
);

// GC-20 — Resources: four topics, fourteen entries, safe external links.
const resources = page('resources');
for (const topic of [
  'Software Engineering',
  'Personal Growth',
  'Finance',
  'Health and Fitness',
]) {
  check(`resources: topic ${topic}`, resources.includes(`>${topic}</h2>`));
}
check(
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
check(
  'resources: all fourteen entries render',
  resourceTitles.every((title) => resources.includes(title)),
);
check(
  'resources: Think and Grow Rich points at its own page',
  resources.includes(
    'https://www.barnesandnoble.com/w/think-and-grow-rich-napoleon-hill/1137597288',
  ),
);
check(
  'resources: The Investment Answer points at its own page',
  resources.includes(
    'https://www.barnesandnoble.com/w/the-investment-answer-gordon-murray/1119569376',
  ),
);
const unsafeLinks = [...resources.matchAll(/<a [^>]*target="_blank"[^>]*>/g)]
  .map((match) => match[0])
  .filter((anchor) => !anchor.includes('rel="noopener noreferrer"'));
check(
  'resources: every external link carries rel=noopener noreferrer',
  unsafeLinks.length === 0,
);

// GC-64 — Professional Services: three numbered rows and a bound inquiry form.
const services = page('services');
inOrder('services', services, ['>01</p>', '>02</p>', '>03</p>']);
check(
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
check(
  'services: Web development links to its two products',
  services.includes('https://abacaxiapp.com') &&
    services.includes('https://ggarciaphoto.com'),
);
const PIPE =
  '<span aria-hidden="true" class="text-[color:var(--color-muted-foreground)]">';
const firstLink = services.indexOf('Abacaxi Resume Builder');
const linkDivider = services.indexOf(PIPE, firstLink);
check(
  'services: a pipe divides the two links',
  linkDivider > firstLink &&
    linkDivider < services.indexOf('Gilberto Garcia Photography'),
);
// Every service list — the deliverables and the link row — is pipe-divided.
const separators = (
  services.match(
    /<span aria-hidden="true" class="text-\[color:var\(--color-muted-foreground\)\]">/g,
  ) ?? []
).length;
check(
  'services: every list is divided by pipes',
  separators === 10,
  `${separators} dividers: 5 + 4 + 3 deliverables and 2 links`,
);
check(
  'services: the Photography row reads "Photography | Videography | Drone"',
  /<span class="text-foreground">Photography<\/span>[\s\S]{0,200}?<span[^>]*>\|<\/span>\s*<span class="text-foreground">Videography<\/span>[\s\S]{0,200}?<span[^>]*>\|<\/span>\s*<span class="text-foreground">Drone<\/span>/.test(
    services,
  ),
);
// The pipe is decoration between items; the items keep their list role, so a
// screen reader hears "list, 5 items" rather than one run-on line.
const separatedLists = [
  ...services.matchAll(/<ul[^>]*items-center[^>]*>([\s\S]*?)<\/ul>/g),
].map((match) => (match[1].match(/<li/g) ?? []).length);
check(
  'services: every separated list is a ul with one li per item',
  separatedLists.join(',') === '5,4,2,3',
  `li per list: ${separatedLists.join(',')}`,
);
check(
  'services: only the Web development row links out',
  (services.match(/target="_blank"/g) ?? []).length === 2,
);
for (const field of [
  'inquiry-name',
  'inquiry-email',
  'inquiry-service',
  'inquiry-message',
]) {
  check(
    `services: ${field} is bound to a label`,
    services.includes(`for="${field}"`) && services.includes(`id="${field}"`),
  );
}
// The form carries novalidate, so every field that must be filled needs a slot
// to print its message into — not just the email field.
check(
  'services: every required field has an error slot wired',
  ['name', 'email', 'message'].every(
    (field) =>
      services.includes(`data-error-for="${field}"`) &&
      services.includes(`aria-describedby="inquiry-${field}-error"`),
  ),
);
check(
  'services: hero copy is not the placeholder',
  !services.includes('Placeholder copy'),
);

// The footer on every page: current year, centred at every width.
for (const [name, html] of [
  ['home', home],
  ['photography', photography],
  ['about', about],
  ['resources', resources],
  ['services', services],
]) {
  check(
    `${name}: footer carries the 2027 copyright`,
    html.includes('Copyright © Gilberto Garcia 2027 · All Rights Reserved'),
  );
  check(
    `${name}: footer text is centred`,
    /<footer[\s\S]*?<div class="[^"]*text-center[^"]*">\s*<p class="text-caption/.test(
      html,
    ) && !/<footer[\s\S]*?md:text-left/.test(html),
  );
}

// Every page: no dangling reference, no duplicated id, no skipped heading level.
for (const [name, html] of [
  ['home', home],
  ['photography', photography],
  ['about', about],
  ['resources', resources],
  ['services', services],
]) {
  referencesResolve(name, html);
  headingLevels(name, html);
}

const failed = checks.filter((entry) => !entry.ok);
for (const entry of checks) {
  if (!entry.ok)
    console.error(
      `FAIL  ${entry.name}${entry.detail ? ` (${entry.detail})` : ''}`,
    );
}
if (failed.length > 0) {
  console.error(`\n${failed.length} of ${checks.length} page checks failed.`);
  process.exit(1);
}
console.log(`${checks.length} built-page checks passed.`);
