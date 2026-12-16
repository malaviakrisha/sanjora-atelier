// Adapted from the supplied Lightswind Skeleton.
import type {ComponentProps} from "react";
import {cn} from "@/lib/utils";

type SkeletonProps = ComponentProps<"div"> & {
  variant?: "default" | "circle" | "rounded" | "square";
  width?: string | number;
  height?: string | number;
  animation?: "pulse" | "wave" | "none";
  shimmer?: boolean;
  count?: number;
};

const shape = {
  default: "rounded-md",
  circle: "rounded-full",
  rounded: "rounded-xl",
  square: "rounded-none",
};

export function Skeleton({
  variant = "default",
  width,
  height,
  animation = "wave",
  shimmer = false,
  count = 1,
  className,
  style,
  ...props
}: SkeletonProps) {
  const blockClass = cn(
    "relative overflow-hidden bg-current/10",
    shape[variant],
    animation === "pulse" && "motion-safe:animate-pulse",
    animation !== "none" && (shimmer || animation === "wave") &&
      "motion-safe:before:absolute motion-safe:before:inset-0 motion-safe:before:-translate-x-full motion-safe:before:animate-[lightswind-skeleton-wave_1.8s_ease-in-out_infinite] motion-safe:before:bg-linear-to-r motion-safe:before:from-transparent motion-safe:before:via-white/40 motion-safe:before:to-transparent",
    className,
  );
  const blockStyle = {width, height, ...style};

  if (count > 1) {
    return (
      <div {...props} aria-hidden="true" className="flex flex-col gap-2">
        {Array.from({length: count}, (_, index) => (
          <div key={index} className={blockClass} style={blockStyle} />
        ))}
      </div>
    );
  }

  return <div {...props} aria-hidden="true" className={blockClass} style={blockStyle} />;
}

export function TemplateCardSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-2">
      <Skeleton variant="square" className="aspect-square w-full" />
      <Skeleton className="h-6 w-3/4" />
      <Skeleton className="h-5 w-1/2" />
      <div className="flex justify-between gap-2">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-5 w-20" />
      </div>
    </div>
  );
}
