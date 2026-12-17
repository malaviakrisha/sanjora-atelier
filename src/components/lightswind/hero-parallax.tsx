"use client";

/** Hero Parallax · adapted from the supplied Lightswind UI source. © Lightswind Labs. */
import Image from "next/image";
import Link from "next/link";
import {ArrowUpRight, Pause, Play} from "lucide-react";
import {
  motion, useMotionValue, useScroll, useSpring, useTransform, type MotionValue,
} from "framer-motion";
import {useEffect, useRef, useState, type ReactNode, type RefObject} from "react";
import {cn} from "@/lib/utils";

export interface HeroParallaxItem {
  image: string;
  title?: string;
  alt?: string;
  href?: string;
}

export interface HeroParallaxProps {
  items: HeroParallaxItem[];
  eyebrow?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  align?: "center" | "left";
  columns?: number;
  gap?: number;
  cardAspect?: number;
  radius?: number;
  drift?: number;
  scrollRange?: number;
  tilt?: number;
  pointerTilt?: boolean;
  containerRef?: RefObject<HTMLElement | null>;
  /** One catalog photo and opt-in pointer tilt instead of the moving wall. */
  display?: "wall" | "atelier";
  atelierCredit?: ReactNode;
  height?: number | string;
  className?: string;
}

interface ColumnProps {
  items: HeroParallaxItem[];
  index: number;
  gap: number;
  cardAspect: number;
  radius: number;
  time: MotionValue<number>;
  scroll: MotionValue<number>;
  drift: number;
  scrollRange: number;
}

// The second copy wraps seamlessly. Never duplicate links or accessible names.
function Column({items, index, gap, cardAspect, radius, time, scroll, drift, scrollRange}:ColumnProps) {
  const ref = useRef<HTMLDivElement>(null);
  const length = useMotionValue(1);
  const dir = index % 2 === 0 ? -1 : 1;
  const depth = 0.45 + 0.55 * Math.abs(Math.sin(index * 1.7 + 0.6));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => length.set(Math.max((el.scrollHeight + gap) / 2, 1)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [gap, length]);

  const y = useTransform([time, scroll, length], ([seconds, progress, span]:number[]) => {
    const travel = dir * (seconds * drift * (0.7 + depth * 0.6) + progress * scrollRange * depth);
    return ((travel % span + span) % span) - span;
  });
  return <div className="min-w-0 flex-1">
    <motion.div ref={ref} style={{y, gap}} className="flex flex-col will-change-transform">
      {[...items, ...items].map((item, i) => (
        <div key={i} style={{aspectRatio:cardAspect, borderRadius:radius}}
          className="relative shrink-0 overflow-hidden border border-[#522c36]/10 bg-[#ead6c9] shadow-[0_12px_30px_-22px_#5b2b3c]">
          <Image src={item.image} alt="" fill unoptimized draggable={false}
            className="object-cover" loading="lazy"/>
        </div>
      ))}
    </motion.div>
  </div>;
}

// No wall, observers or per-frame work on phones, touch-only devices or reduced motion.
const motionScreen = "(min-width: 960px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)";

function Wall({
  items, columns=5, gap=16, cardAspect=0.75, radius=14, drift=18,
  scrollRange=320, tilt=-8, pointerTilt=true, containerRef, align,
}: HeroParallaxProps) {
  const root = useRef<HTMLDivElement>(null);
  const time = useMotionValue(0);
  const {scrollYProgress} = useScroll({target:root, container:containerRef, offset:["start start","end start"]});
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateX = useSpring(useTransform(py,v => v * -5),{stiffness:80,damping:20});
  const rotateY = useSpring(useTransform(px,v => v * 6),{stiffness:80,damping:20});
  const scale = useTransform(scrollYProgress,[0,1],[1,1.06]);

  useEffect(() => {
    const el = root.current;
    if (!el || drift <= 0) return;
    let visible = false;
    let frame = 0;
    let last = 0;
    function tick(now:number) {
      const dt = Math.min(Math.max(now-last,0)/1000,0.05);
      time.set(time.get()+dt);
      last = now;
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    const viewport = new IntersectionObserver(([entry]) => {visible=entry.isIntersecting; sync();});
    viewport.observe(el);
    document.addEventListener("visibilitychange",sync);
    return () => {
      viewport.disconnect();
      document.removeEventListener("visibilitychange",sync);
      cancelAnimationFrame(frame);
    };
  }, [drift,time]);

  // The copy already masks the left third. Skip offscreen columns and use
  // four pieces per lane on the homepage, repeated once for the loop.
  const left = align === "left";
  const count = Math.max(2, Math.min(columns, left ? 3 : 5));
  // Walk the actual list in each column; striding by the column count could
  // otherwise repeat a single piece in every row of a short collection.
  const lanes = Array.from({length:count}, (_,i) =>
    Array.from({length:Math.max(left ? 4 : 6,items.length)},(_,k) => items[(i+k)%items.length]));
  const maskImage = left ? "linear-gradient(90deg,transparent 6%,#000 35%)"
    : "radial-gradient(ellipse 55% 65% at center, transparent 30%,#000 88%)";
  return <div ref={root} aria-hidden="true" className={cn("absolute inset-0 overflow-hidden", left && "left-[34%]")}
    style={{perspective:1400, maskImage}}
    onPointerMove={event=>{
      if (!pointerTilt || event.pointerType === "touch") return;
      const bounds=event.currentTarget.getBoundingClientRect();
      px.set((event.clientX-bounds.left)/bounds.width-.5);
      py.set((event.clientY-bounds.top)/bounds.height-.5);
    }}
    onPointerLeave={()=>{px.set(0); py.set(0);}}>
    <motion.div className="absolute -inset-x-[12%] -inset-y-[35%] flex"
      style={{gap, rotate:tilt, rotateX, rotateY, scale, transformStyle:"preserve-3d"}}>
      {lanes.map((lane,index)=><Column key={index} index={index} items={lane}
        {...{time, gap, cardAspect, radius, drift, scrollRange}} scroll={scrollYProgress}/>)}
    </motion.div>
  </div>;
}

function WallHero(props:HeroParallaxProps) {
  const {items, eyebrow, title, description, actions, align="center", height, className}=props;
  const first=items[0];
  const [enableWall,setEnableWall]=useState(false);
  const [paused,setPaused]=useState(false);
  useEffect(()=>{
    const media=matchMedia(motionScreen);
    function refresh(){setEnableWall(media.matches);}
    refresh();
    media.addEventListener("change",refresh);
    return ()=>media.removeEventListener("change",refresh);
  },[]);
  const canAnimate=enableWall && items.length>=3;
  const moving=canAnimate && !paused;
  const photo=first && <Image unoptimized priority={false} fetchPriority="high" loading="eager"
    src={first.image} alt={first.alt??first.title??""} width={800} height={800}
    className="aspect-square w-full bg-[#ead6c9] object-contain"/>;
  return <section className={cn("relative isolate grid items-center overflow-hidden bg-[#f4e6db] text-[#522c36]",
    first && "md:grid-cols-2",className)} style={{minHeight:height}}>
    {moving && <Wall {...props} align={align}/>}
    <div className={cn("relative z-10 min-w-0 px-5 py-9 sm:px-10 md:py-14 lg:px-14",
      (!first || align==="center") && "text-center",
      moving && align==="center" && "absolute inset-x-0 mx-auto w-fit max-w-[65%] bg-[#fffaf3]/95")}>
      {eyebrow && <p className={cn("flex items-center gap-3 font-sans text-xs uppercase tracking-[.2em]",
        (!first || align==="center") && "justify-center")}>
        <span aria-hidden="true" className="h-px w-8 bg-current/50"/>{eyebrow}
      </p>}
      {title && <h1 className="mt-6 text-balance text-[clamp(2.55rem,6.3vw,5.4rem)] leading-[1.03] tracking-[-.045em]">{title}</h1>}
      {description && <p className="mt-4 text-pretty font-sans text-base">{description}</p>}
      {actions && <div className="mt-8">{actions}</div>}
    </div>
    {first && <div className={cn("mx-5 mb-5 overflow-hidden sm:mx-10 md:my-9 md:ml-0",
      moving && "invisible")} aria-hidden={moving || undefined}>
      {first.href?<Link prefetch={false} className="block focus-visible:outline-offset-[-5px]" href={first.href}>{photo}</Link>:photo}
    </div>}
    {canAnimate && <button type="button" aria-label={paused?"Play gallery":"Pause gallery"}
      onClick={()=>setPaused(value=>!value)}
      className="absolute right-4 bottom-4 z-20 grid size-12 place-items-center rounded-full border border-current/20 bg-[#fffaf3] p-0 text-[#522c36] shadow-sm hover:bg-[#f4e6db]">
      {paused?<Play aria-hidden size={18}/>:<Pause aria-hidden size={18}/>}
    </button>}
  </section>;
}

const editorialTilt = "(min-width: 1100px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

function AtelierHero({items, eyebrow, title, description, actions, atelierCredit, className}:HeroParallaxProps) {
  const first = items[0];
  return <section className={className} data-atelier-hero data-has-hero-photo={!!first}>
    <div data-hero-copy>
      {eyebrow && <p data-hero-eyebrow><i aria-hidden="true"/>{eyebrow}</p>}
      {title && <h1>{title}</h1>}
      {description && <p>{description}</p>}
      {actions && <div data-hero-actions>{actions}</div>}
    </div>
    {first && <figure data-hero-gallery
      onPointerMove={(event)=>{
        if (event.pointerType !== "mouse" || !window.matchMedia(editorialTilt).matches) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - .5;
        const y = (event.clientY - rect.top) / rect.height - .5;
        event.currentTarget.style.setProperty("--hero-rx", -y * 8 + "deg");
        event.currentTarget.style.setProperty("--hero-ry", x * 8 + "deg");
      }}
      onPointerLeave={(event)=>{
        event.currentTarget.style.removeProperty("--hero-rx");
        event.currentTarget.style.removeProperty("--hero-ry");
      }}>
      <div data-hero-arch>
        <Image unoptimized fetchPriority="high" loading="eager" src={first.image} width={800} height={800}
          alt={first.alt ?? first.title ?? ""} data-hero-photo/>
        <span data-hero-plinth aria-hidden="true"/>
      </div>
      {atelierCredit && <figcaption data-hero-credit>
        {first.href ? <Link prefetch={false} href={first.href}>
          <span>{atelierCredit}</span><ArrowUpRight aria-hidden="true" size={20}/>
        </Link> : atelierCredit}
      </figcaption>}
    </figure>}
  </section>;
}

export function HeroParallax(props:HeroParallaxProps) {
  return props.display === "atelier" ? <AtelierHero {...props}/> : <WallHero {...props}/>;
}

export default HeroParallax;
