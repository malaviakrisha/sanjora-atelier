"use client";

// Adapted from the supplied Lightswind UI 3D Image Carousel. The collection
// stays browseable without hydration; rotation is always shopper-controlled.
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import styles from "./3d-image-carousel.module.css";

export interface Slide {
  id: string | number;
  src: string;
  href: string;
  title: string;
  price: string;
  alt: string;
  available?: number;
}

interface ThreeDImageCarouselProps {
  slides: Slide[];
  itemCount?: 3 | 5;
  className?: string;
}

const desktop = "(min-width: 1100px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

// Never duplicate a link to fill an empty position in the cascade.
function position(index: number, active: number, total: number, count: 3 | 5) {
  const step = (index - active + total) % total;
  if (!step) return "now";
  if (step === 1) return "next";
  if (step === total - 1) return "prev";
  if (total >= 5 && count === 5) {
    if (step === 2) return "next2";
    if (step === total - 2) return "prev2";
  }
  return "hidden";
}

function ArrivalImage({ slide }: { slide: Slide }) {
  const [missing, setMissing] = useState(false);
  return <span className={styles.photo}>
    {missing ? <span>Photo unavailable</span> :
      <Image unoptimized width={800} height={800} loading="lazy" draggable={false}
        src={slide.src} alt={slide.alt} onError={() => setMissing(true)} />}
  </span>;
}

export function ThreeDImageCarousel({ slides, itemCount = 5, className }: ThreeDImageCarouselProps) {
  const rail = useRef<HTMLDivElement>(null);
  const dots = useRef<HTMLDivElement>(null);
  const startX = useRef<number | null>(null);
  const dragged = useRef(false);
  const [wide, setWide] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<Slide["id"]>();
  const total = slides.length;
  const active = Math.max(0, slides.findIndex(slide => slide.id === selected));
  const cascade = wide && total >= 3;

  useEffect(() => {
    const query = window.matchMedia(desktop);
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // Keep the same piece in view when leaving coverflow or refreshing stock.
  const selection = useRef(0);
  useEffect(() => {
    if (cascade) return;
    const list = rail.current;
    if (list) list.scrollLeft = selection.current * stride(list);
  }, [cascade, total]);

  if (!total) return null;

  // Snap cards are equally wide with symmetric end margins, including on zoom.
  function stride(list: HTMLDivElement) {
    const first = list.children[0], second = list.children[1];
    return second ? second.getBoundingClientRect().left - first.getBoundingClientRect().left : 1;
  }

  function pick(index: number) {
    const next = (index + total) % total;
    selection.current = next;
    setSelected(slides[next].id);
    if (!cascade && rail.current) rail.current.scrollLeft = next * stride(rail.current);
    return next;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (total < 2 || event.altKey || event.ctrlKey || event.metaKey) return;
    const index = event.key === "ArrowRight" ? active + 1 :
      event.key === "ArrowLeft" ? active - 1 :
      event.key === "Home" ? 0 : event.key === "End" ? total - 1 : null;
    if (index === null) return;
    event.preventDefault();
    const next = pick(index);
    const parent = event.currentTarget.ownerDocument.activeElement?.parentElement;
    if (parent && (parent === dots.current || parent === rail.current)) {
      requestAnimationFrame(() => {
        const target = parent.children[next];
        if (target instanceof HTMLElement) target.focus({preventScroll: true});
      });
    }
  }

  return <div className={cn(styles.carousel, className)} role="group" aria-label="New arrivals"
    aria-roledescription={total > 1 ? "carousel" : undefined} onKeyDown={onKeyDown}>
    <div ref={rail} className={styles.rail} data-cascade={cascade || undefined}
      onScroll={event => {
        if (cascade || total < 2) return;
        const list = event.currentTarget;
        const next = Math.round(list.scrollLeft / stride(list));
        if (slides[next]) {
          selection.current = next;
          setSelected(slides[next].id);
        }
      }}
      onPointerDown={event => {
        dragged.current = false;
        if (!cascade || !event.isPrimary || event.button !== 0) return;
        startX.current = event.clientX;
        const link = event.target instanceof Element && event.target.closest("a");
        if (link) link.setPointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { startX.current = null; }}
      onPointerUp={event => {
        if (startX.current === null || !event.isPrimary) return;
        const delta = event.clientX - startX.current;
        startX.current = null;
        dragged.current = Math.abs(delta) > 12;
        if (Math.abs(delta) > 50) pick(active + (delta < 0 ? 1 : -1));
      }}
      onClickCapture={event => {
        if (dragged.current && event.detail > 0) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}>
      {slides.map((slide, index) => {
        const place = cascade ? position(index, active, total, itemCount) : undefined;
        return <Link key={slide.id} href={slide.href} prefetch={false} draggable={false}
          className={styles.slide} data-position={place} inert={place === "hidden"}
          tabIndex={cascade && index !== active ? -1 : undefined}
          aria-label={`View piece: ${slide.title}, ${slide.price}${slide.available === 0 ? ", sold out" : ""}`}>
          <ArrivalImage key={slide.src} slide={slide} />
          <span className={styles.caption}>
            <span className={styles.name}>{slide.title}</span>
            <span>{slide.price}{slide.available === 0 && " · Sold out"}</span>
            <span className={styles.action}>View piece <ArrowRight size={16} aria-hidden="true" /></span>
          </span>
        </Link>;
      })}
    </div>
    {total > 1 && wide !== null && <div className={styles.controls}>
      <button type="button" aria-label="Previous arrival" onClick={() => pick(active - 1)}>
        <ArrowLeft size={20} aria-hidden="true" />
      </button>
      <div className={styles.dots} ref={dots}>
        {slides.map((slide, index) => <button key={slide.id} type="button"
          aria-label={`Show arrival ${index + 1}: ${slide.title}`}
          aria-current={index === active ? "true" : undefined} onClick={() => pick(index)} />)}
      </div>
      <button type="button" aria-label="Next arrival" onClick={() => pick(active + 1)}>
        <ArrowRight size={20} aria-hidden="true" />
      </button>
      <span className="sr-only" role="status" aria-atomic="true">
        {active + 1} of {total}: {slides[active].title}, {slides[active].price}
        {slides[active].available === 0 && ", sold out"}
      </span>
    </div>}
  </div>;
}

export default ThreeDImageCarousel;
