import type {MetadataRoute} from "next";

export default function robots():MetadataRoute.Robots{
  // No sitemap is advertised. Allowing crawler discovery is a launch action.
  return {rules:{userAgent:"*",disallow:"/"}};
}
