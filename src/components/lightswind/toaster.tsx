"use client";

import { Toast, ToastDescription, ToastTitle, ToastViewport, type ToastViewportProps } from "./toast";
import { useToast } from "./use-toast";

export function Toaster({ announce = true, ...props }: ToastViewportProps & { announce?: boolean }) {
  const { notices, dismiss } = useToast();
  if (!notices.length) return null;
  return <ToastViewport {...props}>
    {notices.map(({ id, title, description, action, ...toast }) =>
      <Toast key={id} {...toast} onClose={() => dismiss(id)} {...(!announce && { role: "group", "aria-live": "off" })}>
        <ToastTitle>{title}</ToastTitle>
        {description && <ToastDescription>{description}</ToastDescription>}
        {action}
      </Toast>)}
  </ToastViewport>;
}
