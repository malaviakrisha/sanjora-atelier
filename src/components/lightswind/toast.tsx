"use client";

// Adapted from the supplied Lightswind Toast. Typed maps avoid another dependency.
import { createContext, useCallback, useEffect, useEffectEvent, useRef, useState,
  type ComponentPropsWithRef, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

const positions = {
  "top-right": "top-0 right-0 flex-col-reverse items-end",
  "top-left": "top-0 left-0 flex-col-reverse items-start",
  "bottom-right": "bottom-0 right-0 flex-col items-end",
  "bottom-left": "bottom-0 left-0 flex-col items-start",
  "top-center": "top-0 left-1/2 -translate-x-1/2 flex-col-reverse items-center",
  "bottom-center": "bottom-0 left-1/2 -translate-x-1/2 flex-col items-center",
};

const themes = {
  default: { style: "border-[#e3ceca] text-[#522c36]", icon: null },
  destructive: { style: "border-rose-300 text-rose-900", icon: AlertCircle },
  success: { style: "border-emerald-300 text-emerald-900", icon: CheckCircle2 },
  warning: { style: "border-amber-300 text-amber-950", icon: AlertTriangle },
  info: { style: "border-sky-300 text-sky-900", icon: Info },
  loading: { style: "border-indigo-300 text-indigo-900", icon: Loader2 },
};

export type ToastPosition = keyof typeof positions;
export type ToastViewportProps = ComponentPropsWithRef<"div"> & { position?: ToastPosition };
export function ToastViewport({ position = "top-right", className, ...props }: ToastViewportProps) {
  return <div className={cn("pointer-events-none fixed z-[100] flex w-full max-w-[420px] gap-2 p-3 font-sans",
    position.startsWith("top") ? "pt-[max(0.75rem,env(safe-area-inset-top))]" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
    positions[position], className)} {...props} />;
}

export type ToastProps = Omit<ComponentPropsWithRef<typeof motion.div>, "children" | "onClose" | "title"> & {
  children?: ReactNode;
  variant?: keyof typeof themes;
  duration?: number;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onClose?: () => void;
  icon?: ReactNode;
  avatar?: string;
  showProgress?: boolean;
};

export function Toast({ className, variant = "default", duration = 5000, open = true, onOpenChange, onClose,
  children, icon, avatar, showProgress = true, ...props }: ToastProps) {
  const reduced = useReducedMotion();
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hover || focused;
  const progress = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const timed = variant !== "loading" && Number.isFinite(duration);
  const { style, icon: Icon } = themes[variant];
  const close = () => { onOpenChange?.(false); onClose?.(); };
  const expire = useEffectEvent(close);

  useEffect(() => { elapsed.current = 0; }, [duration, open, variant]);
  // Progress and dismissal share a clock. Hovering or focusing inside preserves the remaining time.
  useEffect(() => {
    if (!open || !timed || paused) return;
    const started = performance.now();
    const remaining = Math.max(0, duration - elapsed.current);
    const bar = progress.current;
    const animation = bar?.animate(
      [{ transform: "scaleX(" + Math.min(1, elapsed.current / Math.max(1, duration)) + ")" }, { transform: "scaleX(1)" }],
      { duration: remaining, fill: "forwards" },
    );
    const timer = window.setTimeout(() => expire(), remaining);
    return () => {
      clearTimeout(timer);
      elapsed.current += performance.now() - started;
      if (bar) bar.style.transform = "scaleX(" + Math.min(1, elapsed.current / Math.max(1, duration)) + ")";
      animation?.cancel();
    };
  }, [duration, open, timed, paused, reduced, showProgress, variant]);

  if (!open) return null;
  return <motion.div role={variant === "destructive" ? "alert" : "status"}
    initial={reduced ? false : { opacity: 0, scale: 0.97, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }}
    transition={reduced ? { duration: 0 } : { type: "spring", damping: 24, stiffness: 350 }}
    className={cn("pointer-events-auto relative flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-2xl border bg-[#fffaf3] py-3 pr-14 pl-4 shadow-lg shadow-[#522c36]/10", style, className)}
    onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
    onFocusCapture={() => setFocused(true)} onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
    {...props}>
    {avatar ? <Image src={avatar} alt="" width={32} height={32} className="shrink-0 rounded-full object-cover" />
      : icon !== undefined ? icon : Icon && <Icon aria-hidden className={cn("size-5 shrink-0", variant === "loading" && "motion-safe:animate-spin")} />}
    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</div>
    {showProgress && timed && !reduced && <div aria-hidden ref={progress} className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-current opacity-60" />}
    <ToastClose onClick={close} />
  </motion.div>;
}

export function ToastClose({ className, ...props }: ComponentPropsWithRef<"button">) {
  return <button type="button" aria-label="Close toast"
    className={cn("absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-transparent p-0 text-inherit outline-offset-[-4px] hover:bg-black/5", className)}
    {...props}><X aria-hidden className="size-4" /></button>;
}
export function ToastTitle({ className, ...props }: ComponentPropsWithRef<"h2">) {
  return <h2 className={cn("text-sm font-semibold", className)} {...props} />;
}
export function ToastDescription({ className, ...props }: ComponentPropsWithRef<"p">) {
  return <p className={cn("text-sm", className)} {...props} />;
}
export function ToastAction({ className, altText, ...props }: ComponentPropsWithRef<"button"> & { altText?: string }) {
  return <button type="button" aria-label={altText} className={cn("min-h-11 bg-transparent p-2 text-sm text-inherit underline hover:bg-black/5", className)} {...props} />;
}

type Notice = Pick<ToastProps, "variant" | "duration" | "icon" | "avatar" | "showProgress"> & {
  title: ReactNode; description?: ReactNode; action?: ReactNode;
};
type ToastState = {
  notices: (Notice & { id: number })[];
  toast: (notice: Notice) => number;
  dismiss: (id?: number) => void;
};
export const ToastContext = createContext<ToastState | null>(null);

export function ToastProvider({ children, limit = 3 }: { children: ReactNode; limit?: number }) {
  const [notices, setNotices] = useState<ToastState["notices"]>([]);
  const nextId = useRef(0);
  const toast = useCallback((notice: Notice) => {
    const id = ++nextId.current;
    setNotices(current => [...current, { ...notice, id }].slice(-Math.max(1, limit)));
    return id;
  }, [limit]);
  const dismiss = useCallback((id?: number) => {
    setNotices(current => id === undefined ? [] : current.filter(item => item.id !== id));
  }, []);
  return <ToastContext.Provider value={{ notices, toast, dismiss }}>{children}</ToastContext.Provider>;
}
