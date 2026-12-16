"use client";
export default function Failed({retry}:{retry:()=>void}){
  return <main className="p-8"><p role="alert">The catalogue could not be loaded.</p>
    <button className="mt-4" onClick={retry}>Try again</button></main>;
}
