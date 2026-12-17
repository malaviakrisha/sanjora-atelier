import {Skeleton, TemplateCardSkeleton} from "@/components/lightswind/skeleton";
import {cardGridClass} from "./grid";

export function CatalogueLoading() {
  return (
    <div className="space-y-6">
      <header className="space-y-3 border-b border-current/15 pb-5">
        <h1 className="text-4xl tracking-tight">All jewellery</h1>
        <p role="status" className="font-sans text-sm">Loading jewellery…</p>
      </header>
      <section aria-busy="true" aria-label="Catalogue results">
        <Skeleton className="mb-4 h-5 w-24" />
        <ul aria-hidden="true" className={cardGridClass}>
          <li><TemplateCardSkeleton /></li>
          <li className="hidden min-[420px]:block"><TemplateCardSkeleton /></li>
          <li className="hidden md:block"><TemplateCardSkeleton /></li>
          <li className="hidden lg:block"><TemplateCardSkeleton /></li>
        </ul>
      </section>
    </div>
  );
}
