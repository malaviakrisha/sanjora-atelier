"use client";

import {useTransition, type FormEvent, type MouseEvent, type ReactNode} from "react";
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

  function navigate(destination: URL) {
    startTransition(() => router.push(destination.pathname + destination.search));
  }

  function submitSearch(event: FormEvent<HTMLDivElement>) {
    const form = event.target;
    if (event.defaultPrevented || !(form instanceof HTMLFormElement) || form.method !== "get" || form.target) return;

    const destination = new URL(form.action);
    if (destination.origin !== location.origin || destination.pathname !== "/shop") return;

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
      <main id="main" className="mx-auto min-h-[55vh] max-w-6xl px-5 py-8 [overflow-wrap:anywhere]">
        {pending && fallback}
        <div hidden={pending} className="space-y-8">{children}</div>
      </main>
      {footer}
    </div>
  );
}
