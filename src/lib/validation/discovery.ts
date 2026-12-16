export type Query=Record<string,string|string[]|undefined>;
export function slug(value:string){
  return value.length<=512 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
}

export function parsePricePaise(value:string){
  if(!/^\d{1,14}(\.\d{1,2})?$/.test(value)) return null;
  const [rupees,fraction=""]=value.split(".");
  const amount=Number(rupees)*100+Number(fraction.padEnd(2,"0"));
  return Number.isSafeInteger(amount)?amount:null;
}

function paise(value:string,fallback:number){
  return value ? (parsePricePaise(value) ?? NaN) : fallback;
}

export function filters(raw:Query){
  const values=new URLSearchParams();
  for(const [key,value] of Object.entries(raw)){
    if(!["q","category","collection","min","max","stock","sort","page"].includes(key)
      || typeof value!=="string" || /[\p{Cc}]/u.test(value) || value.length>512) return null;
    if(value.trim()) values.set(key,value.trim());
  }
  const term=values.get("q")??"";
  const category=values.get("category");
  const collection=values.get("collection");
  const minimum=paise(values.get("min")??"",0);
  const maximum=paise(values.get("max")??"",Number.MAX_SAFE_INTEGER);
  const ordering=values.get("sort")??"featured";
  const page=values.get("page")??"1";
  if(term.length>80 || (category&&!slug(category)) || (collection&&!slug(collection))
    || !Number.isSafeInteger(minimum) || !Number.isSafeInteger(maximum) || minimum>maximum
    || (values.has("stock")&&values.get("stock")!=="1")
    || !["featured","newest","low","high"].includes(ordering)
    || !/^[1-9]\d{0,3}$/.test(page) || Number(page)>1000) return null;
  return {values,args:{term,category,collection,minimum,maximum,available_only:values.has("stock"),
    ordering,page_number:Number(page)}};
}
