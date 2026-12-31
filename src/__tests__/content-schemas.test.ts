import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import {
  aboutSectionSchema,
  pageCopySchema,
  photoCollectionSchema,
  photoSchema,
  projectSchema,
  quoteSchema,
  resourceSchema,
  resumeSchema,
  serviceSchema,
} from '../content/schemas';

const contentDir = join(import.meta.dirname, '..', 'content');

const entries = (collection: string): Record<string, unknown>[] =>
  readdirSync(join(contentDir, collection))
    .filter((file) => file.endsWith('.json'))
    .map(
      (file) =>
        JSON.parse(
          readFileSync(join(contentDir, collection, file), 'utf8'),
        ) as Record<string, unknown>,
    );

/** Front matter of every markdown entry in a collection, one object each. */
const frontMatter = (collection: string): Record<string, unknown>[] =>
  readdirSync(join(contentDir, collection))
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const raw = readFileSync(join(contentDir, collection, file), 'utf8');
      const block = /^---\n([\s\S]*?)\n---/.exec(raw)?.[1] ?? '';
      return parse(block) as Record<string, unknown>;
    });

interface SafeParseOutcome {
  success: boolean;
  error?: { issues: { path: PropertyKey[] }[] };
}

/** The dotted path of the first issue, e.g. `cover.alt`. */
const firstIssuePath = (result: SafeParseOutcome): string =>
  (result.error?.issues[0]?.path ?? []).map(String).join('.');

describe('photos schema', () => {
  const photo = {
    src: 'https://example.test/photo.jpg',
    alt: 'A portrait',
    title: 'Portrait',
    collection: 'portraits',
    order: 1,
    width: 1200,
    height: 900,
  };

  it('accepts a complete photograph', () => {
    expect(photoSchema.safeParse(photo).success).toBe(true);
  });

  it('names the missing field', () => {
    const { alt, ...withoutAlt } = photo;
    expect(alt).toBe('A portrait');
    const result = photoSchema.safeParse(withoutAlt);
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('alt');
  });

  it('rejects a src that is not a URL', () => {
    const result = photoSchema.safeParse({ ...photo, src: 'photo.jpg' });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('src');
  });

  it('rejects dimensions that are not positive integers', () => {
    expect(photoSchema.safeParse({ ...photo, width: 0 }).success).toBe(false);
    expect(photoSchema.safeParse({ ...photo, height: 12.5 }).success).toBe(
      false,
    );
  });

  it('rejects a collection id that is not a slug', () => {
    const result = photoSchema.safeParse({
      ...photo,
      collection: 'Portraits 2024',
    });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('collection');
  });

  it('rejects an order that is not a positive integer', () => {
    expect(photoSchema.safeParse({ ...photo, order: 0 }).success).toBe(false);
    expect(photoSchema.safeParse({ ...photo, order: 1.5 }).success).toBe(false);
    const result = photoSchema.safeParse({ ...photo, order: -1 });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('order');
  });
});

describe('photo ordering in content', () => {
  const photos = entries('photos') as {
    collection: string;
    order: number;
  }[];

  const ordersByCollection = new Map<string, number[]>();
  for (const photo of photos) {
    const orders = ordersByCollection.get(photo.collection) ?? [];
    orders.push(photo.order);
    ordersByCollection.set(photo.collection, orders);
  }

  it('gives every photograph an order', () => {
    expect(photos.length).toBe(82);
    for (const photo of photos) {
      expect(Number.isInteger(photo.order)).toBe(true);
      expect(photo.order).toBeGreaterThan(0);
    }
  });

  it('numbers each collection from 1 with no gaps or repeats', () => {
    for (const [collection, orders] of ordersByCollection) {
      const sorted = [...orders].sort((a, b) => a - b);
      const expected = sorted.map((_, index) => index + 1);
      expect(sorted, `${collection} orders`).toEqual(expected);
    }
  });
});

describe('projects ordering in content', () => {
  const files = readdirSync(join(contentDir, 'projects')).filter((file) =>
    file.endsWith('.json'),
  );
  const projects = entries('projects') as {
    order: number;
    title: string;
    start_year?: number;
    end_year?: number;
  }[];

  it('leaves the order to the data, not to the filename', () => {
    expect(files.length).toBe(5);
    for (const file of files) {
      expect(file, `${file} still carries an order prefix`).toMatch(
        /^[a-z][a-z0-9-]*\.json$/,
      );
    }
  });

  it('numbers the cards 1..n with no gaps or repeats', () => {
    const orders = projects
      .map((project) => project.order)
      .sort((a, b) => a - b);
    expect(orders).toEqual([1, 2, 3, 4, 5]);
  });

  it('carries the year of each project, and none for Other Work', () => {
    const years = Object.fromEntries(
      projects.map((project) => [
        project.title,
        [project.start_year, project.end_year],
      ]),
    );

    expect(years).toEqual({
      uBook: [2021, 2021],
      'acamoprjct.com': [2021, 2021],
      'Uber Legal Team Apps': [2019, 2019],
      'My Portfolio!': [2021, 2021],
      'Other Work': [undefined, undefined],
    });
  });

  it('rejects a year that is neither plausible nor a whole number', () => {
    const base = {
      order: 1,
      title: 'uBook',
      subtitle: 'A subtitle.',
      description: 'A description.',
    };
    expect(projectSchema.safeParse({ ...base, start_year: 1800 }).success).toBe(
      false,
    );
    expect(projectSchema.safeParse({ ...base, end_year: 2021.5 }).success).toBe(
      false,
    );
    expect(projectSchema.safeParse({ ...base, start_year: 2021 }).success).toBe(
      true,
    );
  });
});

describe('photoCollections schema', () => {
  const collection = {
    title: 'Portraits',
    slug: 'portraits',
    description: 'People photographed on the street.',
    theme: 'people',
    order: 5,
    cover: {
      src: 'https://example.test/cover.jpg',
      alt: 'A street portrait',
      width: 1600,
      height: 1200,
    },
  };

  it('accepts a collection with a cover', () => {
    expect(photoCollectionSchema.safeParse(collection).success).toBe(true);
  });

  it('names a missing cover field', () => {
    const result = photoCollectionSchema.safeParse({
      ...collection,
      cover: { src: collection.cover.src, alt: '', width: 10, height: 10 },
    });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('cover.alt');
  });
});

describe('photoCollections ordering in content', () => {
  const collections = entries('photo-collections') as {
    slug: string;
    theme: string;
    order: number;
  }[];

  it('numbers the ten collections 1..n with no gaps or repeats', () => {
    expect(collections.length).toBe(10);
    const orders = collections
      .map((entry) => entry.order)
      .sort((a, b) => a - b);
    expect(orders).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('groups them under the three themes the page prints', () => {
    const byTheme = new Map<string, number>();
    for (const entry of collections) {
      byTheme.set(entry.theme, (byTheme.get(entry.theme) ?? 0) + 1);
    }
    expect(Object.fromEntries(byTheme)).toEqual({
      'current-events': 4,
      people: 2,
      places: 4,
    });
  });
});

describe('serviceSchema', () => {
  const service = {
    index: '01',
    slug: 'software-engineering',
    title: 'Software engineering',
    deliverables: ['System design'],
  };

  it('accepts a numbered row', () => {
    expect(serviceSchema.safeParse(service).success).toBe(true);
  });

  it('rejects a row number that is not two digits', () => {
    for (const index of ['1', '001', ' 01', 'ab']) {
      const result = serviceSchema.safeParse({ ...service, index });
      expect(result.success, index).toBe(false);
      expect(firstIssuePath(result), index).toBe('index');
    }
  });

  it('rejects an empty deliverables list', () => {
    const result = serviceSchema.safeParse({ ...service, deliverables: [] });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('deliverables');
  });

  it('rejects a link that is not a URL', () => {
    const result = serviceSchema.safeParse({
      ...service,
      links: [{ label: 'Abacaxi', href: 'abacaxiapp.com' }],
    });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('links.0.href');
  });
});

describe('pageCopySchema', () => {
  const copy = {
    paragraphs: ['One paragraph of page copy.'],
  };

  it('accepts a block of paragraphs', () => {
    expect(pageCopySchema.safeParse(copy).success).toBe(true);
  });

  it('accepts the optional image beside the copy', () => {
    const result = pageCopySchema.safeParse({
      ...copy,
      image: {
        src: 'https://example.test/me.jpeg',
        alt: 'Gilberto Garcia',
        width: 160,
        height: 160,
      },
    });
    expect(result.success).toBe(true);
  });

  it('rejects a block with no paragraphs', () => {
    const result = pageCopySchema.safeParse({ paragraphs: [] });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('paragraphs');
  });

  it('rejects an image with no alt text', () => {
    const result = pageCopySchema.safeParse({
      ...copy,
      image: {
        src: 'https://example.test/me.jpeg',
        alt: '',
        width: 1,
        height: 1,
      },
    });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('image.alt');
  });
});

describe('aboutSectionSchema', () => {
  const section = { order: 1, title: 'Elevator Pitch' };

  it('accepts a narrative section', () => {
    expect(aboutSectionSchema.safeParse(section).success).toBe(true);
  });

  it('names a missing title', () => {
    const result = aboutSectionSchema.safeParse({ order: 1 });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('title');
  });

  it('rejects an order that is not a positive integer', () => {
    expect(aboutSectionSchema.safeParse({ ...section, order: 0 }).success).toBe(
      false,
    );
  });
});

describe('resources schema', () => {
  const resource = {
    title: 'The Go Programming Language',
    url: 'https://www.gopl.io/',
    type: 'book',
    topic: 'software-engineering',
    credit: 'Book by Alan A. A. Donovan and Brian W. Kernighan',
    description: 'A practical guide to writing Go.',
  };

  it('accepts a book', () => {
    expect(resourceSchema.safeParse(resource).success).toBe(true);
  });

  it('accepts a website', () => {
    expect(
      resourceSchema.safeParse({ ...resource, type: 'website' }).success,
    ).toBe(true);
  });

  it('rejects an unknown type and names the field', () => {
    const result = resourceSchema.safeParse({ ...resource, type: 'podcast' });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('type');
  });

  it('rejects an unknown topic and names the field', () => {
    const result = resourceSchema.safeParse({ ...resource, topic: 'cooking' });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('topic');
  });
});

describe('resume schema', () => {
  const role = {
    role: 'Software Engineer',
    organization: 'Uber Technologies, Inc.',
    period: '2019 - 2021',
    highlights: ['Built internal legal team apps.'],
  };

  it('accepts a role with highlights', () => {
    expect(resumeSchema.safeParse(role).success).toBe(true);
  });

  it('requires at least one highlight', () => {
    const result = resumeSchema.safeParse({ ...role, highlights: [] });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('highlights');
  });
});

describe('quotes schema', () => {
  it('accepts a quote with an attribution and optional source', () => {
    const result = quoteSchema.safeParse({
      text: ['A line worth keeping.'],
      attribution: '- Someone',
      source: {
        label: 'AngelList.co',
        href: 'https://angel.co/u/gilbertogarcia209',
      },
    });
    expect(result.success).toBe(true);
  });

  it('requires text and names the field', () => {
    const result = quoteSchema.safeParse({ attribution: '- Someone' });
    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('text');
  });
});

describe('content on disk', () => {
  it('holds both preserved quotes verbatim', () => {
    const quotes = entries('quotes').map((quote) => quoteSchema.parse(quote));
    const about = quotes.find((quote) =>
      quote.attribution.includes('Malcom X'),
    );
    const home = quotes.find((quote) =>
      quote.attribution.includes('David Tian'),
    );

    expect(about?.text.join(' ')).toBe(
      '"The future belongs to those who prepare for it today"',
    );
    expect(about?.attribution).toBe('- Malcom X');

    expect(home?.text).toHaveLength(3);
    expect(home?.text[2]).toBe(
      'Having worked with him at Uber, I highly recommend Gilberto as a software engineer!"',
    );
    expect(home?.attribution).toBe(
      '- David Tian, Senior Software Engineer, Uber Technologies, Inc.',
    );
    expect(home?.source).toBeUndefined();
  });

  it('validates every entry on disk against its schema', () => {
    const schemas = {
      photos: photoSchema,
      'photo-collections': photoCollectionSchema,
      projects: projectSchema,
      resources: resourceSchema,
      resume: resumeSchema,
      quotes: quoteSchema,
      services: serviceSchema,
      'page-copy': pageCopySchema,
    } as const;

    for (const [collection, schema] of Object.entries(schemas)) {
      for (const entry of entries(collection)) {
        const result = schema.safeParse(entry);
        expect(
          result.success,
          `${collection} entry failed: ${JSON.stringify(result.error?.issues ?? [])}`,
        ).toBe(true);
      }
    }
  });

  it('validates the ten narrative sections on disk', () => {
    const sections = frontMatter('about');
    expect(sections).toHaveLength(10);

    for (const section of sections) {
      const result = aboutSectionSchema.safeParse(section);
      expect(
        result.success,
        `about section failed: ${JSON.stringify(result.error?.issues ?? [])}`,
      ).toBe(true);
    }

    const orders = sections
      .map((section) => section.order)
      .sort((a, b) => Number(a) - Number(b));
    expect(orders).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});
