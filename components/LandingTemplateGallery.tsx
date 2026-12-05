"use client";

import Link from "next/link";
import { templateName, type TemplateId } from "@/lib/types";
import {
  TEMPLATE_IMAGE_H,
  TEMPLATE_IMAGE_W,
  templateImagePath,
  templatePagePath,
  templateSeoById,
} from "@/lib/templateSeo";
import { GalleryResumeThumb } from "./GalleryResumeThumb";

type CatalogItem = { id: TemplateId; blurb: string };

/**
 * Home templates section: a grid of image cards. Each card is a real image file
 * (made by `npm run template-images`) with alt text, a visible name and
 * description next to it, and a link to its /templates/<slug> page — the
 * surrounding text is what Google Images uses to rank the picture.
 */
export function LandingTemplateGallery({
  templates,
  busy,
  onPick,
}: {
  templates: CatalogItem[];
  busy: boolean;
  onPick: (id: TemplateId) => void;
}) {
  return (
    <div className="board-rail">
      <ul className="home-tpl-grid" aria-label="Resume templates">
        {templates.map((item, index) => {
          const seo = templateSeoById(item.id);
          const name = seo?.headline || templateName(item.id);
          return (
            <li key={item.id} className="home-tpl-card">
              <figure className="home-tpl-figure">
                <button
                  type="button"
                  className="home-tpl-shot"
                  disabled={busy}
                  onClick={() => onPick(item.id)}
                  aria-label={`Use the ${name}`}
                >
                  {seo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={templateImagePath(seo)}
                      alt={seo.alt}
                      width={TEMPLATE_IMAGE_W}
                      height={TEMPLATE_IMAGE_H}
                      loading={index < 4 ? "eager" : "lazy"}
                      decoding="async"
                    />
                  ) : (
                    <GalleryResumeThumb templateId={item.id} />
                  )}
                  <span className="home-tpl-hover" aria-hidden="true">
                    Use this template →
                  </span>
                </button>
                <figcaption className="home-tpl-caption">
                  <strong>{name}</strong>
                  <span>{seo?.description || item.blurb}</span>
                </figcaption>
              </figure>
              <div className="home-tpl-actions">
                <button type="button" className="home-tpl-use" disabled={busy} onClick={() => onPick(item.id)}>
                  Use this template
                </button>
                {seo ? (
                  <Link className="home-tpl-more" href={templatePagePath(seo)}>
                    Details
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="home-tpl-all">
        <Link href="/templates">Browse all resume templates →</Link>
      </p>
    </div>
  );
}
