"use client";

// Adapted from the supplied Lightswind Navigation Menu for Next.js and React 19.
import * as React from "react";
import Link from "next/link";
import {ChevronDown} from "lucide-react";
import {motion,useReducedMotion} from "framer-motion";
import {cn} from "@/lib/utils";

type MenuState={
  active:string|null;
  select:(id:string|null)=>void;
};
const Menu=React.createContext<MenuState|null>(null);
const Item=React.createContext<string|null>(null);

function useMenu(){
  const menu=React.useContext(Menu);
  if(!menu) throw Error("Missing NavigationMenu");
  return menu;
}

function usePanel(id?:string){
  const menu=useMenu();
  // Trigger and content share the item ID even without explicit props.
  const value=React.useContext(Item);
  const key=id??value;
  if(!key) throw Error("Missing NavigationMenuItem");
  return {...menu,key,open:menu.active===key,controls:"nav-menu-"+key};
}

export function NavigationMenu({className,children,...props}:React.ComponentPropsWithoutRef<"nav">){
  const [active,select]=React.useState<string|null>(null);
  const root=React.useRef<HTMLElement>(null);
  React.useEffect(()=>{
    if(!active) return;
    const dismiss=(event:PointerEvent)=>{
      if(event.target instanceof Node&&!root.current?.contains(event.target)) select(null);
    };
    document.addEventListener("pointerdown",dismiss);
    return ()=>document.removeEventListener("pointerdown",dismiss);
  },[active]);
  return <Menu.Provider value={{active,select}}>
    <nav {...props} ref={root} className={cn("relative z-10",className)}
      onBlur={e=>{
        if(e.relatedTarget instanceof Node&&!e.currentTarget.contains(e.relatedTarget)) select(null);
      }}
      onKeyDown={e=>{
        if(e.key==="Escape"&&active){
          e.preventDefault();
          root.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.focus();
          select(null);
        }
      }}>
      {children}
    </nav>
  </Menu.Provider>;
}

export function NavigationMenuList({className,...props}:React.ComponentPropsWithRef<"ul">){
  return <ul {...props} className={cn("flex flex-wrap items-center gap-x-1",className)}/>;
}

export function NavigationMenuItem({value,children,...props}:Omit<React.ComponentPropsWithRef<"li">,"value">&{value?:string}){
  const id=React.useId();
  return <Item.Provider value={value??id}><li {...props}>{children}</li></Item.Provider>;
}

export const navigationMenuTriggerStyle=()=>
  "inline-flex min-h-11 items-center justify-center rounded-sm bg-transparent px-2 py-2 text-sm font-medium text-inherit hover:bg-black/5 focus-visible:bg-black/5 aria-expanded:bg-black/5 md:px-4";

export function NavigationMenuTrigger({id,className,children,onClick,onKeyDown,...props}:React.ComponentPropsWithRef<"button">){
  const panel=usePanel(id);
  return <button {...props} id={panel.controls+"-trigger"} type="button"
    className={cn(navigationMenuTriggerStyle(),className)}
    aria-expanded={panel.open} aria-controls={panel.controls} data-state={panel.open?"open":"closed"}
    onClick={e=>{
      onClick?.(e);
      if(!e.defaultPrevented) panel.select(panel.open?null:panel.key);
    }}
    onKeyDown={e=>{
      onKeyDown?.(e);
      if(!e.defaultPrevented&&e.key==="ArrowDown"){
        e.preventDefault();
        panel.select(panel.key);
        requestAnimationFrame(()=>document.getElementById(panel.controls)?.querySelector("a")?.focus());
      }
    }}>
    {children}
    <ChevronDown aria-hidden="true" size={15} className={cn("ml-1 motion-safe:transition-transform",panel.open&&"rotate-180")}/>
  </button>;
}

type PanelProps=React.ComponentProps<typeof motion.div>&{forceMount?:boolean};
export function NavigationMenuContent({id,className,children,forceMount=false,...props}:PanelProps){
  const panel=usePanel(id);
  const reduced=useReducedMotion();
  if(!panel.open&&!forceMount) return null;
  return <motion.div {...props} id={panel.controls} aria-labelledby={panel.controls+"-trigger"}
    hidden={!panel.open} data-state={panel.open?"open":"closed"}
    initial={reduced?false:{opacity:0,y:-4}} animate={{opacity:1,y:0}} transition={{duration:0.14}}
    className={cn("absolute right-0 top-full mt-2 max-h-[68dvh] w-full overflow-y-auto rounded-md border border-black/10 bg-white p-4 shadow-lg md:w-[30rem]",className)}>
    {children}
  </motion.div>;
}

export function NavigationMenuLink({className,onClick,...props}:React.ComponentProps<typeof Link>){
  const {select}=useMenu();
  return <Link prefetch={false} {...props} className={cn(navigationMenuTriggerStyle(),className)}
    onClick={event=>{
      onClick?.(event);
      if(!event.defaultPrevented) select(null);
    }}/>;
}
