import type {MetadataRoute} from "next";
import {discover,publishedSlugs} from "@/server/store";
import {storefrontUrl} from "@/lib/storefront-seo";
export const dynamic="force-dynamic";

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  if(process.env.APP_ENV!=="local"||!process.env.SUPABASE_URL) return [];
  const [{groups},slugs]=await Promise.all([discover(),publishedSlugs()]);
  return ["/","/shop",...groups.map(g=>"/shop/"+g.kind+"/"+g.slug),
    ...slugs.map(s=>"/shop/product/"+s)].flatMap(path=>{
      const url=storefrontUrl(path);
      return url?[{url}]:[];
    });
}
