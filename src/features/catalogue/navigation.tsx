import {NavigationMenu,NavigationMenuContent,NavigationMenuItem,NavigationMenuLink,
  NavigationMenuList,NavigationMenuTrigger} from "@/components/lightswind/navigation-menu";
import {discover,type Group} from "@/server/store";
import {MobileMenu} from "./mobile-menu";

const entry="w-full justify-start text-left [overflow-wrap:anywhere]";

export async function Navigation({groups,info}:{groups?:Group[];info:Record<string,string>}){
  const choices=groups??await discover().then(result=>result.groups).catch(()=>[]);
  const arrivals=choices.find(g=>g.kind==="collection"&&g.slug==="new-arrivals");
  const collections=choices.filter(g=>g.kind==="collection");
  return <>
    <MobileMenu groups={choices} info={info}/>
    <NavigationMenu aria-label="Main" className="atelier-main-nav">
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger>Shop</NavigationMenuTrigger>
          <NavigationMenuContent forceMount>
            <NavigationMenuLink className={entry} href="/shop">Shop all jewellery</NavigationMenuLink>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["category","collection"] as const).map(kind=>{
                const links=choices.filter(g=>g.kind===kind);
                if(!links.length) return null;
                return <section key={kind} className="min-w-0 border-t border-atelier-hairline pt-3">
                  <h2 className="px-2 text-sm text-atelier-ink-2 md:px-4">{kind==="category"?"Categories":"Collections"}</h2>
                  <ul>{links.map(g=><li key={g.slug}>
                    <NavigationMenuLink className={entry} href={"/shop/"+kind+"/"+g.slug}>{g.name}</NavigationMenuLink>
                  </li>)}</ul>
                </section>;
              })}
            </div>
          </NavigationMenuContent>
        </NavigationMenuItem>
        {arrivals && <NavigationMenuItem>
          <NavigationMenuLink href={"/shop/collection/"+arrivals.slug}>New arrivals</NavigationMenuLink>
        </NavigationMenuItem>}
        {!!collections.length && <NavigationMenuItem>
          <NavigationMenuTrigger>Collections</NavigationMenuTrigger>
          <NavigationMenuContent forceMount className="md:w-72">
            <ul>{collections.map(g=><li key={g.slug}>
              <NavigationMenuLink className={entry} href={"/shop/collection/"+g.slug}>{g.name}</NavigationMenuLink>
            </li>)}</ul>
          </NavigationMenuContent>
        </NavigationMenuItem>}
        <NavigationMenuItem>
          <NavigationMenuTrigger>Help</NavigationMenuTrigger>
          <NavigationMenuContent forceMount className="md:w-72">
            <ul>{Object.entries(info).map(([key,label])=><li key={key}>
              <NavigationMenuLink className={entry} href={"/shop/info/"+key}>{label}</NavigationMenuLink>
            </li>)}</ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  </>;
}
