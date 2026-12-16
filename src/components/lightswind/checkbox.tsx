"use client";

// Adapted from the supplied Lightswind Checkbox.
import type {ComponentPropsWithRef} from "react";
import {Check} from "lucide-react";
import {cn} from "@/lib/utils";

export interface CheckboxProps extends Omit<ComponentPropsWithRef<"input">, "type"> {
  onCheckedChange?: (checked: boolean) => void;
}

export function Checkbox({className, onChange, onCheckedChange, ...props}: CheckboxProps) {
  return (
    <span className="relative inline-flex size-5 shrink-0">
      <input
        {...props}
        type="checkbox"
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer p-0 opacity-0 disabled:cursor-not-allowed forced-colors:appearance-auto forced-colors:opacity-100"
        onChange={event => {
          onChange?.(event);
          onCheckedChange?.(event.currentTarget.checked);
        }}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none grid size-full place-items-center rounded-sm border border-[#967b72] bg-white text-transparent",
          "peer-checked:border-[#522c36] peer-checked:bg-[#522c36] peer-checked:text-white",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-[#965820]",
          "peer-disabled:opacity-50 motion-safe:transition-colors forced-colors:hidden",
          className,
        )}
      >
        <Check size={14} strokeWidth={2.5} />
      </span>
    </span>
  );
}
