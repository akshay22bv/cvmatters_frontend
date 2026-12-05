import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd, templateImageObject } from "@/components/TemplateJsonLd";
import { SITE_NAME, siteUrl } from "@/lib/site";
import {
  TEMPLATE_IMAGE_H,
  TEMPLATE_IMAGE_W,
  TEMPLATE_SEO,
  templateImagePath,
  templatePagePath,
  templateStartPath,
} from "@/lib/templateSeo";

const TITLE = "Free Resume Templates (ATS-Friendly) — CV Examples to Download";
const DESCRIPTION =
  "Browse free ATS-friendly resume templates: single-column, two-column and photo CV layouts. Preview each design, fill it in online with live preview, and download a PDF.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} · ${SITE_NAME}` },
  description: DESCRIPTION,
  keywords: [
    "resume templates",
    "free resume template",
    "ATS resume template",
    "CV template",
    "CV format",
    "resume format",
    "two column resume template",
    "resume template with photo",
    "resume design",
  ],
  alternates: { canonical: siteUrl("/templates") },
  openGraph: {
    type: "website",
    url: siteUrl("/templates"),
    title: TITLE,
    description: DESCRIPTION,
    images: TEMPLATE_SEO.slice(0, 4).map((item) => ({
      url: siteUrl(templateImagePath(item)),
      width: TEMPLATE_IMAGE_W,
      height: TEMPLATE_IMAGE_H,
      alt: item.alt,
    })),
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [siteUrl(templateImagePath(TEMPLATE_SEO[0]!))],
  },
};

export default function TemplatesPage() {
  const groups = [
    { key: "one", title: "Single-column resume templates", lead: "The safest choice for applicant tracking systems: one column, standard headings, top to bottom.", items: TEMPLATE_SEO.filter((item) => item.columns === "one") },
    { key: "two", title: "Two-column resume templates", lead: "A side column for skills, contact and languages, so more fits on one page.", items: TEMPLATE_SEO.filter((item) => item.columns === "two") },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${siteUrl("/templates")}#page`,
        url: siteUrl("/templates"),
        name: TITLE,
        description: DESCRIPTION,
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: siteUrl("/") },
        primaryImageOfPage: { "@id": `${siteUrl(templatePagePath(TEMPLATE_SEO[0]!))}#image` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: TEMPLATE_SEO.length,
          itemListElement: TEMPLATE_SEO.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: siteUrl(templatePagePath(item)),
            name: item.headline,
            image: siteUrl(templateImagePath(item)),
          })),
        },
      },
      ...TEMPLATE_SEO.map(templateImageObject),
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl("/") },
          { "@type": "ListItem", position: 2, name: "Resume templates", item: siteUrl("/templates") },
        ],
      },
    ],
  };

  return (
    <main className="tpl-page">
      <JsonLd data={jsonLd} />
      <header className="board-rail tpl-hero">
        <nav className="tpl-crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> <span aria-hidden="true">/</span> <span>Resume templates</span>
        </nav>
        <h1 className="tpl-title">Free ATS-friendly resume templates</h1>
        <p className="tpl-lead">
          {TEMPLATE_SEO.length} professionally designed CV templates. Pick one, fill it in with a live preview, then
          download a PDF or share a link. You can switch templates at any time without retyping anything.
        </p>
      </header>

      {groups.map((group) => (
        <section key={group.key} className="board-rail tpl-group" aria-labelledby={`tpl-${group.key}`}>
          <h2 id={`tpl-${group.key}`} className="tpl-group-title">{group.title}</h2>
          <p className="tpl-group-lead">{group.lead}</p>
          <ul className="tpl-grid">
            {group.items.map((item, index) => (
              <li key={item.id} className="tpl-card">
                <Link href={templatePagePath(item)} className="tpl-card-link">
                  <figure className="tpl-figure">
                    {/* Plain <img> keeps one stable, crawlable URL per image (matches the image sitemap). */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={templateImagePath(item)}
                      alt={item.alt}
                      width={TEMPLATE_IMAGE_W}
                      height={TEMPLATE_IMAGE_H}
                      loading={index < 3 && group.key === "one" ? "eager" : "lazy"}
                      decoding="async"
                    />
                    <figcaption>
                      <strong>{item.headline}</strong>
                      <span>{item.description}</span>
                    </figcaption>
                  </figure>
                </Link>
                <Link href={templateStartPath(item)} className="tpl-card-cta" rel="nofollow">
                  Use this template →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="board-rail tpl-faq" aria-labelledby="tpl-faq-title">
        <h2 id="tpl-faq-title" className="tpl-group-title">Choosing a resume template</h2>
        <div className="tpl-prose">
          <p>
            <strong>Applying through job portals?</strong> Start with a single-column template such as Clean, Classic or
            Skyline. Applicant tracking systems read one column from top to bottom, so nothing gets skipped.
          </p>
          <p>
            <strong>Lots of skills or certifications?</strong> A two-column layout like Balance, Accent or Spine keeps
            them in a side column and leaves room for your experience on page one.
          </p>
          <p>
            <strong>Need a photo?</strong> Profile, Sidebar, Ribbon, Harbor and Atlas include a photo slot — common for
            CVs in Europe, the Middle East and parts of Asia. Leave it empty and the layout still works.
          </p>
        </div>
      </section>
    </main>
  );
}
