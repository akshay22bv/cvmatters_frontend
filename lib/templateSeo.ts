import raw from "./templateSeo.data.json";
import imageVersion from "./templateImages.version.json";
import { OFFERED_IDS } from "./catalog";
import type { TemplateId } from "./types";

/**
 * Public, indexable data for each resume template: a keyword slug for
 * /templates/<slug>, a static image under /resume-templates/ (made by
 * `npm run template-images`), and the alt text / copy Google Images reads.
 */
export type TemplateSeo = {
  id: TemplateId;
  slug: string;
  name: string;
  headline: string;
  alt: string;
  description: string;
  bestFor: string[];
  features: string[];
  columns: "one" | "two";
  photo: boolean;
};

/** Natural size of the rendered images (A4 at 96dpi × 1.6). */
export const TEMPLATE_IMAGE_W = 1270;
export const TEMPLATE_IMAGE_H = 1797;

const ALL = raw as TemplateSeo[];

/** Offered templates, in gallery order. */
export const TEMPLATE_SEO: TemplateSeo[] = OFFERED_IDS.map((id) => ALL.find((item) => item.id === id)).filter(
  (item): item is TemplateSeo => !!item,
);

export function templateSeoById(id: string) {
  return TEMPLATE_SEO.find((item) => item.id === id);
}

export function templateSeoBySlug(slug: string) {
  return TEMPLATE_SEO.find((item) => item.slug === slug);
}

/** Static, crawlable image for a template — filename carries the keywords. */
export function templateImagePath(item: Pick<TemplateSeo, "slug">) {
  // ?v= changes each time `npm run template-images` runs, so cached copies refresh.
  return `/resume-templates/${item.slug}.webp?v=${imageVersion.version}`;
}

export function templatePagePath(item: Pick<TemplateSeo, "slug">) {
  return `/templates/${item.slug}`;
}

/** Start a new CV already set to this layout. */
export function templateStartPath(item: Pick<TemplateSeo, "id">) {
  return `/start?template=${encodeURIComponent(item.id)}`;
}
