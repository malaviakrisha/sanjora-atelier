"use client";

// Adapted from the supplied Lightswind Expandable Search Bar.
import {useEffect, useId, useRef, useState, type FormEvent} from "react";
import {motion, useReducedMotion} from "framer-motion";
import {ArrowLeft, Search, X} from "lucide-react";
import {cn} from "@/lib/utils";

interface ExpandableSearchBarProps {
  action?: string;
  placeholder?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  className?: string;
  expandedWidth?: string | number;
  wideTrigger?: boolean;
}

export function ExpandableSearchBar({
  action,
  placeholder = "Search…",
  onChange,
  onSubmit,
  className,
  expandedWidth = "18rem",
  wideTrigger = false,
}: ExpandableSearchBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const fieldId = useId();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (expanded) input.current?.focus();
  }, [expanded]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || (!event.metaKey && !event.ctrlKey)
        || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;

      event.preventDefault();
      setExpanded(true);
      input.current?.focus();
    }

    document.addEventListener("keydown", handleShortcut);
    return () => document.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    if (!expanded || query) return;

    function dismissEmptySearch(event: PointerEvent) {
      if (event.target instanceof Node && !form.current?.contains(event.target)) {
        setExpanded(false);
      }
    }

    document.addEventListener("pointerdown", dismissEmptySearch);
    return () => document.removeEventListener("pointerdown", dismissEmptySearch);
  }, [expanded, query]);

  function change(value: string) {
    setQuery(value);
    onChange?.(value);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    const term = query.trim();
    if (!term || onSubmit || !action) event.preventDefault();
    if (term) onSubmit?.(term);
  }

  return (
    <motion.form
      ref={form}
      role="search"
      aria-label="Storefront search"
      method="get"
      action={action}
      initial={false}
      data-expanded={expanded}
      animate={wideTrigger ? undefined : {width: expanded ? expandedWidth : "2.75rem"}}
      transition={reducedMotion ? {duration: 0} : {type: "spring", stiffness: 400, damping: 34}}
      onSubmit={submit}
      onKeyDown={event => {
        if (!expanded || event.key !== "Escape") return;
        event.preventDefault();
        setExpanded(false);
        trigger.current?.focus();
      }}
      className={cn("relative flex h-11 max-w-full items-center rounded-full border border-current/25 bg-white/70", className)}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={expanded ? "Close search" : "Open search"}
        aria-expanded={expanded}
        aria-controls={fieldId}
        aria-keyshortcuts="Control+K Meta+K"
        onClick={() => setExpanded(!expanded)}
        className="absolute inset-y-0 left-0 inline-flex w-11 items-center justify-center rounded-full bg-transparent p-0 text-inherit hover:bg-black/5"
      >
        {expanded ? <ArrowLeft aria-hidden="true" size={17}/> : <Search aria-hidden="true" size={17}/>}
        {wideTrigger && !expanded && <>
          <span className="atelier-search-label">{placeholder}</span>
          <kbd aria-hidden="true" className="atelier-shortcut">Ctrl K</kbd>
        </>}
      </button>
      <div id={fieldId} hidden={!expanded} className="min-w-0 flex-1 overflow-hidden rounded-full [&_:focus-visible]:outline-offset-[-3px]">
        <div className="flex min-w-0 items-center pl-10">
          <input
            ref={input}
            name="q"
            aria-label="Search catalogue"
            type="search"
            maxLength={80}
            value={query}
            onChange={event => change(event.target.value)}
            placeholder={placeholder}
            className="mt-0! min-w-0 flex-1 appearance-none rounded-none! border-0! bg-transparent! px-1! py-2! text-sm [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query ? (
            <>
              <button type="button" aria-label="Clear search"
                onClick={() => {
                  change("");
                  input.current?.focus();
                }}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-transparent p-0 text-inherit hover:bg-black/5"
              >
                <X aria-hidden="true" size={16}/>
              </button>
              <button type="submit" aria-label="Submit search"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-transparent p-0 text-inherit hover:bg-black/5"
              >
                <Search aria-hidden="true" size={16}/>
              </button>
            </>
          ) : (
            <kbd aria-hidden="true" className="mr-3 hidden shrink-0 rounded bg-black/5 px-1 text-[10px] sm:inline">Ctrl/⌘ K</kbd>
          )}
        </div>
      </div>
    </motion.form>
  );
}
