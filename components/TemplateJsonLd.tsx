import { SITE_NAME, siteUrl } from "@/lib/site";
import {
  TEMPLATE_IMAGE_H,
  TEMPLATE_IMAGE_W,
  templateImagePath,
  templatePagePath,
  type TemplateSeo,
} from "@/lib/templateSeo";

/** ImageObject with the creator / licence fields Google Images shows in its panel. */
export function templateImageObject(item: TemplateSeo) {
  return {
    "@type": "ImageObject",
    "@id": `${siteUrl(templatePagePath(item))}#image`,
    contentUrl: siteUrl(templateImagePath(item)),
    url: siteUrl(templateImagePath(item)),
    name: `${item.headline} — ${SITE_NAME}`,
    caption: item.alt,
    description: item.description,
    width: TEMPLATE_IMAGE_W,
    height: TEMPLATE_IMAGE_H,
    encodingFormat: "image/webp",
    representativeOfPage: true,
    creator: { "@type": "Organization", name: SITE_NAME, url: siteUrl("/") },
    creditText: SITE_NAME,
    copyrightNotice: `© ${SITE_NAME}`,
    license: siteUrl("/terms"),
    acquireLicensePage: siteUrl(templatePagePath(item)),
  };
}

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with "<" escaped cannot break out of the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
