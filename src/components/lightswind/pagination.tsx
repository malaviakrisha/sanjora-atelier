// Adapted from the supplied Lightswind Pagination.
import type {ComponentProps} from "react";
import Link from "next/link";
import {ChevronLeft, ChevronRight, MoreHorizontal} from "lucide-react";
import {cn} from "@/lib/utils";

export function Pagination({className, ...props}: ComponentProps<"nav">) {
  return <nav aria-label="Pagination" {...props} className={cn("flex w-full justify-center", className)} />;
}

export function PaginationContent({className, ...props}: ComponentProps<"ul">) {
  return <ul {...props} className={cn("flex flex-wrap items-center justify-center gap-1 font-sans text-sm", className)} />;
}

export function PaginationItem(props: ComponentProps<"li">) {
  return <li {...props} />;
}

const sizes = {
  default: "min-w-11 px-3",
  sm: "min-w-11 px-2 text-xs",
  lg: "min-w-12 px-5",
  icon: "min-w-11 px-2",
};

type PaginationLinkProps = ComponentProps<typeof Link> & {
  isActive?: boolean;
  sizeValue?: keyof typeof sizes;
};

export function PaginationLink({className, isActive, sizeValue = "icon", ...props}: PaginationLinkProps) {
  return (
    <Link
      prefetch={false}
      {...props}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "inline-flex min-h-11 items-center justify-center rounded-md border border-transparent tabular-nums hover:bg-black/5",
        sizes[sizeValue],
        isActive && "border-current/40 bg-black/5 font-semibold",
        className,
      )}
    />
  );
}

export function PaginationPrevious({className, ...props}: PaginationLinkProps) {
  return (
    <PaginationLink aria-label="Go to previous page" sizeValue="default" {...props} className={cn("gap-1", className)}>
      <ChevronLeft aria-hidden="true" size={16} />
      <span className="hidden sm:inline">Previous</span>
    </PaginationLink>
  );
}

export function PaginationNext({className, ...props}: PaginationLinkProps) {
  return (
    <PaginationLink aria-label="Go to next page" sizeValue="default" {...props} className={cn("gap-1", className)}>
      <span className="hidden sm:inline">Next</span>
      <ChevronRight aria-hidden="true" size={16} />
    </PaginationLink>
  );
}

export function PaginationEllipsis({className, ...props}: ComponentProps<"span">) {
  return (
    <span {...props} className={cn("inline-flex min-h-11 min-w-6 items-center justify-center opacity-70", className)}>
      <MoreHorizontal aria-hidden="true" size={16} />
      <span className="sr-only">Skipped page numbers</span>
    </span>
  );
}
