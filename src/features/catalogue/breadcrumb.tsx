import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/lightswind/breadcrumb";

export function CatalogueBreadcrumb({current}: {current?: string}) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild><Link href="/">Home</Link></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbSeparator />
          {current
            ? <BreadcrumbLink asChild><Link href="/shop">All jewellery</Link></BreadcrumbLink>
            : <BreadcrumbPage>All jewellery</BreadcrumbPage>}
        </BreadcrumbItem>
        {current&&<BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage>{current}</BreadcrumbPage>
        </BreadcrumbItem>}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
