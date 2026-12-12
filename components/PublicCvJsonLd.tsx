import { publicResumePath } from "@/lib/paths";
import { hasPublicResumeContent } from "@/lib/publicResume";
import { SITE_NAME, siteUrl } from "@/lib/site";
import type { ResumeData } from "@/lib/types";

function asUrl(value?: string) {
  const text = (value || "").trim();
  if (!text || /\s/.test(text)) return "";
  if (/^https?:\/\//i.test(text)) return text;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(text) ? `https://${text}` : "";
}

/**
 * Person structured data for a published CV at cvmatters.net/your-name, so search
 * engines read the page as one person's profile. Email and phone are left out on purpose.
 */
export function PublicCvJsonLd({ slug, data }: { slug: string; data?: ResumeData | null }) {
  if (!data || !hasPublicResumeContent(data)) return null;
  const personal = data.personal || ({} as ResumeData["personal"]);
  const name = personal.fullName?.trim();
  if (!name) return null;

  const url = siteUrl(publicResumePath(slug));
  const sameAs = [personal.linkedin, personal.github, personal.website, personal.portfolio].map(asUrl).filter(Boolean);
  const current = (data.experience || []).find((job) => job.company?.trim());
  const photo = asUrl(personal.photoUrl);

  const person: Record<string, unknown> = {
    "@type": "Person",
    "@id": `${url}#person`,
    name,
    url,
  };
  if (personal.title?.trim()) person.jobTitle = personal.title.trim();
  if (personal.location?.trim()) person.address = { "@type": "PostalAddress", addressLocality: personal.location.trim() };
  if (current?.company) person.worksFor = { "@type": "Organization", name: current.company.trim() };
  if (photo) person.image = photo;
  if (sameAs.length) person.sameAs = sameAs;

  const json = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    name: personal.title?.trim() ? `${name} — ${personal.title.trim()}` : `${name}'s Resume`,
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: siteUrl("/") },
    mainEntity: person,
  };

  return (
    <script
      type="application/ld+json"
      // `<` is escaped so CV text can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(json).replace(/</g, "\\u003c") }}
    />
  );
}
