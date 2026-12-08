import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { data, demoIds, persons } from "./model";
import { Introduction, Explorer } from "./Introduction";
import { Directory, Organizations, Profile, type Review } from "./Directory";
import { Overview } from "./Overview";
import { Analyst, Architecture, DataReview, Integrations } from "./Labs";
import { formatCount } from "./ui";
import "./styles.css";

const brand = "Nexus";
const navigation = [
  {label:"Workspace", items:[["overview","Overview","▦"],["search","Intelligence Search","⌕"],["people","People","◉"],["organizations","Organizations","▤"]]},
  {label:"Analysis",items:[["explorer","Relationship Explorer","◇"],["intro","Introduction Finder","⤳"],["analyst","Analyst Demo","◈"]]},
  {label:"Data & system",items:[["review","Data Review","≋"],["integrations","Integrations","⊕"],["architecture","Architecture","▥"]]},
];
const known = new Set(navigation.flatMap(group=>group.items.map(([page])=>page)));
function storage<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key)??"null") ?? fallback; } catch { return fallback; }
}
function persist(key: string, value: unknown) {
  try { localStorage.setItem(key,JSON.stringify(value)); } catch {}
}
function App() {
  const [route,setRoute] = useState(()=>location.hash.slice(1)||"overview");
  const [theme,setTheme] = useState(()=>storage<"light" | "dark">("nexus-appearance","light"));
  const [query,setQuery] = useState("");
  const [command,setCommand] = useState("");
  const [searchRevision,setSearchRevision] = useState(0);
  const [reviews,setReviews] = useState<Review[]>(()=>storage("nexus-identity-review",[]));
  const searchInput=useRef<HTMLInputElement>(null);
  const [requested, detail] = route.split("/");
  const page = known.has(requested) ? requested : "overview";
  const title = navigation.flatMap(group=>group.items).find(([id])=>id===page)?.[1] ?? "Overview";
  function go(path: string) {
    if (location.hash!==("#"+path)) location.hash=path;
    else setRoute(path);
  }
  const goPerson=(id:string)=>go("people/"+id);
  useEffect(()=>{
    function sync() { setRoute(location.hash.slice(1)||"overview"); window.scrollTo(0,0); }
    function keys(event:KeyboardEvent) { if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();searchInput.current?.focus();} }
    window.addEventListener("hashchange",sync); window.addEventListener("keydown",keys);
    return ()=>{window.removeEventListener("hashchange",sync);window.removeEventListener("keydown",keys);};
  },[]);
  useEffect(()=>{document.documentElement.dataset.theme=theme;persist("nexus-appearance",theme);},[theme]);
  const person=detail ? persons.get(detail) : undefined;
  return <div className="app">
    <a className="skip" href="#main-content" onClick={event=>{event.preventDefault();document.getElementById("main-content")?.focus();}}>Skip to content</a>
    <aside className="sidebar">
      <a href="#overview" className="brand"><span className="brand-mark" aria-hidden="true"><i/><i/><b/></span><span><strong>{brand}</strong><small>Relationship intelligence</small></span></a>
      <nav aria-label="Main navigation">{navigation.map(group=><div className="nav-group" key={group.label}><p>{group.label}</p>{group.items.map(([key,label,icon])=><a key={key} href={"#"+key} aria-current={page===key?"page":undefined}><span className="nav-icon" aria-hidden="true">{icon}</span>{label}</a>)}</div>)}</nav>
      <select className="mobile-navigation" aria-label="Navigate workspace" value={page} onChange={event=>go(event.target.value)}>
        {navigation.map(group=><optgroup key={group.label} label={group.label}>{group.items.map(([key,label])=><option key={key} value={key}>{label}</option>)}</optgroup>)}
      </select>
      <footer className="sidebar-footer"><span className="dot"/><div><strong>Synthetic dataset</strong><small>{formatCount(data.people.length)} people</small></div></footer>
    </aside>
    <div className="workbench">
      <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{title}</strong></div>
        <div className="top-actions"><form className="command" role="search" onSubmit={event=>{event.preventDefault();setQuery(command);setSearchRevision(previous=>previous+1);go("search");}}><span aria-hidden="true">⌕</span><input ref={searchInput} aria-label="Global people search" placeholder="Search people, roles, or companies" value={command} onChange={event=>setCommand(event.target.value)}/><kbd>Ctrl K</kbd></form>
        <button className="button theme" type="button" aria-label={theme==="dark"?"Enable light theme":"Enable dark theme"} onClick={()=>setTheme(theme==="dark"?"light":"dark")}>{theme==="dark"?"☼":"☾"}</button></div>
      </header>
      <main id="main-content" tabIndex={-1}>
        {page==="intro"&&<Introduction key={detail ?? "all"} initialConfirmed={detail === "confirmed"} goPerson={goPerson}/>}
        {page==="overview"&&<Overview go={go}/>}
        {page==="search"&&<Directory key={"search-"+searchRevision} search initial={query} goPerson={goPerson}/>}
        {page==="people"&&(person?<Profile person={person} go={go} reviews={reviews}/>:<Directory key="people" search={false} initial="" goPerson={goPerson}/>)}
        {page==="organizations"&&<Organizations selected={detail} go={go}/>}
        {page==="explorer"&&<Explorer key={detail??"default"} initial={person?.id??demoIds.origin} theme={theme} goPerson={goPerson}/>}
        <div hidden={page!=="review"}><DataReview reviews={reviews} onChange={next=>{setReviews(next);persist("nexus-identity-review",next);}}/></div>
        {page==="analyst"&&<Analyst goPerson={goPerson}/>}
        {page==="integrations"&&<Integrations/>}
        {page==="architecture"&&<Architecture/>}
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App/></StrictMode>);
