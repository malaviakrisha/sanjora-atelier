"use client";

// Adapted from the supplied Lightswind Accordion.
// Follows the WAI-ARIA accordion pattern: each trigger is a button inside a heading,
// and each panel is a labelled region. Closed panels are inert so hidden links
// cannot receive focus. Heights animate with CSS grid rows, avoiding layout
// measurement, and motion is skipped when the visitor prefers reduced motion.
import {
  createContext, useContext, useId, useState,
  type ComponentPropsWithRef, type KeyboardEvent, type ReactNode,
} from "react";
import {Minus, Plus} from "lucide-react";
import {cn} from "@/lib/utils";

type AccordionState = {
  open: string[];
  toggle: (item: string) => void;
  headingLevel: 2 | 3 | 4;
};

type ItemState = {value: string; triggerId: string; panelId: string; disabled: boolean};

const AccordionContext = createContext<AccordionState | null>(null);
const ItemContext = createContext<ItemState | null>(null);

function useAccordion() {
  const accordion = useContext(AccordionContext);
  const item = useContext(ItemContext);
  if (!accordion || !item) throw new Error("Accordion parts must be used inside Accordion and AccordionItem");
  return {...accordion, ...item, isOpen: accordion.open.includes(item.value)};
}

function normalize(value: string | string[] | undefined) {
  return Array.isArray(value) ? value : value ? [value] : [];
}

export interface AccordionProps extends Omit<ComponentPropsWithRef<"div">, "defaultValue" | "onChange"> {
  type?: "single" | "multiple";
  value?: string | string[];
  defaultValue?: string | string[];
  onValueChange?: (value: string[]) => void;
  collapsible?: boolean;
  /** Heading level that wraps each trigger, matching the surrounding outline. */
  headingLevel?: 2 | 3 | 4;
}

export function Accordion({
  type = "single", value, defaultValue, onValueChange, collapsible = true, headingLevel = 3,
  className, children, ...props
}: AccordionProps) {
  const limit = (items: string[]) => type === "single" ? items.slice(0, 1) : items;
  const [local, setLocal] = useState(() => limit(normalize(defaultValue)));
  const open = value === undefined ? local : limit(normalize(value));

  function toggle(item: string) {
    const isOpen = open.includes(item);
    const next = type === "multiple"
      ? isOpen ? open.filter(entry => entry !== item) : [...open, item]
      : isOpen ? collapsible ? [] : open : [item];
    if (next === open) return;
    if (value === undefined) setLocal(next);
    onValueChange?.(next);
  }

  // Optional arrow-key movement between triggers, as described by WAI-ARIA.
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const target = event.target;
    if (!(target instanceof HTMLButtonElement) || !target.hasAttribute("data-accordion-trigger")) return;
    const triggers = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-accordion-trigger]:not(:disabled)"))
      .filter(trigger => trigger.closest("[data-accordion-root]") === event.currentTarget);
    const index = triggers.indexOf(target);
    if (index < 0) return;
    event.preventDefault();
    const nextIndex = event.key === "Home" ? 0
      : event.key === "End" ? triggers.length - 1
      : (index + (event.key === "ArrowDown" ? 1 : -1) + triggers.length) % triggers.length;
    triggers[nextIndex]?.focus();
  }

  return (
    <AccordionContext.Provider value={{open, toggle, headingLevel}}>
      <div data-accordion-root="" className={cn("border-t border-current/20", className)} onKeyDown={keyDown} {...props}>
        {children}
      </div>
    </AccordionContext.Provider>
  );
}

export interface AccordionItemProps extends ComponentPropsWithRef<"div"> {
  value: string;
  disabled?: boolean;
}

export function AccordionItem({value, disabled = false, className, children, ...props}: AccordionItemProps) {
  const id = useId();
  const context = useContext(AccordionContext);
  const isOpen = context?.open.includes(value) ?? false;
  return (
    <ItemContext.Provider value={{value, triggerId: id + "trigger", panelId: id + "panel", disabled}}>
      <div data-state={isOpen ? "open" : "closed"} className={cn("border-b border-current/20", className)} {...props}>
        {children}
      </div>
    </ItemContext.Provider>
  );
}

export function AccordionTrigger({className, children, ...props}: Omit<ComponentPropsWithRef<"button">, "type" | "onClick">) {
  const {isOpen, toggle, value, triggerId, panelId, disabled, headingLevel} = useAccordion();
  const Heading = `h${headingLevel}` as const;
  const icon = "absolute inset-0 size-5 motion-safe:transition motion-safe:duration-300 motion-safe:ease-in-out";
  return (
    <Heading className="m-0 text-base font-normal">
      <button
        {...props}
        type="button"
        id={triggerId}
        data-accordion-trigger=""
        aria-expanded={isOpen}
        aria-controls={panelId}
        disabled={disabled}
        onClick={() => toggle(value)}
        className={cn(
          // Reset the global button base style, as the sibling Lightswind controls do.
          "flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 rounded-none bg-transparent px-0 py-3 text-left text-inherit hover:bg-transparent",
          "hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#965820]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span>{children}</span>
        <span aria-hidden="true" className="relative size-5 shrink-0">
          <Plus className={cn(icon, isOpen ? "rotate-90 opacity-0" : "rotate-0 opacity-100")} />
          <Minus className={cn(icon, isOpen ? "rotate-0 opacity-100" : "-rotate-90 opacity-0")} />
        </span>
      </button>
    </Heading>
  );
}

export function AccordionContent({className, children, ...props}: ComponentPropsWithRef<"div"> & {children: ReactNode}) {
  const {isOpen, triggerId, panelId} = useAccordion();
  return (
    <div
      {...props}
      id={panelId}
      role="region"
      aria-labelledby={triggerId}
      inert={!isOpen}
      data-state={isOpen ? "open" : "closed"}
      className={cn(
        "grid motion-safe:transition-[grid-template-rows] motion-safe:duration-300 motion-safe:ease-in-out",
        isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className={cn("pb-4 font-sans text-sm", className)}>{children}</div>
      </div>
    </div>
  );
}
