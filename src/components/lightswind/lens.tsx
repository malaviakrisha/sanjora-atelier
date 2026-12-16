"use client";

// Adapted from the supplied Lightswind Lens by Lightswind Labs.
import {useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode} from "react";
import {motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring} from "framer-motion";
import {ZoomIn} from "lucide-react";
import {cn} from "@/lib/utils";

export interface LensProps {
  children: ReactNode;
  zoom?: number;
  size?: number;
  shape?: "circle" | "rounded" | "bar";
  pinned?: {x: number; y: number};
  wheelZoom?: boolean;
  minZoom?: number;
  maxZoom?: number;
  follow?: number;
  reticle?: boolean;
  readout?: boolean;
  onZoomChange?: (zoom: number) => void;
  className?: string;
  contentClassName?: string;
  lensClassName?: string;
}

const arrowSteps: Record<string, readonly [number, number]> = {
  ArrowLeft: [-8, 0],
  ArrowRight: [8, 0],
  ArrowUp: [0, -8],
  ArrowDown: [0, 8],
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function Lens({
  children,
  zoom = 2,
  size = 160,
  shape = "circle",
  pinned,
  wheelZoom = false,
  minZoom = 1.25,
  maxZoom = 6,
  follow = 0.28,
  reticle = false,
  readout = true,
  onZoomChange,
  className,
  contentClassName,
  lensClassName,
}: LensProps) {
  const [hovering, setHovering] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [wheelLevel, setWheelLevel] = useState({base: zoom, value: zoom});
  const level = wheelLevel.base === zoom ? wheelLevel.value : zoom;
  const stage = useRef<HTMLDivElement>(null);
  const stageId = useId();
  const reducedMotion = useReducedMotion();
  const x = useMotionValue(50);
  const y = useMotionValue(50);
  const speed = clamp(follow, 0.05, 1);
  const spring = {stiffness: 90 + speed * 760, damping: 32};
  const easedX = useSpring(x, spring);
  const easedY = useSpring(y, spring);
  const percentX = useMotionTemplate`${reducedMotion || speed === 1 ? x : easedX}%`;
  const percentY = useMotionTemplate`${reducedMotion || speed === 1 ? y : easedY}%`;
  const left = pinned ? pinned.x + "px" : percentX;
  const top = pinned ? pinned.y + "px" : percentY;
  const origin = useMotionTemplate`${left} ${top}`;
  const width = shape === "bar" ? size * 2.4 : size;
  const height = shape === "bar" ? size * 0.62 : size;
  const radius = shape === "circle" ? "50%" : Math.min(width, height) * 0.22 + "px";
  const clip = useMotionTemplate`inset(calc(${top} - ${height / 2}px) calc(100% - ${left} - ${width / 2}px) calc(100% - ${top} - ${height / 2}px) calc(${left} - ${width / 2}px) round ${radius})`;
  const shown = Boolean(pinned || hovering || enabled);

  useEffect(() => {
    if (!wheelZoom || !stage.current) return;
    const element = stage.current;
    let currentLevel = level;
    function adjustZoom(event: WheelEvent) {
      if (event.ctrlKey || !event.cancelable) return;
      event.preventDefault();
      currentLevel = clamp(currentLevel * Math.exp(-event.deltaY * 0.0015), minZoom, maxZoom);
      setWheelLevel({base: zoom, value: currentLevel});
      onZoomChange?.(currentLevel);
    }
    element.addEventListener("wheel", adjustZoom, {passive: false});
    return () => element.removeEventListener("wheel", adjustZoom);
  }, [level, maxZoom, minZoom, onZoomChange, wheelZoom, zoom]);

  function position(nextX: number, nextY: number, immediate = false) {
    x.set(clamp(nextX, 0, 100));
    y.set(clamp(nextY, 0, 100));
    if (immediate) {
      easedX.jump(x.get());
      easedY.jump(y.get());
    }
  }

  function pointAt(event: PointerEvent<HTMLDivElement>, immediate = false) {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height || pinned) return;
    position(
      (event.clientX - bounds.left) / bounds.width * 100,
      (event.clientY - bounds.top) / bounds.height * 100,
      immediate,
    );
  }

  function moveWithKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (!enabled || !Object.hasOwn(arrowSteps, event.key)) return;
    event.preventDefault();
    const [dx, dy] = arrowSteps[event.key];
    position(x.get() + dx, y.get() + dy);
  }

  const magnification = wheelZoom ? level : zoom;

  return (
    <div
      className={cn("min-w-0", className)}
      onKeyDown={event => {
        if (event.key === "Escape" && !pinned && shown) {
          setEnabled(false);
          setHovering(false);
        }
      }}
    >
      <div
        ref={stage}
        id={stageId}
        className="relative overflow-hidden"
        onPointerEnter={event => {
          if (event.pointerType === "touch") return;
          pointAt(event, true);
          setHovering(true);
        }}
        onPointerMove={event => {
          if (event.pointerType !== "touch" && (hovering || enabled)) pointAt(event);
        }}
        onPointerUp={event => {
          if (event.pointerType === "touch" && enabled) pointAt(event, true);
        }}
        onPointerLeave={() => setHovering(false)}
        onPointerCancel={() => setHovering(false)}
      >
        <div className={contentClassName}>{children}</div>
        {shown && (
          <>
            <motion.div
              aria-hidden="true"
              inert
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{clipPath: clip}}
            >
              <motion.div className={contentClassName} style={{transformOrigin: origin, transform: `scale(${magnification})`}}>
                {children}
              </motion.div>
            </motion.div>
            <motion.div
              aria-hidden="true"
              className={cn("pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ring-2 ring-white/90 shadow-md", lensClassName)}
              style={{left, top, width, height, borderRadius: radius}}
            >
              {reticle && <span className="absolute inset-0 grid place-items-center text-white drop-shadow-sm">+</span>}
              {readout && (
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-white px-2 py-0.5 font-sans text-xs text-zinc-900">
                  {magnification.toFixed(1)}×
                </span>
              )}
            </motion.div>
          </>
        )}
      </div>
      {!pinned && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 font-sans text-sm">
          <button
            type="button"
            onKeyDown={moveWithKeyboard}
            aria-pressed={enabled}
            aria-controls={stageId}
            aria-describedby={enabled ? stageId + "-instructions" : undefined}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-current/25 bg-transparent px-3 py-2 text-inherit hover:bg-black/5 aria-pressed:bg-black/5"
            onClick={() => {
              setHovering(false);
              if (!enabled) position(50, 50, true);
              setEnabled(!enabled);
            }}
          >
            <ZoomIn aria-hidden="true" size={16}/>
            Zoom
          </button>
          {enabled && <span id={stageId + "-instructions"}>Tap the image or use the arrow keys to move the lens.</span>}
        </div>
      )}
    </div>
  );
}

export default Lens;
