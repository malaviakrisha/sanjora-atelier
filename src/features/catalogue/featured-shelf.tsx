"use client";

import {useEffect,useId,useRef,useState,type ReactNode} from "react";
import styles from "./home.module.css";

type Panel={id:string;label:string;content:ReactNode};

export function FeaturedShelf({panels}:{panels:Panel[]}) {
  const group=useId();
  const [selected,setSelected]=useState(panels[0]?.id);
  const [ready,setReady]=useState(false);
  const list=useRef<HTMLDivElement>(null);
  useEffect(()=>setReady(true),[]);
  const current=panels.find(panel=>panel.id===selected)??panels[0];
  if(!current) return null;
  return <>
    {ready&&panels.length>1&&<div ref={list} className={styles.featureTabs} role="tablist" aria-label="Featured categories">
      {panels.map((panel,index)=><button type="button" role="tab" key={panel.id} id={group+"-tab-"+panel.id}
        aria-selected={current.id===panel.id} aria-controls={group+"-panel-"+panel.id}
        tabIndex={current.id===panel.id?0:-1} onClick={()=>setSelected(panel.id)}
        onKeyDown={event=>{
          const next=event.key==="ArrowRight" ? (index+1)%panels.length :
            event.key==="ArrowLeft" ? (index+panels.length-1)%panels.length :
            event.key==="Home" ? 0 : event.key==="End" ? panels.length-1 : -1;
          if(next<0) return;
          event.preventDefault();
          setSelected(panels[next].id);
          list.current?.querySelectorAll("button")[next]?.focus();
        }}>
        {panel.label}
      </button>)}
    </div>}
    {panels.map(panel=><div key={panel.id} id={group+"-panel-"+panel.id}
      role={ready&&panels.length>1?"tabpanel":undefined}
      aria-labelledby={ready&&panels.length>1?group+"-tab-"+panel.id:undefined}
      hidden={current.id!==panel.id}>
      {current.id===panel.id&&panel.content}
    </div>)}
  </>;
}
