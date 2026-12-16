"use client";

// Adapted from the supplied Lightswind Range Slider.
import {useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode} from "react";
import {motion, useReducedMotion} from "framer-motion";
import {cn} from "@/lib/utils";

type RangeValue = number | [number, number];
type Variant = "default" | "primary" | "cyan" | "emerald" | "purple" | "amber" | "rose" | "glass";

interface RangeSliderProps {
  value?: RangeValue;
  defaultValue?: RangeValue;
  min?: number;
  max?: number;
  step?: number;
  onValueChange?: (value: RangeValue) => void;
  onValueCommit?: (value: RangeValue) => void;
  onChange?: (value: number) => void;
  disabled?: boolean;
  showTicks?: boolean;
  tickType?: "line" | "dot";
  tickCount?: number;
  showTooltip?: "always" | "hover" | "drag" | "never";
  formatTooltip?: (value: number) => string;
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  label?: string;
  thumbLabels?: [string, string];
  showLabels?: boolean;
  showValue?: boolean;
  leftLabel?: ReactNode;
  rightValue?: ReactNode;
  className?: string;
  trackClassName?: string;
  rangeClassName?: string;
  thumbClassName?: string;
}

const colors: Record<Variant, string> = {
  default: "bg-zinc-800",
  primary: "bg-blue-700",
  cyan: "bg-cyan-700",
  emerald: "bg-emerald-700",
  purple: "bg-purple-700",
  amber: "bg-amber-700",
  rose: "bg-[#522c36]",
  glass: "bg-gradient-to-r from-blue-700 to-cyan-700",
};

const glide = {type: "spring", stiffness: 380, damping: 28, mass: 0.3} as const;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function RangeSlider({
  value, defaultValue = 50, min = 0, max = 100, step = 1, onValueChange, onValueCommit, onChange,
  disabled = false, showTicks = false, tickType = "line", tickCount = 7, showTooltip = "hover",
  formatTooltip = String, variant = "default", size = "md", label, thumbLabels,
  showLabels = false, showValue = false, leftLabel, rightValue, className, trackClassName,
  rangeClassName, thumbClassName,
}: RangeSliderProps) {
  const [local, setLocal] = useState(defaultValue);
  const [active, setActive] = useState<number | null>(null);
  const handles = useRef<(HTMLSpanElement | null)[]>([]);
  const drag = useRef<{id: number; thumb: number; latest: RangeValue; startX: number; moved: boolean} | null>(null);
  const reduced = useReducedMotion();
  const current = value ?? local;
  const values = Array.isArray(current) ? current : [current];
  const unavailable = disabled || max <= min;
  const percentage = (amount: number) => max > min ? clamp((amount - min) / (max - min) * 100, 0, 100) : 0;
  const position = (amount: number) => percentage(amount) + "%";
  const increment = step > 0 ? step : 1;

  function setThumb(index: number, amount: number) {
    const low = index === 1 ? values[0] : min;
    const high = index === 0 && values.length === 2 ? values[1] : max;
    const next = [...values];
    const nextValue = clamp(amount, low, high);
    if (values[index] === nextValue) return current;

    next[index] = nextValue;
    const result: RangeValue = next.length === 2 ? [next[0], next[1]] : next[0];
    if (value === undefined) setLocal(result);
    onValueChange?.(result);
    onChange?.(next[0]);
    return result;
  }

  function valueAt(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = clamp((event.clientX - bounds.left) / (bounds.width || 1), 0, 1);
    if (ratio === 1) return max;
    const amount = ratio * (max - min);
    return clamp(Number((min + Math.round(amount / increment) * increment).toPrecision(16)), min, max);
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (unavailable || drag.current || event.button !== 0) return;
    const amount = valueAt(event);
    const thumb = event.target instanceof Element ? event.target.closest("[data-thumb]") : null;
    const nearest = values.length === 2 && Math.abs(values[1] - amount) < Math.abs(values[0] - amount) ? 1 : 0;
    const index = thumb ? Number(thumb.getAttribute("data-thumb")) : nearest;
    const moved = event.pointerType !== "touch" && !thumb;
    drag.current = {
      id: event.pointerId, thumb: index, latest: moved ? setThumb(index, amount) : current,
      startX: event.clientX, moved,
    };
    setActive(index);
    event.currentTarget.setPointerCapture(event.pointerId);
    handles.current[index]?.focus({preventScroll: true});
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const pointer = drag.current;
    if (!pointer || pointer.id !== event.pointerId || unavailable) return;
    if (!pointer.moved && Math.abs(event.clientX - pointer.startX) < 3) return;
    pointer.moved = true;
    pointer.latest = setThumb(pointer.thumb, valueAt(event));
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    const pointer = drag.current;
    if (!pointer || pointer.id !== event.pointerId) return;
    const result = !unavailable && !pointer.moved && event.type === "pointerup" && event.pointerType === "touch"
      ? setThumb(pointer.thumb, valueAt(event))
      : pointer.latest;
    drag.current = null;
    setActive(null);
    if (!unavailable) onValueCommit?.(result);
  }

  function keyDown(event: KeyboardEvent<HTMLSpanElement>, index: number) {
    if (unavailable) return;
    const large = Math.max(increment, Math.round((max - min) / (10 * increment)) * increment);
    const keyValues: Record<string, number> = {
      ArrowRight: values[index] + increment, ArrowUp: values[index] + increment,
      ArrowLeft: values[index] - increment, ArrowDown: values[index] - increment,
      PageUp: values[index] + large, PageDown: values[index] - large,
      Home: min, End: max,
    };
    if (!Object.hasOwn(keyValues, event.key)) return;
    event.preventDefault();
    const result = setThumb(index, Number(keyValues[event.key].toPrecision(16)));
    onValueCommit?.(result);
  }

  const transition = reduced ? {duration: 0} : glide;
  const displayed = values.map(formatTooltip).join(" – ");
  const ticks = clamp(Math.floor(tickCount) || 7, 2, 25);

  return (
    <div role="group" aria-label={label ?? "Range"} className={cn("min-w-0 select-none", className)}>
      {(label || showValue || leftLabel || rightValue) && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
          <span>{leftLabel ?? label}</span>
          <span className="tabular-nums">{rightValue ?? (showValue ? displayed : null)}</span>
        </div>
      )}
      <div className={cn("px-[22px]", size === "lg" && "py-1", size === "sm" && "-my-0.5")}>
        <div
          className={cn("relative h-11 touch-pan-y", unavailable ? "opacity-50" : "cursor-pointer", trackClassName)}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-current/15" />
          {showTicks && Array.from({length: ticks}, (_, index) => (
            <span key={index} aria-hidden="true"
              className={cn("pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current/45",
                tickType === "line" ? "h-2.5 w-px" : "size-1.5")}
              style={{left: index / (ticks - 1) * 100 + "%"}}
            />
          ))}
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{left: values.length === 2 ? position(values[0]) : "0%", right: (100 - percentage(values.at(-1) ?? min)) + "%"}}
            transition={transition}
            className={cn("pointer-events-none absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full", colors[variant], rangeClassName)}
          />
          {values.map((amount, index) => (
            <motion.span
              key={index}
              ref={element => {handles.current[index] = element;}}
              data-thumb={index}
              role="slider"
              tabIndex={unavailable ? -1 : 0}
              aria-label={thumbLabels?.[index] ?? (values.length === 2 ? (index === 0 ? "Minimum" : "Maximum") : label ?? "Value")}
              aria-disabled={unavailable}
              aria-valuemin={index === 1 ? values[0] : min}
              aria-valuemax={index === 0 && values.length === 2 ? values[1] : max}
              aria-valuenow={clamp(amount, min, max)}
              aria-valuetext={formatTooltip(amount)}
              initial={false}
              animate={{left: position(amount)}}
              transition={transition}
              onKeyDown={event => keyDown(event, index)}
              className={cn("group absolute top-0 grid size-11 -translate-x-1/2 cursor-grab place-items-center rounded-md focus:z-10 active:cursor-grabbing",
                active === index && "z-20")}
            >
              <span aria-hidden="true" className={cn("h-5 w-3 rounded-full border border-white/80 shadow-sm", colors[variant], thumbClassName)} />
              {showTooltip !== "never" && (
                <span aria-hidden="true" className={cn("pointer-events-none absolute bottom-full mb-1 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-xs text-white",
                  showTooltip === "drag" && active !== index && "hidden",
                  showTooltip === "hover" && active !== index && "invisible group-hover:visible group-focus-visible:visible")}>
                  {formatTooltip(amount)}
                </span>
              )}
            </motion.span>
          ))}
        </div>
      </div>
      {showLabels && <div aria-hidden="true" className="flex justify-between gap-2 text-xs tabular-nums"><span>{formatTooltip(min)}</span><span>{formatTooltip(max)}</span></div>}
    </div>
  );
}

export default RangeSlider;
