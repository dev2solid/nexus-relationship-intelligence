import { useMemo, useRef, useState } from "react";
import { data, orgName } from "./model";
import { draftAnalysis, identityCandidates, ingest, searchPeople } from "./engine";
import { Badge, Empty, PageHead, PersonBadge } from "./ui";
import type { Review } from "./Directory";

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content],{type:"application/json"}));
  const anchor = document.createElement("a"); anchor.href=url; anchor.download=name; anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),500);
}

const reviewPageSize = 12;

export function DataReview({ reviews, onChange }: { reviews: Review[]; onChange: (reviews: Review[])=>void }) {
  const [rows, setRows] = useState(data.imports);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(data.imports[0].id);
  const [errors, setErrors] = useState<string[]>([]);
  const [candidateId, setCandidateId] = useState("");
  const opened = useRef(0);
  const record = rows.find(row=>row.id===selected);
  const candidates = useMemo(() => record ? identityCandidates(record) : [], [record]);
  const candidate = candidates.find(row=>row.person.id===candidateId) ?? candidates[0];
  const decision = reviews.find(row=>row.record.id===selected);
  const start = page * reviewPageSize;
  const pageRows = rows.slice(start, start + reviewPageSize);
  async function open(file?: File) {
    if (!file) return;
    const revision = ++opened.current;
    try {
      if (file.size>2_000_000) throw new Error("Files must be 2 MB or smaller.");
      const parsed=ingest(await file.text(),file.name.toLowerCase().endsWith(".json"));
      if (revision !== opened.current) return;
      const next=parsed.records.map((row,index)=>({...row,id:"file:"+file.name+":"+file.lastModified+":"+index+":"+row.id}));
      setRows(next); setPage(0); setSelected(next[0]?.id??""); setCandidateId(""); setErrors(parsed.errors);
    } catch(error) { if (revision === opened.current) setErrors([error instanceof Error?error.message:"Could not open this file."]); }
  }
  function decide(next: Review["decision"]) {
    if (!record || (next==="approved"&&!candidate)) return;
    onChange([...reviews.filter(item=>item.record.id!==record.id),{decision:next,record,personId:candidate?.person.id??""}]);
  }
  return <><PageHead section="DATA OPERATIONS" title="Data Review" text="Import source records, inspect candidate matches, and keep a reversible review trail."
    actions={<><label className="button upload">Import CSV or JSON<input type="file" accept=".csv,.json" onChange={event=>{void open(event.target.files?.[0]);event.target.value="";}}/></label><button className="button" onClick={()=>download("nexus-sample-records.json",JSON.stringify(data.imports,null,2))}>Download sample</button></>}/>
    {errors.length>0 && <div role="alert" className="panel detail-card warnings"><strong>{errors.length} validation issue{errors.length===1?"":"s"}</strong>{errors.slice(0,8).map(error=><p key={error}>{error}</p>)}</div>}
    <div className="intelligence-grid">
      <section className="panel"><header className="panel-heading"><div><h2>Review queue</h2><p>{rows.length} validated records</p></div><button className="button" onClick={()=>{opened.current++;setRows(data.imports);setPage(0);setSelected(data.imports[0].id);setErrors([]);setCandidateId("");}}>Load sample</button></header>
        {rows.length ? <div className="table-scroll"><table><thead><tr><th>Source record</th><th>Organization</th><th>Decision</th></tr></thead><tbody>{pageRows.map(row=>{
          const status = reviews.find(review=>review.record.id===row.id)?.decision;
          return <tr key={row.id} className={selected===row.id?"selected-row":""}><td><button className="text-link" onClick={()=>{setSelected(row.id);setCandidateId("");}}>{row.name}</button><small>{row.source}</small></td><td>{row.organization}</td><td><Badge tone={status==="approved"?"mint":""}>{status??"Needs review"}</Badge></td></tr>;
        })}</tbody></table></div> : <Empty title="No valid records" text="Load the sample or import a corrected file."/>}
        {rows.length > reviewPageSize && <div className="pagination"><span>{start+1}–{start+pageRows.length} of {rows.length}</span><button className="button" disabled={!page} onClick={()=>setPage(page-1)}>Previous</button><button className="button" disabled={start+reviewPageSize>=rows.length} onClick={()=>setPage(page+1)}>Next</button></div>}
        <div className="pagination"><button className="button" disabled={!rows.length} onClick={()=>download("nexus-cleaned-records.json",JSON.stringify(rows.map(row=>{const review=reviews.find(item=>item.record.id===row.id);return {...row,status:review?.decision??"unreviewed",canonicalPersonId:review?.decision==="approved"?review.personId:null};}),null,2))}>Export reviewed records</button></div>
      </section>
      <aside className="panel detail-card"><h2>Match evidence</h2>{record ? <>
        <p>{record.name} · {record.title}</p>
        {candidate ? <><label>Candidate<select value={candidate.person.id} onChange={event=>setCandidateId(event.target.value)}>{candidates.map(item=><option key={item.person.id} value={item.person.id}>{item.person.name} · {item.score}/100</option>)}</select></label>
        <p>{candidate.person.title} · {orgName(candidate.person.orgId)}</p>
        <dl className="definition">{candidate.factors.map(factor=><div key={factor.label}><dt>{factor.label}</dt><dd>{factor.points>0?"+":""}{factor.points}</dd></div>)}</dl>
        <Badge tone={candidate.score>=75?"mint":"amber"}>{candidate.score>=75?"Strong candidate":"Manual review needed"}</Badge></> : <p>No candidate passed name screening.</p>}
        <div className="action-row">{decision ? <button className="button" onClick={()=>onChange(reviews.filter(item=>item.record.id!==selected))}>Reverse {decision.decision==="approved"?"approval":"rejection"}</button> : <><button className="button primary" disabled={!candidate} onClick={()=>decide("approved")}>Approve link</button><button className="button" onClick={()=>decide("rejected")}>Reject match</button></>}</div>
      </> : <Empty title="Choose a record" text="Its possible matches and conflicts appear here."/>}</aside>
    </div></>;
}

const examplePrompts = ["Find an introduction path between Maya Renn and Jules Moreno","Find executives in financial services","Who are the decision makers at Meridian Metrics?","Who previously worked together with Maya Renn?","Which organizations are the most connected?"];
export function Analyst({ goPerson }: { goPerson: (id:string)=>void }) {
  const [input,setInput] = useState("");
  const [responses,setResponses] = useState<Array<{prompt:string; result:ReturnType<typeof draftAnalysis>}>>([]);
  function submit(value: string) { if(value.trim()) {setResponses(previous=>[{prompt:value,result:draftAnalysis(value)},...previous]);setInput("");} }
  return <><PageHead section="ANALYSIS" title="Analyst Demo" text="Run supported natural-language queries against the synthetic network."/><div className="intelligence-grid">
    <section className="panel detail-card"><div className="panel-heading plain"><h2>Ask the analyst</h2><Badge tone="amber">Local simulation</Badge></div>
      <form className="analyst-form" onSubmit={event=>{event.preventDefault();submit(input);}}><label>Question<textarea rows={3} value={input} onChange={event=>setInput(event.target.value)} placeholder="Find an introduction between two executives…"/></label><button className="button primary" type="submit" disabled={!input.trim()}>Run query</button></form>
      <div className="examples">{examplePrompts.map(prompt=><button className="button" key={prompt} onClick={()=>submit(prompt)}>{prompt}</button>)}</div>
      {responses.map(({prompt,result},i)=><article className="analyst-result" key={i}><small>{prompt}</small><h3>{result.text}</h3>{result.ids.map(id=><PersonBadge key={id} id={id} onClick={goPerson}/>)}{result.path.map((step,j)=><p key={j}>{step}</p>)}</article>)}
    </section>
    <aside className="panel detail-card"><h2>Tool trace</h2>{responses.length ? responses.map(({result},i)=><div className="trace" key={i}><code>{result.tool}</code><p>{result.input}</p><small>{result.ids.length} linked records · {result.path.length} evidence entries</small></div>) : <Empty title="Ready to run a query" text="The selected tool, its input, and evidence appear here."/>}</aside>
  </div></>;
}

type Provider = { name: string; capability: string; lookup: (query: string) => string[] };
const adapters: Provider[] = [
  {name:"ExecAtlas",capability:"Executive profiles",lookup:query=>searchPeople(query).slice(0,3).map(p=>p.name)},
  {name:"Apollo",capability:"Company affiliations",lookup:query=>searchPeople(query).slice(0,3).map(p=>orgName(p.orgId))},
  {name:"People Data Labs",capability:"Identity matching",lookup:query=>searchPeople(query).slice(0,3).map(p=>p.name)},
  {name:"Crunchbase",capability:"Organization records",lookup:query=>data.orgs.filter(o=>o.name.toLowerCase().includes(query.toLowerCase())).slice(0,3).map(o=>o.name)},
  {name:"SEC EDGAR",capability:"Board affiliations",lookup:query=>searchPeople(query).flatMap(p=>p.boards.map(orgName)).slice(0,3)},
];
export function Integrations() {
  const [query,setQuery] = useState("Maya Renn");
  const [log,setLog] = useState<Array<{provider:string; query:string; matches:string[]}>>([]);
  return <><PageHead section="DATA OPERATIONS" title="Integrations" text="Run sample lookups through interchangeable local provider adapters."/><section className="panel detail-card">
    <label>Lookup target<input value={query} onChange={e=>setQuery(e.target.value)} /></label>
    <div className="table-scroll"><table><thead><tr><th>Provider</th><th>Capability</th><th>Connection</th><th>Action</th></tr></thead><tbody>{adapters.map(provider=><tr key={provider.name}><td>{provider.name}</td><td>{provider.capability}</td><td><Badge tone="amber">Simulated</Badge></td><td><button className="button" disabled={!query.trim()} onClick={()=>setLog(previous=>[{provider:provider.name,query:query.trim(),matches:provider.lookup(query.trim())},...previous])}>Run sample</button></td></tr>)}</tbody></table></div>
    <h2>Request history</h2>{log.length ? log.map((item,i)=><div className="trace" key={i}><strong>{item.provider}</strong><p>{item.query} · {item.matches.length} matches</p><small>{item.matches.join(", ")||"No matching records"}</small></div>) : <Empty title="No lookups yet" text="Choose a provider to inspect its local result."/>}
  </section></>;
}

const architecture = [
  ["Source records","Seeded JSON or a local CSV/JSON file. Stable IDs and source fields keep named evidence visible."],
  ["Validate and review","Zod validates shapes. Candidate scoring checks names, organization, role, and location. Review decisions remain reversible."],
  ["Index the graph","Person-to-person adjacency supports dates, relationship types, and confirmed-only filters. Profiles link to organizations and education."],
  ["Rank routes","Breadth-first search minimizes hops. Dijkstra uses a negative log of link strength to maximize the combined evidence score."],
  ["Show the evidence","The route, local analyst trace, and profile tie their answers back to canonical IDs and source records."],
];
export function Architecture() {
  const [step,setStep] = useState(2);
  return <><PageHead section="ENGINEERING" title="System Architecture" text="Follow one record from source data to an evidence-backed answer."/>
    <section className="panel detail-card"><h2>Browser pipeline</h2><div className="pipeline">{architecture.map(([title],i)=><button className={step===i?"selected":""} key={title} aria-pressed={step===i} onClick={()=>setStep(i)}>{title}</button>)}</div><h3>{architecture[step][0]}</h3><p>{architecture[step][1]}</p></section>
    <div className="intelligence-grid summary-panel"><section className="panel detail-card"><h2>Data model</h2><dl className="definition"><div><dt>Person → Organization</dt><dd>Current role, history, school, board</dd></div><div><dt>Person ↔ Person</dt><dd>Typed, dated evidence</dd></div><div><dt>Source → Person</dt><dd>Reviewed record link</dd></div></dl></section><section className="panel detail-card"><h2>Production considerations</h2><p>Move shared data into a transactional database, index graph neighborhoods, and introduce access controls and provider audit logs. Evaluate analyst outputs on known cases before adding a live model.</p></section></div>
  </>;
}
