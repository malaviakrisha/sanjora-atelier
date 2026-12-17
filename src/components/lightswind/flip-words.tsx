"use client";

/** Flip Words — original Lightswind UI component. (c) Lightswind Labs. */
import {motion} from "framer-motion";
import {useEffect, useRef, useState} from "react";
import {cn} from "@/lib/utils";

export type FlipWordsVariant = "cube" | "flap";
export interface FlipWordsProps {
  /** One entrance for a single word. Longer lists stop at the final word. */
  words: readonly string[];
  interval?: number;
  variant?: FlipWordsVariant;
  stagger?: number;
  tiles?: boolean;
  progressBar?: boolean;
  pauseOnHover?: boolean;
  playing?: boolean;
  color?: string;
  className?: string;
  wordClassName?: string;
  onWordChange?: (index: number, word: string) => void;
}

const ease = [0.22, 1, 0.36, 1] as const;
const desktop = "(min-width: 1100px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export function FlipWords(props: FlipWordsProps) {
  if (!props.words.length) return null;
  return <WordSequence key={props.words.join("\0")} {...props}/>;
}

function WordSequence({
  words, interval=3000, variant="cube", stagger=0.032, tiles=false,
  progressBar=false, pauseOnHover=false, playing=true, color,
  className, wordClassName, onWordChange,
}: FlipWordsProps) {
  const root = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(0);
  const [settled, setSettled] = useState(-1);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const word = words[index];
  const flap = variant === "flap";
  const flip = playing && visible && settled !== index && !!word;
  const advance = playing && visible && !(pauseOnHover && hovered) && index + 1 < words.length;
  const delay = Math.max(interval, 400);

  useEffect(() => {
    const el = root.current;
    if (!el || !window.matchMedia || !window.IntersectionObserver) return;
    const media = window.matchMedia(desktop);
    let onscreen = false;
    function sync() { setVisible(onscreen && media.matches && !document.hidden); }
    const observer = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    if (!advance) return;
    const timer = window.setTimeout(() => {
      setIndex(index+1);
      onWordChange?.(index+1, words[index+1]);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [advance, index, delay, words, onWordChange]);

  // Server text is the accessible name, not a live region. Paint the temporary
  // flap faces over it without duplicating the words in the readable heading.
  const faces = flap ? Array.from(word) : [word];
  return <span ref={root} style={{color}}
    className={cn("relative inline-grid align-baseline whitespace-nowrap", className)}
    onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
    {/* Reserve the widest word once. Only transforms and opacity animate. */}
    {words.length > 1 && words.map((item, i) => <span key={i} aria-hidden="true" data-word={item}
      className={cn("invisible col-start-1 row-start-1 before:content-[attr(data-word)]", wordClassName)}/>)}
    <span className={cn("col-start-1 row-start-1", wordClassName, flip && "opacity-0")}>{word}</span>
    {flip && <span key={index} aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 select-none [perspective:600px]", wordClassName)}>
      {faces.map((face, i) => <motion.span key={i} data-glyph={face === " " ? "\u00a0" : face}
        className={cn("relative inline-block [backface-visibility:hidden] before:content-[attr(data-glyph)]",
          flap && tiles && "rounded-xs bg-atelier-sand after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-atelier-hairline")}
        style={{transformOrigin: flap ? "50% 50%" : "50% 50% -0.5em"}}
        initial={{rotateX: flap ? -92 : -90, opacity:0}}
        animate={{rotateX:0, opacity:1}}
        transition={{duration:0.42, delay:i*stagger, ease}}
        onAnimationComplete={i === faces.length-1 ? () => setSettled(index) : undefined}/>)}
    </span>}
    {progressBar && advance && <motion.span key={index} aria-hidden="true"
      className="absolute inset-x-0 -bottom-[0.12em] h-px origin-left bg-current"
      initial={{scaleX:0}} animate={{scaleX:1}} transition={{duration:delay/1000, ease}}/>}
  </span>;
}

export default FlipWords;
