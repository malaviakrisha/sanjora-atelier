import http from "node:http";
import sharp from "sharp";

const args=process.argv.slice(2);
const port=Number(args[0]||"3432");
const delay=Number(args[1]||"65");
const groups=[
  {kind:"category",slug:"rings",name:"Rings"},
  {kind:"collection",slug:"new-arrivals",name:"New arrivals"},
];
// Deterministic visual fixtures, not inventory photos. Only this loopback test server uses them.
const palettes=[
  ["#e7c6b1","#916c61","#f9e3b9","#76503b"],
  ["#dfc2cc","#906f80","#f6e4d4","#876969"],
  ["#efd9c8","#987565","#fff1c9","#8c5c3c"],
  ["#d9c1b1","#a07770","#faebd1","#825a4b"],
];
function sampleImage(index){
  const [light,dark,metal,shade]=palettes[index%palettes.length];
  const rotate=[-24,18,-32,11][index%4];
  const gemstone=(index%2)?
    '<path d="M-31 -131 -16 -166 20 -171 38 -142 19 -111 -14 -111Z" fill="url(#gem)" stroke="'+metal+'" stroke-width="5"/><path d="M-31 -131 38 -142 M-16 -166 19 -111 M20 -171 -14 -111" stroke="white" opacity=".42" stroke-width="2"/>':
    '<ellipse cy="-116" rx="67" ry="19" fill="none" stroke="url(#metal)" stroke-width="15"/><circle cy="-149" r="21" fill="url(#gem)" stroke="'+metal+'" stroke-width="4"/>';
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
    <defs>
      <radialGradient id="paper" cx=".2" cy=".1" r=".95"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
      <linearGradient id="metal" x2="1" y2="1"><stop stop-color="${shade}"/><stop offset=".29" stop-color="${metal}"/><stop offset=".62" stop-color="#faf0df"/><stop offset="1" stop-color="${shade}"/></linearGradient>
      <linearGradient id="gem" x2="1" y2="1"><stop stop-color="#fffaf5"/><stop offset=".45" stop-color="${light}"/><stop offset="1" stop-color="${shade}"/></linearGradient>
      <filter id="blur"><feGaussianBlur stdDeviation="21"/></filter>
    </defs>
    <path fill="url(#paper)" d="M0 0h800v800H0z"/>
    <path fill="${light}" opacity=".24" d="M0 610 652 0h148v220L210 800H0z"/>
    <ellipse cx="444" cy="564" rx="209" ry="51" fill="${shade}" opacity=".5" filter="url(#blur)"/>
    <g transform="translate(402 419) rotate(${rotate})">
      <ellipse cy="10" rx="172" ry="116" fill="none" stroke="${shade}" stroke-width="27" opacity=".66"/>
      <ellipse rx="172" ry="116" fill="none" stroke="url(#metal)" stroke-width="24"/>
      <ellipse cy="-3" rx="171" ry="115" fill="none" stroke="${metal}" stroke-width="2" opacity=".7"/>
      ${gemstone}
    </g>
  </svg>`)).webp({quality:82}).toBuffer();
}
const webps=await Promise.all(palettes.map((_,index)=>sampleImage(index)));
const items=Array.from({length:14},(_,index)=>({
  id:"aaaaaaaa-aaaa-aaaa-aaaa-"+String(index+1).padStart(12,"0"),
  slug:index===1?"sold-out-ring":index?"test-ring-"+(index+1):"test-ring",
  name:index===1?"Sold-out ring":index?"Test ring "+(index+1):"Test ring",
  description:index?"Fabricated catalogue preview":"Fabricated </script><img id=phase9-injected>",
  price:index?50000+index:49999,available:index===1?0:4,
  size:null,alt:"Fabricated square colour swatch",material:"Synthetic alloy",
  groups:["rings","new-arrivals"],tags:[],claim:null,
  image:"products/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-"+String(index%4+1).padStart(12,"0")+".webp",
}));
const log=[];
function json(response,body,status=200){
  response.writeHead(status,{"content-type":"application/json"});
  response.end(JSON.stringify(body));
}
const server=http.createServer(async (request,response)=>{
  const path=request.url?.split("?")[0];
  if(path==="/fixture/log") return json(response,log);
  if(path?.startsWith("/storage/v1/object/public/atelier-public/")){
    const index=Number(path.match(/(\d)\.webp$/)?.[1])-1;
    if(!webps[index]) return response.writeHead(404).end();
    response.writeHead(200,{"content-type":"image/webp"}); return response.end(webps[index]);
  }
  if(!path?.startsWith("/rest/v1/rpc/")||request.method!=="POST")
    return json(response,{message:"Fixture has no such route"},404);
  const raw=await Array.fromAsync(request);
  const body=JSON.parse(Buffer.concat(raw).toString()||"{}");
  const fn=path.split("/").at(-1);
  const record={fn,body,started:performance.now()};
  log.push(record);
  if(fn==="discover"){
    const {category,collection,term,ordering,available_only,minimum,maximum,page_number=1}=body;
    const result=items.filter(row=>(!category||row.groups.includes(category))
      &&(!collection||row.groups.includes(collection))
      &&(!available_only||row.available>0)&&(!term||row.name.toLowerCase().includes(term.toLowerCase()))
      &&(minimum===undefined||row.price>=minimum)&&(maximum===undefined||row.price<=maximum));
    if(ordering==="high") result.sort((a,b)=>b.price-a.price);
    await new Promise(resolve=>setTimeout(resolve,delay));
    record.completed=performance.now();
    return json(response,{groups,items:result.slice((page_number-1)*12,page_number*12),total:result.length});
  }
  if(fn==="listings") return json(response,items.filter(row=>row.slug===body.listing_slug));
  if(fn==="public_slugs") return json(response,items.map(row=>row.slug).sort().filter(slug=>slug>body.after_slug));
  if(fn==="cart_lookup") return json(response,items.filter(row=>body.items.includes(row.id)).map(row=>({...row,sellable:true})));
  return json(response,{message:"Fixture has no such RPC"},404);
});
server.listen(port,"127.0.0.1",()=>console.log("Synthetic catalogue fixture at http://127.0.0.1:"+port));
