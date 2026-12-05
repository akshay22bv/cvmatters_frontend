import type { MetadataRoute } from "next";
import { fetchBlogPosts } from "@/lib/blog";
import { siteUrl } from "@/lib/site";
import { TEMPLATE_SEO, templateImagePath, templatePagePath } from "@/lib/templateSeo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const posts = await fetchBlogPosts();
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
      url: siteUrl("/examples"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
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
      url: siteUrl("/help"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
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
  ];
}
