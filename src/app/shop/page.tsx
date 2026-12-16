import {Browse} from "@/features/catalogue/browse";
export const metadata={title:"Jewellery catalogue | Sanjora Atelier"};
export default async function Shop({searchParams}:PageProps<"/shop">){
  return <Browse raw={await searchParams}/>;
}
