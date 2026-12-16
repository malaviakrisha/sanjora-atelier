// Adapted from the supplied Lightswind Breadcrumb.
import {cloneElement, isValidElement, type ComponentPropsWithRef} from "react";
import {ChevronRight, MoreHorizontal} from "lucide-react";
import {cn} from "@/lib/utils";

export function Breadcrumb(props: ComponentPropsWithRef<"nav">) {
  return <nav aria-label="Breadcrumb" {...props} />;
}

export function BreadcrumbList({className, ...props}: ComponentPropsWithRef<"ol">) {
  return <ol {...props} className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-sm", className)} />;
}

export function BreadcrumbItem({className, ...props}: ComponentPropsWithRef<"li">) {
  return <li {...props} className={cn("inline-flex min-w-0 max-w-full items-baseline gap-2", className)} />;
}

type AnchorProps = ComponentPropsWithRef<"a">;

export function BreadcrumbLink({asChild, className, children, ...props}: AnchorProps & {asChild?: boolean}) {
  const classes = "inline-flex min-h-11 items-center rounded-sm py-2 underline underline-offset-4 hover:decoration-2";

  if (asChild) {
    if (!isValidElement<AnchorProps>(children)) {
      throw new Error("BreadcrumbLink with asChild requires a single link element");
    }

    return cloneElement(children, {
      ...props,
      className: cn(classes, className, children.props.className),
    });
  }

  return <a {...props} className={cn(classes, className)}>{children}</a>;
}

export function BreadcrumbPage({className, ...props}: ComponentPropsWithRef<"span">) {
  return <span {...props} aria-current="page" className={cn("min-w-0 font-medium [overflow-wrap:anywhere]", className)} />;
}

export function BreadcrumbSeparator({children, className, ...props}: ComponentPropsWithRef<"span">) {
  return (
    <span {...props} aria-hidden="true" className={cn("inline-flex shrink-0 self-center opacity-60 [&>svg]:size-3.5", className)}>
      {children ?? <ChevronRight />}
    </span>
  );
}

export function BreadcrumbEllipsis({className, ...props}: ComponentPropsWithRef<"span">) {
  return (
    <span {...props} className={cn("inline-flex items-center", className)}>
      <MoreHorizontal aria-hidden="true" size={16} />
      <span className="sr-only">More pages</span>
    </span>
  );
}
