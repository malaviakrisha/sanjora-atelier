import {Browse} from "@/features/catalogue/browse";
import {slug} from "@/lib/validation/discovery";
export async function generateMetadata({params}:PageProps<"/shop/[kind]/[slug]">){
  const group=await params;
  if(!["category","collection"].includes(group.kind)||!slug(group.slug)) return {};
  return {title:group.slug.replaceAll("-"," ")+" | Sanjora Atelier",
    alternates:{canonical:process.env.APP_ORIGIN+"/shop/"+group.kind+"/"+group.slug}};
}
export default async function Group({params,searchParams}:PageProps<"/shop/[kind]/[slug]">){
  return <Browse raw={await searchParams} group={await params}/>;
}
