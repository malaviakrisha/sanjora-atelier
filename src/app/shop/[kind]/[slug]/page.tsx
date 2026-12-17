import {Browse} from "@/features/catalogue/browse";
import {slug} from "@/lib/validation/discovery";
import {previewMetadata} from "@/lib/storefront-seo";
export async function generateMetadata({params}:PageProps<"/shop/[kind]/[slug]">){
  const group=await params;
  if(!["category","collection"].includes(group.kind)||!slug(group.slug)) return {};
  return previewMetadata("/shop/"+group.kind+"/"+group.slug,
    group.slug.replaceAll("-"," ")+" | Sanjora Atelier");
}
export default async function Group({params,searchParams}:PageProps<"/shop/[kind]/[slug]">){
  return <Browse raw={await searchParams} group={await params}/>;
}
