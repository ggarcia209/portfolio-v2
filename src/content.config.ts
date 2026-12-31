import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';

import {
  aboutSectionSchema,
  photoCollectionSchema,
  projectSchema,
  photoSchema,
  quoteSchema,
  resourceSchema,
  resumeSchema,
  serviceSchema,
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

/** Numbered service rows on the Professional Services page. */
const services = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/services' }),
  schema: serviceSchema,
});

/** Project cards on the Home page. */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/projects' }),
  schema: projectSchema,
});

/** About Me narrative sections, one markdown file each. */
const about = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/about' }),
  schema: aboutSectionSchema,
});

export const collections = {
  photos,
  photoCollections,
  resources,
  resume,
  quotes,
  services,
  about,
  projects,
};
