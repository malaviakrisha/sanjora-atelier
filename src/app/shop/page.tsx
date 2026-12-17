import {Browse} from "@/features/catalogue/browse";
import {previewMetadata} from "@/lib/storefront-seo";
export const metadata=previewMetadata("/shop","Jewellery catalogue | Sanjora Atelier");
export default async function Shop({searchParams}:PageProps<"/shop">){
  return <Browse raw={await searchParams}/>;
}
