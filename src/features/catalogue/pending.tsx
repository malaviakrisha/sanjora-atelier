"use client";

import {useEffect, useRef, useTransition, type FormEvent, type MouseEvent, type ReactNode} from "react";
import {useRouter} from "next/navigation";

export function CataloguePending({
  header, footer, fallback, children,
}: {
  header: ReactNode;
  footer: ReactNode;
  fallback: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const main = useRef<HTMLElement>(null);
  const focusAfterNavigation = useRef<{href:string;origin:Element|null}|null>(null);

  useEffect(() => {
    if(pending || !focusAfterNavigation.current) return;
    const {href,origin}=focusAfterNavigation.current;
    focusAfterNavigation.current=null;
    // Leave focus alone if the shopper started using another control while waiting.
    if(location.href===href&&(document.activeElement===origin||document.activeElement===document.body))
      main.current?.focus({preventScroll:true});
  },[pending]);

  function navigate(destination: URL) {
    if(destination.href===location.href){
      main.current?.focus();
      return;
    }
    focusAfterNavigation.current={href:destination.href,origin:document.activeElement};
    startTransition(() => router.push(destination.pathname + destination.search));
  }

  function submitSearch(event: FormEvent<HTMLDivElement>) {
    const form = event.target;
    if (event.defaultPrevented || !(form instanceof HTMLFormElement) || form.method !== "get" || form.target) return;

    const destination = new URL(form.action);
    if(destination.origin!==location.origin ||
      !/^\/shop(?:\/(?:category|collection)\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(destination.pathname)) return;

    const fields = new URLSearchParams();
    for (const [name, value] of new FormData(form)) {
      if (typeof value !== "string") return;
      if (value.trim()) fields.append(name, value.trim());
    }

    event.preventDefault();
    destination.search = fields.toString();
    navigate(destination);
  }

  function pageClick(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
      || !(event.target instanceof Element)) return;

    const link = event.target.closest<HTMLAnchorElement>("a[data-catalogue-page]");
    if (!link || link.target || link.hasAttribute("download")) return;

    const destination = new URL(link.href);
    if (destination.origin !== location.origin) return;

    event.preventDefault();
    navigate(destination);
  }

  return (
    <div onSubmit={submitSearch} onClickCapture={pageClick}>
      {header}
      <main id="main" ref={main} tabIndex={-1} className="atelier-wrap min-h-[55vh] py-8 [overflow-wrap:anywhere]">
        {pending && fallback}
        <div hidden={pending} className="space-y-8">{children}</div>
      </main>
      {footer}
    </div>
  );
}
