"use client";

// Adapted from the supplied Lightswind Top Sticky Bar.
// The original kept the hidden bar mounted at opacity 0, where it silently covered
// and blocked whatever sat at the top of the viewport. Here a hidden bar is
// unmounted. The scroll listener is passive, motion is removed under reduced
// motion, and `duplicate` hides a copy of an in-flow notice from assistive
// technology so the notice is not announced twice.
import {useEffect, useState, type ReactNode} from "react";
import {AnimatePresence, motion, useReducedMotion, type Easing} from "framer-motion";
import {cn} from "@/lib/utils";

export interface TopStickyBarProps {
  /** Controls visibility. Ignored when `showOnScroll` is true. */
  show?: boolean;
  /** Show the bar only after the page scrolls past `scrollThreshold`. */
  showOnScroll?: boolean;
  /** Scroll distance in CSS pixels before the bar appears. */
  scrollThreshold?: number;
  /** The content repeats a notice already in the page, so hide it from assistive technology. */
  duplicate?: boolean;
  children: ReactNode;
  className?: string;
  /** Render one static notice inside an already-sticky shared frame. */
  inFlow?: boolean;
  /** Animation duration in seconds. */
  duration?: number;
  ease?: Easing | Easing[];
  initialY?: number;
  visibleY?: number;
  hiddenY?: number;
}

export function TopStickyBar({
  show = false, showOnScroll = false, scrollThreshold = 200, duplicate = false, inFlow = false, children, className,
  duration = 0.4, ease = "easeInOut", initialY = -50, visibleY = 0, hiddenY = -50,
}: TopStickyBarProps) {
  const [scrolled, setScrolled] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!showOnScroll) return;
    const update = () => setScrolled(window.scrollY > scrollThreshold);
    update();
    window.addEventListener("scroll", update, {passive: true});
    return () => window.removeEventListener("scroll", update);
  }, [showOnScroll, scrollThreshold]);

  const visible = showOnScroll ? scrolled : show;
  const transition = reduced ? {duration: 0} : {duration, ease};
  if (inFlow) return visible ? <div className={className}
    aria-hidden={duplicate || undefined} inert={duplicate || undefined}>{children}</div> : null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden={duplicate || undefined}
          inert={duplicate || undefined}
          initial={reduced ? false : {y: initialY, opacity: 0}}
          animate={{y: visibleY, opacity: 1}}
          exit={reduced ? {opacity: 0, transition: {duration: 0}} : {y: hiddenY, opacity: 0}}
          transition={transition}
          className={cn("fixed inset-x-0 top-0 z-[60] bg-zinc-800 py-1 text-center text-sm text-white shadow-md", className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default TopStickyBar;
