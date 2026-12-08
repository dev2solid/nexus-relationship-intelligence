import { useMemo, useState } from "react";
import { data, demoIds, edgeNames, organizations, orgName, persons, type Intake, type Person } from "./model";
import { entityName, graph, searchPeople } from "./engine";
import { Avatar, Badge, Empty, formatCount, industries, PageHead, PersonBadge, unique } from "./ui";

export type Review = { decision: "approved" | "rejected"; record: Intake; personId: string };

export function Directory({ search, initial, goPerson }: { search: boolean; initial: string; goPerson: (id: string) => void }) {
  const [query, setQuery] = useState(initial);
  const [industry, setIndustry] = useState("");
  const [city, setCity] = useState("");
  const [seniority, setSeniority] = useState("");
  const [verified, setVerified] = useState(false);
  const [sort, setSort] = useState("Relevance");
  const [page, setPage] = useState(0);
  const rows = useMemo(() => {
    const results = searchPeople(query, {industry,city,seniority,verified});
    return sort === "Name" ? results.sort((a,b)=>a.name.localeCompare(b.name)) : results;
  }, [query,industry,city,seniority,verified,sort]);
  const limit = 12;
  function set(filter: (value: string) => void, value: string) { filter(value); setPage(0); }
  return <><PageHead section="DIRECTORY" title={search ? "Intelligence Search" : "People"} text="Search names, roles, employers, schools, and prior affiliations."/>
    <section className="panel directory">
      <div className="filters"><label className="filter-query">Search<input value={query} onChange={e=>set(setQuery,e.target.value)} placeholder="e.g. executive Atlanta"/></label>
        <label>Industry<select value={industry} onChange={e=>set(setIndustry,e.target.value)}><option value="">All industries</option>{industries.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Location<select value={city} onChange={e=>set(setCity,e.target.value)}><option value="">All locations</option>{unique(data.people.map(p=>p.city)).map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Seniority<select value={seniority} onChange={e=>set(setSeniority,e.target.value)}><option value="">All levels</option>{unique(data.people.map(p=>p.seniority)).map(v=><option key={v}>{v}</option>)}</select></label>
      </div>
      <div className="table-toolbar"><span>{formatCount(rows.length)} results</span><label className="checkbox"><input type="checkbox" checked={verified} onChange={e=>{setVerified(e.target.checked);setPage(0);}}/> Verified profiles</label><label className="sort">Sort<select value={sort} onChange={e=>set(setSort,e.target.value)}><option>Relevance</option><option>Name</option></select></label></div>
      {rows.length ? <div className="table-scroll"><table><thead><tr><th>Person</th><th>Organization</th><th>Location</th><th>Record status</th></tr></thead><tbody>{rows.slice(page*limit,(page+1)*limit).map(p=><tr key={p.id}><td><button className="table-person" onClick={()=>goPerson(p.id)}><Avatar person={p}/><span><strong>{p.name}</strong><small>{p.title}</small></span></button></td><td>{orgName(p.orgId)}</td><td>{p.city}</td><td><Badge tone={p.verified?"mint":""}>{p.verified?"Verified record":"Partial record"}</Badge></td></tr>)}</tbody></table></div> : <Empty title="No matching people" text="Try a shorter query or adjust the filters."/>}
      <div className="pagination"><span>{rows.length ? (page*limit+1) + "–" + Math.min((page+1)*limit,rows.length) + " of " + rows.length : "0 results"}</span><button className="button" disabled={!page} onClick={()=>setPage(page-1)}>Previous</button><button className="button" disabled={(page+1)*limit>=rows.length} onClick={()=>setPage(page+1)}>Next</button></div>
    </section></>;
}

export function Profile({ person, go, reviews }: { person: Person; go: (page: string)=>void; reviews: Review[] }) {
  const links = (graph.get(person.id) ?? []).slice(0,10);
  return <><PageHead section="PERSON PROFILE" title={person.name} text={person.title + " · " + orgName(person.orgId)}
      actions={<button className="button primary" onClick={()=>go("explorer/"+person.id)}>Explore network ↗</button>}/>
    <div className="intelligence-grid">
      <section className="panel detail-card">
        <div className="profile-top"><Avatar person={person} size="large"/><div><h2>Professional record</h2><p>{person.city} · {person.seniority}</p></div><Badge tone={person.verified?"mint":""}>{person.verified?"Verified record":"Partial record"}</Badge></div>
        <h3>Career timeline</h3><ol className="timeline">{person.history.map(entry=><li key={entry.orgId+entry.from}><span>{entry.from} – {entry.to??"Present"}</span><strong>{entry.title}</strong><button className="text-link" onClick={()=>go("organizations/"+entry.orgId)}>{orgName(entry.orgId)} ↗</button></li>)}</ol>
        <h3>Education</h3>{person.education.map(item=><p key={item.orgId}><strong>{item.degree}</strong> · {orgName(item.orgId)} · {item.year}</p>)}
        <h3>Board affiliations</h3>{person.boards.length ? person.boards.map(id=><button className="button" key={id} onClick={()=>go("organizations/"+id)}>{orgName(id)}</button>) : <p>No board affiliations recorded.</p>}
        <h3>Record provenance</h3><p>{person.provenance}.</p>
        {reviews.filter(review=>review.decision==="approved"&&review.personId===person.id).map(review=><p className="linked-record" key={review.record.id}>Reviewed record · {review.record.source} · {review.record.name}</p>)}
      </section>
      <aside className="panel detail-card"><h2>Relationship evidence</h2>{links.length ? links.map(link=><details className="evidence-card" key={link.edge.id}><summary><span><strong>{entityName(link.to)}</strong><small>{edgeNames[link.edge.kind]}</small></span><Badge tone={link.edge.evidence==="confirmed"?"mint":"amber"}>{link.edge.evidence}</Badge></summary><p>{link.edge.detail}</p><PersonBadge id={link.to} onClick={id=>go("people/"+id)}/></details>) : <Empty title="No mapped links" text="This record stands alone in the current dataset."/>}</aside>
    </div></>;
}

export function Organizations({ selected, go }: { selected?: string; go: (page: string)=>void }) {
  const [term,setTerm] = useState("");
  const [kind,setKind] = useState("");
  const [page,setPage] = useState(0);
  const [compare,setCompare] = useState("");
  const org = selected ? organizations.get(selected) : null;
  const rows = data.orgs.filter(item=>(!kind||item.kind===kind) && [item.name,item.industry,item.city].join(" ").toLowerCase().includes(term.toLowerCase()));
  if (org) {
    const current = data.people.filter(p=>p.orgId===org.id);
    const previous = data.people.filter(p=>p.history.some(h=>h.to!==null&&h.orgId===org.id));
    const boards = data.people.filter(p=>p.boards.includes(org.id));
    const graduates = data.people.filter(p=>p.education.some(h=>h.orgId===org.id));
    const other = organizations.get(compare);
    const ids = new Set([...current,...previous,...boards,...graduates].map(p=>p.id));
    const shared = other && data.people.filter(p=>ids.has(p.id)&& (p.orgId===other.id||p.history.some(h=>h.orgId===other.id)||p.boards.includes(other.id)||p.education.some(h=>h.orgId===other.id)));
    return <><PageHead section={org.kind.toUpperCase()} title={org.name} text={org.industry + " · " + org.city} actions={<button className="button" onClick={()=>go("organizations")}>All organizations</button>}/>
      <div className="intelligence-grid"><section className="panel detail-card"><h2>{org.kind==="University"?"Alumni":"Leadership & affiliations"}</h2>
        <dl className="definition"><div><dt>Current employees</dt><dd>{current.length}</dd></div><div><dt>Former employees</dt><dd>{previous.length}</dd></div><div><dt>Board members</dt><dd>{boards.length}</dd></div><div><dt>Alumni</dt><dd>{graduates.length}</dd></div></dl>
        {[...new Set([...current,...boards,...previous,...graduates].map(p=>p.id))].slice(0,12).map(id=><PersonBadge key={id} id={id} onClick={p=>go("people/"+p)}/>)}</section>
        <aside className="panel detail-card"><h2>Compare affiliations</h2><label>Second organization<select value={compare} onChange={event=>setCompare(event.target.value)}><option value="">Select an organization</option>{data.orgs.filter(item=>item.id!==org.id).map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        {shared && <><p>{shared.length} people linked to both organizations.</p>{shared.slice(0,8).map(p=><PersonBadge key={p.id} id={p.id} onClick={id=>go("people/"+id)}/>)}</>}</aside></div></>;
  }
  return <><PageHead section="DIRECTORY" title="Organizations" text="Inspect companies, investors, and educational institutions."/><section className="panel directory">
    <div className="filters"><label className="filter-query">Search organizations<input value={term} onChange={e=>{setTerm(e.target.value);setPage(0);}} placeholder="Search name, industry, or city"/></label>
    <label>Type<select value={kind} onChange={e=>{setKind(e.target.value);setPage(0);}}><option value="">All types</option><option>Company</option><option>Investor</option><option>University</option></select></label></div>
    <div className="table-scroll"><table><thead><tr><th>Organization</th><th>Type</th><th>Industry</th><th>Headquarters</th></tr></thead><tbody>{rows.slice(page*12,(page+1)*12).map(item=><tr key={item.id}><td><button className="text-link" onClick={()=>go("organizations/"+item.id)}>{item.name} ↗</button></td><td>{item.kind}</td><td>{item.industry}</td><td>{item.city}</td></tr>)}</tbody></table></div>
    <div className="pagination"><span>{rows.length} results</span><button className="button" disabled={!page} onClick={()=>setPage(page-1)}>Previous</button><button className="button" disabled={(page+1)*12>=rows.length} onClick={()=>setPage(page+1)}>Next</button></div>
  </section></>;
}

export const featuredProfile = persons.get(demoIds.origin)!;
