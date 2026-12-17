"use client";

// Adapted from the supplied Lightswind Stepper. In controlled mode the display
// follows the caller, including when a saved quantity exceeds current stock.
import {useState} from "react";
import {AnimatePresence, motion, useReducedMotion} from "framer-motion";
import {Minus, Plus} from "lucide-react";
import {cn} from "@/lib/utils";

export interface StepperProps {
  defaultValue?: number;
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (value: number) => void;
  size?: "sm" | "md" | "lg";
  label?: string;
  decrementLabel?: string;
  incrementLabel?: string;
  className?: string;
  disabled?: boolean;
}

const sizes = {
  sm: {group: "gap-1", button: "size-11", display: "h-10 min-w-12 text-sm", icon: 14},
  md: {group: "gap-1.5", button: "size-11", display: "h-11 min-w-16", icon: 16},
  lg: {group: "gap-2", button: "size-14", display: "h-14 min-w-20 text-lg", icon: 20},
};

const variants = {
  enter: (direction: number) => ({y: 16 * direction, opacity: 0}),
  center: {y: 0, opacity: 1},
  exit: (direction: number) => ({y: -16 * direction, opacity: 0}),
};

export function Stepper({
  defaultValue = 1, value, min = 0, max = 99, step = 1, onChange,
  size = "md", label = "Quantity", decrementLabel, incrementLabel, className, disabled = false,
}: StepperProps) {
  const [local, setLocal] = useState(() => Math.max(min, Math.min(max, defaultValue)));
  const [direction, setDirection] = useState(1);
  const current = value ?? local;
  const reduce = useReducedMotion();
  const sizesForControl = sizes[size];
  const validStep = Number.isFinite(step) && step > 0;
  const atMin = !validStep || current - step < min;
  const atMax = !validStep || current + step > max;

  function change(sign: -1 | 1) {
    if (disabled || (sign === -1 ? atMin : atMax)) return;
    const next = current + sign * step;
    setDirection(sign);
    if (value === undefined) setLocal(next);
    onChange?.(next);
  }

  function button(sign: -1 | 1) {
    const Icon = sign === -1 ? Minus : Plus;
    const boundary = sign === -1 ? atMin : atMax;
    const animate = !reduce && !boundary && !disabled;
    return (
      <motion.button
        type="button"
        disabled={boundary}
        aria-disabled={disabled || boundary}
        aria-label={sign === -1 ? decrementLabel ?? "Decrease " + label : incrementLabel ?? "Increase " + label}
        onClick={() => change(sign)}
        className={cn(
          "grid shrink-0 place-items-center rounded-xl border border-current/35 bg-transparent p-0 text-inherit",
          "motion-safe:transition-colors hover:bg-[#522c36]/5 aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
          sizesForControl.button
        )}
        whileTap={animate ? {scale: 0.92} : undefined}
        whileHover={animate ? {scale: 1.04} : undefined}
        transition={{type: "spring", stiffness: 400, damping: 20}}
      >
        <Icon size={sizesForControl.icon} aria-hidden="true" />
      </motion.button>
    );
  }

  return (
    <div role="group" aria-label={label} className={cn("inline-flex items-center", sizesForControl.group, className)}>
      {button(-1)}
      {/* Announce exactly one value, even while the previous numeral exits. */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">{label}: {current}</span>
      <span aria-hidden="true" className={cn(
        "relative grid place-items-center overflow-hidden rounded-xl bg-[#522c36]/5 px-1 font-semibold tabular-nums",
        sizesForControl.display
      )}>
        {reduce ? current : (
          <AnimatePresence mode="popLayout" custom={direction} initial={false}>
            <motion.span key={current} custom={direction} variants={variants}
              initial="enter" animate="center" exit="exit"
              transition={{y: {type: "spring", stiffness: 500, damping: 35}, opacity: {duration: 0.12}}}>
              {current}
            </motion.span>
          </AnimatePresence>
        )}
      </span>
      {button(1)}
    </div>
  );
}
