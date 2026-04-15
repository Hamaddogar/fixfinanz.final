import { MetadataRoute } from "next";

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "https://fixfinanz.de";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      priority: 1.0,
    },
    {
      url: `${baseUrl}/finanzberater`,
      lastModified: new Date(),
      priority: 0.9,
    },
    {
      url: `${baseUrl}/finanzthemen`,
      lastModified: new Date(),
      priority: 0.8,
    },
    {
      url: `${baseUrl}/registration`,
      lastModified: new Date(),
      priority: 0.6,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date(),
      priority: 0.4,
    },
    {
      url: `${baseUrl}/agb`,
      lastModified: new Date(),
      priority: 0.3,
    },
    {
      url: `${baseUrl}/av-vertrag`,
      lastModified: new Date(),
      priority: 0.3,
    },
    {
      url: `${baseUrl}/datenschutz`,
      lastModified: new Date(),
      priority: 0.3,
    },
    {
      url: `${baseUrl}/impressum`,
      lastModified: new Date(),
      priority: 0.3,
    },
  ];
}
