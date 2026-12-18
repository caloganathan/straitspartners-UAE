import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/** Every page carries the answer-first fields (playbook section 5.3). scripts/validate-content.mjs enforces the length rules. */
const faq = z.array(z.object({ q: z.string().min(10), a: z.string().min(30) }));
const sources = z.array(z.object({ label: z.string(), url: z.string().url() }));

const products = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/products' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string(),
    description: z.string(),
    answer: z.string(),
    order: z.number(),
    category: z.enum(['Sell and engage', 'Finance and operations', 'People', 'Platform']),
    icon: z.string(),
    keyFacts: z.array(z.string()).min(3).max(6),
    offer: z.array(z.string()).min(4),
    faq,
    sources: sources.min(1),
    dateReviewed: z.coerce.date(),
    signupUrl: z.string().url().optional(),
  }),
});

const services = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/services' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string(),
    description: z.string(),
    answer: z.string(),
    order: z.number(),
    icon: z.string(),
    steps: z.array(z.object({ title: z.string(), text: z.string() })).min(3),
    deliverables: z.array(z.string()).min(3),
    /** Optional answer-block facts (handover v2 AEO-04). Only facts already stated on the page; gaps are listed in seo/aeo-content-audit.csv. */
    keyFacts: z.array(z.string()).max(6).optional(),
    faq,
    sources: sources.default([]),
    dateReviewed: z.coerce.date(),
  }),
});

const articles = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string(),
    description: z.string(),
    answer: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date(),
    product: z.string().optional(),
    tags: z.array(z.string()).default([]),
    /** Optional. Defaults to the file name; scripts/build-covers.mjs generates /images/blog/<cover>.webp at build time. */
    cover: z.string().optional(),
    /** Optional answer-block facts (handover v2 AEO-04). Only facts already stated in the article; gaps are listed in seo/aeo-content-audit.csv. */
    keyFacts: z.array(z.string()).max(6).optional(),
    coverAlt: z.string().optional(),
    faq: faq.optional(),
    sources: sources.default([]),
    dateReviewed: z.coerce.date(),
  }),
});

/**
 * Case studies (XP-04). Published only with the client's written permission on file and results the client has
 * confirmed. While the folder is empty, no case-study page, link or home section is built.
 */
const caseStudies = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/case-studies' }),
  schema: z.object({
    title: z.string(),
    seoTitle: z.string(),
    description: z.string(),
    answer: z.string(),
    client: z.string(),
    industry: z.string(),
    country: z.string(),
    products: z.array(z.string()).min(1),
    challenge: z.string(),
    approach: z.array(z.string()).min(2),
    results: z.array(z.object({ metric: z.string(), value: z.string(), evidence: z.string() })).min(1),
    quote: z.object({ text: z.string(), name: z.string(), role: z.string() }).optional(),
    /** Date the client gave written permission to publish (kept on file, never published). */
    permissionDate: z.coerce.date(),
    date: z.coerce.date(),
    faq: faq.optional(),
  }),
});

export const collections = { products, services, articles, caseStudies };
