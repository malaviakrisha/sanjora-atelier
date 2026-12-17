import {notFound} from "next/navigation";
import {PolicyDraft} from "@/features/orders/policy-draft";
import {Frame,info} from "@/features/catalogue/store";
import {CatalogueBreadcrumb} from "@/features/catalogue/breadcrumb";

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
  const title=await heading(props);
  return <Frame>
    <CatalogueBreadcrumb current={title}/>
    <section className="mx-auto max-w-3xl space-y-7 border border-current/15 bg-white/55 px-5 py-8 sm:p-10">
      <header className="space-y-3 border-b border-current/15 pb-6">
        <h1 className="text-4xl tracking-tight sm:text-5xl">{title}</h1>
        <p className="inline-block border border-current/15 bg-[var(--sj-sand)] px-3 py-2 font-sans text-xs leading-relaxed">Draft page for local review. Approved information is pending.</p>
      </header>
      <PolicyDraft topic={topic}/>
    </section>
  </Frame>;
}
