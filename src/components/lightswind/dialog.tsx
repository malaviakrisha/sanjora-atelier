"use client";

// Adapted from the supplied Lightswind Dialog. A native modal handles top-layer
// placement and background inertness, including when a parent has a transform.
import {
  cloneElement, createContext, isValidElement, useContext, useId, useLayoutEffect,
  useRef, useState, type ComponentPropsWithRef, type ReactNode,
} from "react";
import {motion, useReducedMotion} from "framer-motion";
import {X} from "lucide-react";
import {cn} from "@/lib/utils";

type State = {open: boolean; setOpen: (open: boolean) => void; id: string};
const Context = createContext<State | null>(null);

function useDialog() {
  const state = useContext(Context);
  if (!state) throw new Error("Dialog parts require a Dialog parent.");
  return state;
}

export interface DialogProps {
  children: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function Dialog({children, defaultOpen = false, open, onOpenChange}: DialogProps) {
  const [local, setLocal] = useState(defaultOpen);
  const id = useId();
  function setOpen(next: boolean) {
    if (open === undefined) setLocal(next);
    onOpenChange?.(next);
  }
  return <Context.Provider value={{open: open ?? local, setOpen, id}}>{children}</Context.Provider>;
}

type ButtonProps = ComponentPropsWithRef<"button">;
export function DialogTrigger({asChild, children, onClick, ...props}: ButtonProps & {asChild?: boolean}) {
  const {id, open, setOpen} = useDialog();
  const child = asChild && isValidElement<ButtonProps>(children) ? children : null;
  const trigger: ButtonProps = {
    type: "button", ...props, "aria-haspopup": "dialog", "aria-expanded": open,
    "aria-controls": open ? id : undefined,
    onClick(event) {
      child?.props.onClick?.(event);
      if (!event.defaultPrevented) onClick?.(event);
      if (!event.defaultPrevented) setOpen(true);
    },
  };
  if (child) return cloneElement(child, trigger);
  return <button {...trigger}>{children}</button>;
}

export function DialogClose({onClick, ...props}: ButtonProps) {
  const {setOpen} = useDialog();
  return <button {...props} type="button" onClick={event => {
    onClick?.(event);
    if (!event.defaultPrevented) setOpen(false);
  }} />;
}

type ContentProps = ComponentPropsWithRef<"div"> & {hideCloseButton?: boolean};

export function DialogContent(props: ContentProps) {
  return useDialog().open ? <Panel {...props} /> : null;
}

function Panel({hideCloseButton, className, children, ...props}: ContentProps) {
  const {id, setOpen} = useDialog();
  const modal = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion();

  useLayoutEffect(() => {
    const node = modal.current;
    if (!node) return;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    node.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      node.close();
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll: true});
    };
  }, []);

  return (
    <dialog ref={modal} id={id} aria-modal="true" aria-labelledby={id + "-title"}
      aria-describedby={id + "-description"}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-center justify-center bg-transparent p-3 font-sans text-[#522c36] open:flex backdrop:bg-[#29141e]/45 backdrop:backdrop-blur-sm sm:p-5"
      onCancel={event => {event.preventDefault(); setOpen(false);}}
      onClick={event => {if (event.target === event.currentTarget) setOpen(false);}}
      onKeyDown={event => {
        if (event.key !== "Tab") return;
        // Keep Tab inside even when the browser would move to its address bar.
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
          'a[href], button, input, select, textarea, [tabindex]'
        )).filter(el => el.tabIndex >= 0 && !el.matches(":disabled") && el.getClientRects().length > 0);
        const first = controls[0], last = controls.at(-1);
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}>
      <motion.div initial={reduce ? false : {opacity: 0, scale: 0.96, y: 8}}
        animate={{opacity: 1, scale: 1, y: 0}}
        transition={{type: "spring", damping: 29, stiffness: 400, opacity: {duration: 0.15}}}
        className="max-h-full w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl bg-[#fffdf8] shadow-2xl">
        <div {...props} className={cn("relative p-5 [overflow-wrap:anywhere] sm:p-7", className)}>
          {children}
          {!hideCloseButton && (
            <DialogClose aria-label="Close dialog"
              className="absolute right-2 top-2 grid size-12 place-items-center rounded-full bg-transparent p-0 text-inherit hover:bg-[#522c36]/10">
              <X size={18} aria-hidden="true" />
            </DialogClose>
          )}
        </div>
      </motion.div>
    </dialog>
  );
}

export function DialogHeader({className, ...props}: ComponentPropsWithRef<"div">) {
  return <div {...props} className={cn("space-y-3 pr-9", className)} />;
}
export function DialogTitle({className, ...props}: ComponentPropsWithRef<"h2">) {
  return <h2 {...props} id={useDialog().id + "-title"} className={cn("font-serif text-2xl leading-tight", className)} />;
}
export function DialogDescription({className, ...props}: ComponentPropsWithRef<"p">) {
  return <p {...props} id={useDialog().id + "-description"} className={cn("text-sm leading-relaxed", className)} />;
}
export function DialogFooter({className, ...props}: ComponentPropsWithRef<"div">) {
  return <div {...props} className={cn("mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end", className)} />;
}
