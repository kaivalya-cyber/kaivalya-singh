import type { MetadataRoute } from "next";
import { projects } from "@/content/projects";

const BASE_URL = "https://kaivalya-singh.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return [
    { url: BASE_URL, lastModified, changeFrequency: "monthly", priority: 1 },
    ...projects
      .filter((p) => p.flagship)
      .map((p) => ({
        url: `${BASE_URL}/projects/${p.slug}`,
        lastModified,
        changeFrequency: "yearly" as const,
        priority: 0.8,
      })),
  ];
}
