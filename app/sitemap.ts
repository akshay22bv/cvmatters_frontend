import type { MetadataRoute } from "next";
import { fetchBlogPosts } from "@/lib/blog";
import { publicResumePath } from "@/lib/paths";
import { siteUrl } from "@/lib/site";
import { TEMPLATE_SEO, templateImagePath, templatePagePath } from "@/lib/templateSeo";

type PublishedCv = { slug: string; updatedAt?: string };

/** Published CVs at cvmatters.net/<slug>. An empty list if the API is down, so the sitemap still builds. */
async function fetchPublishedCvs(): Promise<PublishedCv[]> {
  const origin = process.env.BACKEND_ORIGIN || "http://127.0.0.1:4000";
  try {
    const response = await fetch(`${origin}/api/sitemap/resumes`, { next: { revalidate: 600 } });
    if (!response.ok) return [];
    const rows = (await response.json()) as PublishedCv[];
    return Array.isArray(rows) ? rows.filter((row) => typeof row?.slug === "string" && row.slug) : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [posts, cvs] = await Promise.all([fetchBlogPosts(), fetchPublishedCvs()]);
  return [
    {
      url: siteUrl("/"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
      images: TEMPLATE_SEO.map((item) => siteUrl(templateImagePath(item))),
    },
    {
      url: siteUrl("/pricing"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: siteUrl("/templates"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
      images: TEMPLATE_SEO.map((item) => siteUrl(templateImagePath(item))),
    },
    // One page per template, each with its preview image (image sitemap for Google Images).
    ...TEMPLATE_SEO.map((item) => ({
      url: siteUrl(templatePagePath(item)),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
      images: [siteUrl(templateImagePath(item))],
    })),
    {
      url: siteUrl("/blog"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: siteUrl("/about"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: siteUrl("/contact"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.55,
    },
    {
      url: siteUrl("/privacy"),
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: siteUrl("/terms"),
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    ...posts.map((post) => ({
      url: siteUrl(`/blog/${post.slug}`),
      lastModified: new Date(post.updatedAt || post.publishedAt || now),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...cvs.map((cv) => ({
      url: siteUrl(publicResumePath(encodeURIComponent(cv.slug))),
      lastModified: cv.updatedAt ? new Date(cv.updatedAt) : now,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}
