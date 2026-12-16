import {NavigationMenu,NavigationMenuContent,NavigationMenuItem,NavigationMenuLink,
  NavigationMenuList,NavigationMenuTrigger} from "@/components/lightswind/navigation-menu";
import {discover,type Group} from "@/server/store";

const entry="w-full justify-start text-left [overflow-wrap:anywhere]";

export async function Navigation({groups,info}:{groups?:Group[];info:Record<string,string>}){
  const choices=groups??await discover().then(result=>result.groups).catch(()=>[]);
  return <NavigationMenu aria-label="Main" className="w-full font-sans md:w-auto">
    <NavigationMenuList className="justify-between">
      <NavigationMenuItem>
        <NavigationMenuTrigger>Shop</NavigationMenuTrigger>
        <NavigationMenuContent forceMount>
          <NavigationMenuLink className={entry} href="/shop">Shop all jewellery</NavigationMenuLink>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["category","collection"] as const).map(kind=>{
              const links=choices.filter(g=>g.kind===kind);
              if(!links.length) return null;
              return <section key={kind} className="min-w-0 border-t border-current/20 pt-3">
                <h2 className="px-2 text-xs tracking-widest uppercase md:px-4">{kind==="category"?"Categories":"Collections"}</h2>
                <ul>{links.map(g=><li key={g.slug}>
                  <NavigationMenuLink className={entry} href={"/shop/"+kind+"/"+g.slug}>{g.name}</NavigationMenuLink>
                </li>)}</ul>
              </section>;
            })}
          </div>
        </NavigationMenuContent>
      </NavigationMenuItem>
      <NavigationMenuItem>
        <NavigationMenuTrigger>Help</NavigationMenuTrigger>
        <NavigationMenuContent forceMount className="md:w-72">
          <ul>{Object.entries(info).map(([key,label])=><li key={key}>
            <NavigationMenuLink className={entry} href={"/shop/info/"+key}>{label}</NavigationMenuLink>
          </li>)}</ul>
        </NavigationMenuContent>
      </NavigationMenuItem>
      <NavigationMenuItem><NavigationMenuLink href="/account">Account</NavigationMenuLink></NavigationMenuItem>
    </NavigationMenuList>
  </NavigationMenu>;
}
