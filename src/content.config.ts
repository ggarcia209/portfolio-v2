import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';

import {
  photoCollectionSchema,
  photoSchema,
  quoteSchema,
  resourceSchema,
  resumeSchema,
} from './content/schemas';

/**
 * Content collections. Every page reads its content from here — no page carries
 * content of its own.
 *
 * Astro validates each entry against its schema at build time, so front matter
 * that does not match fails the build and names the field that is wrong.
 */

/** Photographs, one entry each. */
const photos = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/photos' }),
  schema: photoSchema,
});

/** Gallery collections the Photography page lists. */
const photoCollections = defineCollection({
  loader: glob({
    pattern: '**/*.json',
    base: './src/content/photo-collections',
  }),
  schema: photoCollectionSchema,
});

/** Books and websites on the Resources page. */
const resources = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/resources' }),
  schema: resourceSchema,
});

/** Professional history entries. */
const resume = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/resume' }),
  schema: resumeSchema,
});

/** Preserved quotations. */
const quotes = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/quotes' }),
  schema: quoteSchema,
});

export const collections = {
  photos,
  photoCollections,
  resources,
  resume,
  quotes,
};
