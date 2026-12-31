import { z } from 'astro/zod';

/**
 * Zod schemas for the content collections.
 *
 * They live here rather than inline in `src/content.config.ts` so a unit test
 * can validate an entry — valid or invalid — without the Astro content layer.
 * `content.config.ts` attaches them to the collections, and Astro validates
 * every entry against them at build time.
 */

/** Topics the Resources page groups by, matching the v1 page. */
export const resourceTopics = [
  'software-engineering',
  'personal-growth',
  'finance',
  'health-and-fitness',
] as const;

/**
 * Printed title of each topic. Typed as a Record so a topic added above
 * without a title is a type error rather than a silently unrendered section.
 */
export const resourceTopicTitles: Record<
  (typeof resourceTopics)[number],
  string
> = {
  'software-engineering': 'Software Engineering',
  'personal-growth': 'Personal Growth',
  finance: 'Finance',
  'health-and-fitness': 'Health and Fitness',
};

/** Types of resource the Resources page lists. */
export const resourceTypes = ['book', 'website'] as const;

/** Themes the Photography page groups its collections under. */
export const photoThemes = ['current-events', 'people', 'places'] as const;

/** Printed title of each theme, in the order the page prints them. */
export const photoThemeTitles: Record<(typeof photoThemes)[number], string> = {
  'current-events': 'Current Events',
  people: 'People',
  places: 'Places',
};

const slug = z
  .string()
  .min(1)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a lowercase slug');

/** A photograph, with the dimensions its tile reserves. */
export const photoSchema = z.object({
  src: z.url(),
  alt: z.string().min(1),
  title: z.string().min(1),
  /** Id of the photoCollections entry this photo belongs to. */
  collection: slug,
  /** Position within its own collection; restarts at 1 for every collection. */
  order: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

/** A gallery collection: what the Photography page lists. */
export const photoCollectionSchema = z.object({
  title: z.string().min(1),
  slug,
  description: z.string().min(1),
  /** Theme the collection is grouped under. */
  theme: z.enum(photoThemes),
  /** Position within its theme, matching the v1 page. */
  order: z.number().int().positive(),
  /** Cover image, with its dimensions. */
  cover: z.object({
    src: z.url(),
    alt: z.string().min(1),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
});

/** A book or website on the Resources page. */
export const resourceSchema = z.object({
  title: z.string().min(1),
  url: z.url(),
  type: z.enum(resourceTypes),
  topic: z.enum(resourceTopics),
  /** Author or source line, e.g. "Book by Al Sweigart". */
  credit: z.string().min(1),
  description: z.string().min(1),
  /** Extra destinations printed beside the main link. */
  alsoSee: z
    .array(z.object({ label: z.string().min(1), href: z.url() }))
    .optional(),
});

/** One numbered row on the Professional Services page. */
export const serviceSchema = z.object({
  /** Row number as printed, e.g. "01". */
  index: z.string().regex(/^\d{2}$/, 'must be a two-digit row number'),
  slug,
  title: z.string().min(1),
  deliverables: z.array(z.string().min(1)).min(1),
  /** Outbound links to the products this service ships. */
  links: z
    .array(z.object({ label: z.string().min(1), href: z.url() }))
    .optional(),
});

/** One project card on the Home page. */
export const projectSchema = z.object({
  /** Position in the engineering grid, matching the v1 page. */
  order: z.number().int().positive(),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  description: z.string().min(1),
  /** Year the work started, printed beside the title. Omitted when unknown. */
  start_year: z.number().int().min(1900).max(2100).optional(),
  /** Year the work finished: equal to `start_year` for a single-year project. */
  end_year: z.number().int().min(1900).max(2100).optional(),
  /** Destinations printed on the card: a site, or a profile list. */
  links: z
    .array(z.object({ label: z.string().min(1), href: z.url() }))
    .optional(),
});

/** Front matter of one About Me narrative section. */
export const aboutSectionSchema = z.object({
  /** Position in the narrative, matching the v1 page. */
  order: z.number().int().positive(),
  title: z.string().min(1),
});

/**
 * Long-form copy a page prints above its entries: the Home intros and the
 * About Me welcome. It lives here so a parity check can read it, which it
 * could not when the same paragraphs were strings inside a page component.
 */
export const pageCopySchema = z.object({
  /** One entry per paragraph, in the order they print. */
  paragraphs: z.array(z.string().min(1)).min(1),
  /** Photograph printed beside the copy, when the block has one. */
  image: z
    .object({
      src: z.url(),
      alt: z.string().min(1),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    })
    .optional(),
});

/** One role in the professional history. */
export const resumeSchema = z.object({
  role: z.string().min(1),
  organization: z.string().min(1),
  /** Free-form period, e.g. "2019 - 2021", as it reads on the page. */
  period: z.string().min(1),
  highlights: z.array(z.string().min(1)).min(1),
});

/** A preserved quotation. */
export const quoteSchema = z.object({
  /** One entry per paragraph, so a multi-paragraph quotation stays intact. */
  text: z.array(z.string().min(1)).min(1),
  attribution: z.string().min(1),
  /** Optional credit link printed after the attribution. */
  source: z
    .object({
      label: z.string().min(1),
      href: z.url(),
    })
    .optional(),
});
