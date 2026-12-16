"use client";
import {useEffect} from "react";
import {useRouter} from "next/navigation";

export function Refresh(){
  const router=useRouter();
  useEffect(()=>{
    const refresh=()=>{if(!document.hidden) router.refresh();};
    const timer=setInterval(refresh,45000);
    const restore=(event:PageTransitionEvent)=>{if(event.persisted) refresh();};
    document.addEventListener("visibilitychange",refresh);
    window.addEventListener("pageshow",restore);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener("visibilitychange",refresh);
      window.removeEventListener("pageshow",restore);
    };
  },[router]);
  return null;
}
