"use client";

// Adapted from the supplied Lightswind Image Reveal.
// Each row is an ordinary link. On devices with a fine hover pointer, a decorative
// photo follows the mouse, or sits beside a keyboard-focused row. Phones and other
// touch devices show a small lazy thumbnail in each row instead, so nothing depends
// on hover. The demo's hotlinked stock photos are replaced by caller-supplied,
// same-origin images, and the floating photo jumps without springs under reduced motion.
import {useRef, useState, type FocusEvent, type PointerEvent} from "react";
import Image from "next/image";
import Link from "next/link";
import {AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring} from "framer-motion";
import {ArrowUpRight} from "lucide-react";
import {cn} from "@/lib/utils";

export interface ImageRevealItem {
  href: string;
  label: string;
  /** Same-origin image path. Rows without one show no thumbnail or floating photo. */
  image?: string;
}

export interface ImageRevealProps {
  items: ImageRevealItem[];
  className?: string;
  /** Floating photo size in CSS pixels. */
  imageWidth?: number;
  imageHeight?: number;
}

const hoverPointer = "(min-width: 1100px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const gap = 24;

export function ImageReveal({items, className, imageWidth = 240, imageHeight = 300}: ImageRevealProps) {
  const [active, setActive] = useState<number | null>(null);
  const [floating, setFloating] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, {stiffness: 300, damping: 40});
  const springY = useSpring(y, {stiffness: 300, damping: 40});
  const shown = active === null ? undefined : items[active];

  function canFloat() {
    return typeof window !== "undefined" && window.matchMedia(hoverPointer).matches;
  }

  // The photo sits beside the pointer rather than under it, so it never hides the
  // label being read. It flips to the pointer's left near the viewport's right edge.
  function place(pointerX: number, top: number, jump: boolean) {
    const right = pointerX + gap;
    const left = right + imageWidth > window.innerWidth - 8 ? Math.max(8, pointerX - gap - imageWidth) : right;
    x.set(left);
    y.set(top);
    if (jump) {
      springX.jump(left);
      springY.jump(top);
    }
  }

  function pointerMove(event: PointerEvent<HTMLUListElement>) {
    if (event.pointerType !== "mouse" || !canFloat()) return;
    place(event.clientX, event.clientY, !floating);
  }

  function pointerEnter(event: PointerEvent<HTMLLIElement>, index: number) {
    if (event.pointerType !== "mouse" || !canFloat()) return;
    place(event.clientX, event.clientY, !floating);
    setActive(index);
    setFloating(true);
  }

  // Keyboard users get the same photo, anchored beside the focused row.
  function focus(event: FocusEvent<HTMLAnchorElement>, index: number) {
    setActive(index);
    if (!canFloat() || !event.currentTarget.matches(":focus-visible")) return setFloating(false);
    const row = event.currentTarget.getBoundingClientRect();
    // Anchor beside the arrow at the row's right end; place() flips it left of that point.
    place(row.right - 48, row.top + row.height / 2, true);
    setFloating(true);
  }

  function clear() {
    setActive(null);
    setFloating(false);
  }

  return (
    <div className={cn("relative", className)}>
      <ul
        ref={list}
        className="border-t border-current/20"
        onPointerMove={pointerMove}
        onPointerLeave={clear}
        onBlur={event => {
          if (!list.current?.contains(event.relatedTarget)) clear();
        }}
      >
        {items.map((item, index) => (
          <li key={item.href} onPointerEnter={event => pointerEnter(event, index)} className="relative border-b border-current/20">
            <Link
              prefetch={false}
              href={item.href}
              onFocus={event => focus(event, index)}
              className="group flex min-h-16 items-center gap-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#965820]"
            >
              <span aria-hidden="true" className="size-14 shrink-0 overflow-hidden rounded-sm bg-current/5 [@media(min-width:1100px)_and_(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]:hidden">
                {/* Decorative: the link text names the destination. */}
                {item.image && <Image unoptimized src={item.image} alt="" width={56} height={56} loading="lazy" className="size-full object-cover" />}
              </span>
              <span className="min-w-0 flex-1 text-2xl leading-tight md:text-4xl">{item.label}</span>
              <ArrowUpRight
                aria-hidden="true"
                className={cn("size-6 shrink-0 motion-safe:transition-transform motion-safe:duration-300",
                  active === index && "motion-safe:translate-x-1 motion-safe:-translate-y-1")}
              />
            </Link>
            <span
              aria-hidden="true"
              className={cn("pointer-events-none absolute bottom-0 left-0 h-0.5 bg-current motion-safe:transition-[width] motion-safe:duration-300",
                active === index ? "w-full" : "w-0")}
            />
          </li>
        ))}
      </ul>
      <AnimatePresence>
        {floating && shown?.image && (
          <motion.img
            key={shown.href}
            src={shown.image}
            alt=""
            aria-hidden="true"
            width={imageWidth}
            height={imageHeight}
            initial={reduced ? false : {opacity: 0, scale: 0.85}}
            animate={{opacity: 1, scale: 1}}
            exit={reduced ? {opacity: 0, transition: {duration: 0}} : {opacity: 0, scale: 0.85}}
            transition={reduced ? {duration: 0} : {type: "spring", stiffness: 300, damping: 30}}
            style={{left: reduced ? x : springX, top: reduced ? y : springY, width: imageWidth, height: imageHeight, translateY: "-50%"}}
            className="pointer-events-none fixed z-30 rounded-md bg-white object-cover shadow-2xl"
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export default ImageReveal;
