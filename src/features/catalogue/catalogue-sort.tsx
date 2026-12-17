"use client";

import {useId, useRef, useSyncExternalStore, type KeyboardEvent, type ReactNode} from "react";
import styles from "./browse.module.css";

const subscribe = () => () => {};
const client = () => true;
const server = () => false;
const movementKeys = new Set(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End","PageUp","PageDown"]);

export function CatalogueSort({path, ordering, fields, children}: {
  path: string;
  ordering: string;
  fields: ReactNode;
  children: ReactNode;
}) {
  const ready=useSyncExternalStore(subscribe,client,server);
  const hint=useId();
  const browsing=useRef(false);
  const submitted=useRef<string|null>(null);

  function apply(select: HTMLSelectElement) {
    if(!select.form || select.value===ordering || submitted.current===select.value) return;
    submitted.current=select.value;
    select.form.requestSubmit();
  }

  function onKeyDown(event: KeyboardEvent<HTMLSelectElement>) {
    const {key,currentTarget:select}=event;
    if(event.altKey||event.ctrlKey||event.metaKey) return;
    if(select.value!==ordering && key==="Enter") {
      event.preventDefault();
      apply(select);
    } else if(select.value!==ordering && key==="Escape") {
      event.preventDefault();
      select.value=ordering;
    } else if(movementKeys.has(key) || (key.length===1 && key!==" ")) {
      // A closed native select may emit change for each Arrow key or typed letter.
      // Only defer the current key gesture; committing the open picker still applies.
      browsing.current=true;
      window.setTimeout(()=>{browsing.current=false;},0);
    }
  }

  return <form method="get" action={path} className={styles.sort} aria-label="Sort catalogue">
    {fields}
    <label><span className="sr-only">Sort by</span>
      <select name="sort" defaultValue={ordering} aria-describedby={ready?hint:undefined}
        onChange={event=>{if(!browsing.current) apply(event.currentTarget);}}
        onKeyDown={onKeyDown}
        onBlur={event=>{
          if(submitted.current!==event.currentTarget.value) event.currentTarget.value=ordering;
        }}>
        {children}
      </select>
    </label>
    {ready
      ? <span id={hint} className="sr-only">Applies when selected. After using the arrow keys with the list closed, press Enter to apply.</span>
      : <button type="submit">Apply sort</button>}
  </form>;
}
