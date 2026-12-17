"use client";

// Adapted from the supplied Lightswind Drawer. A native modal supplies background
// inertness and Escape semantics. The panel stays modal through its exit animation.
import * as React from "react";
import {createPortal} from "react-dom";
import {AnimatePresence, motion, useReducedMotion} from "framer-motion";
import {X} from "lucide-react";
import {cn} from "@/lib/utils";

type Side = "top" | "bottom" | "left" | "right";
type State = {
  open: boolean;
  setOpen: (value: boolean) => void;
  side: Side;
  id: string;
  opener: React.RefObject<HTMLElement | null>;
};
const DrawerContext = React.createContext<State | null>(null);
function useDrawer() {
  const context = React.useContext(DrawerContext);
  if (!context) throw new Error("Use drawer controls inside a Drawer.");
  return context;
}

type DrawerProps = {
  children: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: Side;
};
export function Drawer({children, defaultOpen = false, open: controlled, onOpenChange, side = "bottom"}: DrawerProps) {
  const [localOpen, setLocalOpen] = React.useState(defaultOpen);
  const id = React.useId();
  const opener = React.useRef<HTMLElement>(null);
  const setOpen = (value: boolean) => {
    if (controlled === undefined) setLocalOpen(value);
    onOpenChange?.(value);
  };
  return <DrawerContext.Provider value={{open: controlled ?? localOpen, setOpen, side, id, opener}}>
    {children}
  </DrawerContext.Provider>;
}

type ControlProps = React.ComponentPropsWithRef<"button"> & {asChild?: boolean};
function Control({opening, asChild, children, onClick, ...props}: ControlProps & {opening: boolean}) {
  const {open, id, setOpen, opener} = useDrawer();
  const attributes = opening ? {
    "aria-haspopup": "dialog" as const, "aria-expanded": open, "aria-controls": open ? id : undefined,
  } : {};
  const child = asChild && React.isValidElement<React.ComponentPropsWithRef<"button">>(children) ? children : null;
  const activate = (event: React.MouseEvent<HTMLButtonElement>) => {
    child?.props.onClick?.(event);
    if (event.defaultPrevented) return;
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (opening) {
      // Progressive enhancement: preserve normal navigation for modified anchor clicks.
      if (event.currentTarget.tagName === "A") {
        if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || event.button !== 0) return;
        event.preventDefault();
      }
      opener.current = event.currentTarget;
    }
    setOpen(opening);
  };
  const control = {...attributes, ...props, onClick: activate};
  if (child) return React.cloneElement(child, control);
  return <button type="button" {...control}>{children}</button>;
}

export function DrawerTrigger(props: ControlProps) {
  return <Control {...props} opening/>;
}
export function DrawerClose(props: ControlProps) {
  return <Control {...props} opening={false}/>;
}

const edges = {
  top:    {position: "items-start justify-center", shape: "w-full rounded-b-3xl border-b max-h-[90dvh]", offset: {y:"-100%"}},
  bottom: {position: "items-end justify-center", shape: "w-full rounded-t-3xl border-t max-h-[90dvh]", offset: {y:"100%"}},
  left:   {position: "items-stretch justify-start", shape: "w-full max-w-md border-r rounded-r-3xl", offset: {x:"-100%"}},
  right:  {position: "items-stretch justify-end", shape: "w-full max-w-md border-l rounded-l-3xl", offset: {x:"100%"}},
};

type PanelProps = Omit<React.ComponentPropsWithRef<typeof motion.div>, "children"> & {children?: React.ReactNode};
function Panel({children, className, "aria-label": label, "aria-labelledby": labelledBy,
    "aria-describedby": describedBy, ...props}: PanelProps) {
  const {id, side, setOpen, opener} = useDrawer();
  const modal = React.useRef<HTMLDialogElement>(null);
  const reduced = useReducedMotion();
  const edge = edges[side];
  React.useLayoutEffect(() => {
    const node = modal.current!;
    const previous = opener.current ?? document.activeElement;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    node.showModal();
    root.style.overflow = "hidden";
    return () => {
      node.close();
      root.style.overflow = overflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true});
    };
  }, [opener]);

  return <dialog ref={modal} id={id} aria-modal="true" aria-label={label}
    aria-labelledby={labelledBy ?? (label ? undefined : id + "-title")}
    aria-describedby={describedBy ?? id + "-description"}
    className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 text-inherit backdrop:bg-transparent"
    onCancel={e => {e.preventDefault(); setOpen(false);}}
    onKeyDown={e => {
      // Keep page shortcuts out of the modal and wrap Tab inside the panel.
      e.stopPropagation();
      if (e.key !== "Tab") return;
      const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(
        "a[href],button,input,select,textarea,[tabindex]"
      )).filter(el => el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest("[inert]") && el.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (first && last && (e.shiftKey ? e.target === first : e.target === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }}>
    <div className={cn("relative flex h-full w-full", edge.position)}>
      <motion.div aria-hidden="true" className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
        transition={{duration:reduced ? 0 : 0.18}} onClick={() => setOpen(false)}/>
      <motion.div initial={reduced ? false : edge.offset} animate={{x:0,y:0}} exit={reduced ? {opacity:0} : edge.offset}
        transition={reduced ? {duration:0} : {type:"spring", damping:34, stiffness:380}}
        className={cn("relative overflow-y-auto overscroll-contain border-black/10 bg-white shadow-2xl", edge.shape, className)}
        {...props}>
        <DrawerClose aria-label="Close drawer"
          className="absolute top-[max(.75rem,env(safe-area-inset-top))] right-[max(.75rem,env(safe-area-inset-right))] grid size-11 place-items-center rounded-full bg-transparent p-0 text-inherit hover:bg-black/5">
          <X aria-hidden="true" size={21}/>
        </DrawerClose>
        {children}
      </motion.div>
    </div>
  </dialog>;
}

export function DrawerContent(props: PanelProps) {
  const {open} = useDrawer();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(<AnimatePresence>{open && <Panel key="panel" {...props}/>}</AnimatePresence>, document.body);
}

export function DrawerHeader({className, ...props}: React.ComponentPropsWithRef<"div">) {
  return <div {...props} className={cn("flex flex-col gap-1 p-5 pr-16", className)}/>;
}
export function DrawerFooter({className, ...props}: React.ComponentPropsWithRef<"div">) {
  return <div {...props} className={cn("flex flex-col gap-2 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]", className)}/>;
}
export function DrawerTitle({className, ...props}: React.ComponentPropsWithRef<"h2">) {
  const {id} = useDrawer();
  return <h2 id={id+"-title"} {...props} className={cn("text-2xl", className)}/>;
}
export function DrawerDescription({className, ...props}: React.ComponentPropsWithRef<"p">) {
  const {id} = useDrawer();
  return <p id={id+"-description"} {...props} className={cn("font-sans text-sm", className)}/>;
}
