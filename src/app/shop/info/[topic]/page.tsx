import {notFound} from "next/navigation";
import {PolicyDraft} from "@/features/orders/policy-draft";
import {Frame,info} from "@/features/catalogue/store";

async function heading({params}:PageProps<"/shop/info/[topic]">){
  const {topic}=await params;
  if(!Object.hasOwn(info,topic)) notFound();
  return info[topic];
}
export async function generateMetadata(props:PageProps<"/shop/info/[topic]">){
  return {title:await heading(props)+" | Sanjora Atelier"};
}
export default async function Information(props:PageProps<"/shop/info/[topic]">){
  const {topic}=await props.params;
  return <Frame><h1 className="text-4xl">{await heading(props)}</h1>
    <p>Draft page for local review. Approved information is pending.</p>
    <PolicyDraft topic={topic}/>
  </Frame>;
}
