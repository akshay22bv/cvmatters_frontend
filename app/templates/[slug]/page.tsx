import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd, templateImageObject } from "@/components/TemplateJsonLd";
import { SITE_NAME, siteUrl } from "@/lib/site";
import {
  TEMPLATE_IMAGE_H,
  TEMPLATE_IMAGE_W,
  TEMPLATE_SEO,
  templateImagePath,
  templatePagePath,
  templateSeoBySlug,
  templateStartPath,
} from "@/lib/templateSeo";

type PageProps = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return TEMPLATE_SEO.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const item = templateSeoBySlug(slug);
  if (!item) return { title: "Template not found" };
  const url = siteUrl(templatePagePath(item));
  const image = siteUrl(templateImagePath(item));
  const title = `${item.headline} — Free${item.columns === "two" ? " Two-Column" : ""} CV Template`;
  return {
    title: { absolute: `${title} · ${SITE_NAME}` },
    description: item.description,
    keywords: [
      item.headline.toLowerCase(),
      `${item.name.toLowerCase()} resume template`,
      "resume template",
      "CV template",
      "ATS resume template",
      item.photo ? "resume template with photo" : "resume template without photo",
      item.columns === "two" ? "two column resume template" : "single column resume template",
    ],
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description: item.description,
      images: [{ url: image, width: TEMPLATE_IMAGE_W, height: TEMPLATE_IMAGE_H, alt: item.alt, type: "image/webp" }],
    },
    twitter: { card: "summary_large_image", title, description: item.description, images: [image] },
  };
}

export default async function TemplatePage({ params }: PageProps) {
  const { slug } = await params;
  const item = templateSeoBySlug(slug);
  if (!item) notFound();

  const index = TEMPLATE_SEO.findIndex((entry) => entry.id === item.id);
  const related = [
    ...TEMPLATE_SEO.filter((entry) => entry.id !== item.id && entry.columns === item.columns),
    ...TEMPLATE_SEO.filter((entry) => entry.id !== item.id && entry.columns !== item.columns),
  ].slice(0, 3);
  const prev = TEMPLATE_SEO[(index - 1 + TEMPLATE_SEO.length) % TEMPLATE_SEO.length]!;
  const next = TEMPLATE_SEO[(index + 1) % TEMPLATE_SEO.length]!;

  const url = siteUrl(templatePagePath(item));
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#page`,
        url,
        name: item.headline,
        description: item.description,
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: siteUrl("/") },
        primaryImageOfPage: { "@id": `${url}#image` },
        image: { "@id": `${url}#image` },
      },
      templateImageObject(item),
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl("/") },
          { "@type": "ListItem", position: 2, name: "Resume templates", item: siteUrl("/templates") },
          { "@type": "ListItem", position: 3, name: item.headline, item: url },
        ],
      },
    ],
  };

  return (
    <main className="tpl-page">
      <JsonLd data={jsonLd} />
      <div className="board-rail">
        <nav className="tpl-crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> <span aria-hidden="true">/</span>{" "}
          <Link href="/templates">Resume templates</Link> <span aria-hidden="true">/</span> <span>{item.name}</span>
        </nav>
      </div>
      <article className="board-rail tpl-detail">
        <figure className="tpl-detail-figure">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={templateImagePath(item)}
            alt={item.alt}
            width={TEMPLATE_IMAGE_W}
            height={TEMPLATE_IMAGE_H}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          <figcaption className="sr-only">{item.alt}</figcaption>
        </figure>
        <div className="tpl-detail-copy">
          <p className="board-kicker">{item.columns === "two" ? "Two-column" : "Single-column"} template{item.photo ? " · with photo" : ""}</p>
          <h1 className="tpl-title">{item.headline}</h1>
          <p className="tpl-lead">{item.description}</p>
          <Link href={templateStartPath(item)} className="tpl-detail-cta" rel="nofollow">
            Use this template — free
          </Link>
          <h2 className="tpl-sub">What you get</h2>
          <ul className="tpl-ticks">
            {item.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          <h2 className="tpl-sub">Works well for</h2>
          <ul className="tpl-tags">
            {item.bestFor.map((who) => (
              <li key={who}>{who}</li>
            ))}
          </ul>
          <p className="tpl-note">
            Already have a CV? Upload a PDF or Word file on the next screen and your sections are filled into this
            layout automatically. Switch to any other template later without retyping.
          </p>
          <nav className="tpl-pager" aria-label="More templates">
            <Link href={templatePagePath(prev)}>← {prev.name}</Link>
            <Link href={templatePagePath(next)}>{next.name} →</Link>
          </nav>
        </div>
      </article>

      <section className="board-rail tpl-group" aria-labelledby="tpl-related">
        <h2 id="tpl-related" className="tpl-group-title">Similar resume templates</h2>
        <ul className="tpl-grid">
          {related.map((entry) => (
            <li key={entry.id} className="tpl-card">
              <Link href={templatePagePath(entry)} className="tpl-card-link">
                <figure className="tpl-figure">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={templateImagePath(entry)}
                    alt={entry.alt}
                    width={TEMPLATE_IMAGE_W}
                    height={TEMPLATE_IMAGE_H}
                    loading="lazy"
                    decoding="async"
                  />
                  <figcaption>
                    <strong>{entry.headline}</strong>
                    <span>{entry.description}</span>
                  </figcaption>
                </figure>
              </Link>
            </li>
          ))}
        </ul>
        <p className="tpl-all"><Link href="/templates">See all {TEMPLATE_SEO.length} resume templates →</Link></p>
      </section>
    </main>
  );
}
