import { useId, useMemo, useState } from "react";
import { alternatives, entityName, evidenceScore, findPath, getNeighborhood, graph, type Route } from "./engine";
import { demoIds, edgeNames, orgName, persons, type Edge } from "./model";
import { Avatar, Badge, Empty, PageHead, PersonBadge, PersonPicker } from "./ui";
import { Network } from "./Network";

const percent = (score: number) => Math.round(score * 100);
const connectionCount = (count: number) => count + (count === 1 ? " connection" : " connections");

function RouteOption({ title, route, active, onClick }: { title: string; route: Route; active: boolean; onClick: () => void }) {
  return <button type="button" className={"route-option " + (active ? "active" : "")} onClick={onClick} aria-pressed={active}>
    <span className="route-heading"><span className="route-mark" aria-hidden="true">⤳</span><strong>{title}</strong>{active && <span className="route-check" aria-hidden="true">✓</span>}</span>
    <span className="route-details"><span>{connectionCount(route.edges.length)}</span><span><strong>{percent(route.quality)}</strong> / 100</span></span>
    <span className="route-meter"><span style={{ width: percent(route.quality) + "%" }} /></span>
  </button>;
}

function Evidence({ edge, left, right }: { edge: Edge; left: string; right: string }) {
  const score = evidenceScore(edge);
  return <details className="evidence-card">
    <summary><span><strong>{entityName(left)} → {entityName(right)}</strong><small>{edgeNames[edge.kind]} · {edge.lastYear}</small></span><Badge tone={edge.evidence === "confirmed" ? "mint" : "amber"}>{edge.evidence}</Badge></summary>
    <p>{edge.detail}</p>
    <dl className="evidence-points">{Object.entries(score).filter(([factor]) => factor !== "value").map(([factor, value]) => <div key={factor}><dt>{factor}</dt><dd>{Math.round(value * 100)} points</dd></div>)}</dl>
  </details>;
}

export function Introduction({ goPerson, initialConfirmed = false }: { goPerson: (id: string) => void; initialConfirmed?: boolean }) {
  const [from, setFrom] = useState<string>(demoIds.origin);
  const [target, setTarget] = useState<string>(demoIds.target);
  const [mode, setMode] = useState("weighted");
  const [confirmed, setConfirmed] = useState(initialConfirmed);
  const [hops, setHops] = useState(6);
  const [selected, setSelected] = useState<string | null>(null);
  const routes = useMemo(() => {
    const options = { verifiedOnly: confirmed, maxHops: hops };
    const weighted = findPath(from, target, "weighted", options);
    const shortest = findPath(from, target, "shortest", options);
    return { weighted, shortest, alternatives: alternatives(from, target, weighted, options) };
  }, [from, target, confirmed, hops]);
  const alternative = mode.startsWith("alternative-") ? routes.alternatives[Number(mode.split("-")[1])] : undefined;
  const sameAsShortest = alternative?.nodes.join("|") === routes.shortest?.nodes.join("|");
  const activeMode = mode === "shortest" || (alternative && !sameAsShortest) ? mode : "weighted";
  const route = activeMode === "shortest" ? routes.shortest : activeMode === "weighted" ? routes.weighted : alternative;
  const geometry = useMemo(() => {
    const nodes = [...new Set([from, target, ...(routes.weighted?.nodes ?? []), ...(routes.shortest?.nodes ?? []), ...(route?.nodes ?? []), ...(graph.get(from) ?? []).slice(0,4).map(link=>link.to)])];
    const edges = new Map<string, Edge>();
    for (const id of nodes) for (const {to, edge} of graph.get(id) ?? []) if (nodes.includes(to) && (!confirmed || edge.evidence === "confirmed")) edges.set(edge.id, edge);
    return { nodes, edges: [...edges.values()] };
  }, [from, target, routes, route, confirmed]);
  const person = selected ? persons.get(selected) : null;
  return <>
    <PageHead section="NETWORK INTELLIGENCE" title="Introduction Finder" text="Trace a route between two people and inspect the evidence behind each connection."
      actions={<button type="button" className="button" onClick={() => { setFrom(demoIds.origin); setTarget(demoIds.target); setMode("weighted"); setConfirmed(false); setHops(6); setSelected(null); }}>Reset example</button>} />
    <div className="panel endpoint-bar">
      <PersonPicker label="Starting from" id={from} onSelect={id => { setFrom(id); setSelected(null); }} />
      <button className="swap button" type="button" aria-label="Swap starting and target people" onClick={() => { setFrom(target); setTarget(from); setSelected(null); }}>⇄</button>
      <PersonPicker label="Intro target" id={target} onSelect={id => { setTarget(id); setSelected(null); }} />
      <div className="search-scope"><label>Connection limit<select value={hops} onChange={event => setHops(Number(event.target.value))}>{[2,3,4,5,6].map(value => <option key={value} value={value}>{value} connections</option>)}</select></label></div>
    </div>
    <div className="intelligence-grid">
      <section className="panel graph-panel">
        <header className="panel-heading"><div><h2>Relationship map</h2><p>Select a person to inspect their profile.</p></div><Badge><i className="dot mint-dot" /> {geometry.nodes.length} people</Badge></header>
        <Network nodes={geometry.nodes} edges={geometry.edges} route={route} origin={from} target={target} onInspect={setSelected} />
        <div className="graph-legend"><span><i className="dot mint-dot" /> Active route</span><span><i className="line-mark" /> Confirmed</span><span><i className="line-mark dashed" /> Inferred</span></div>
      </section>
      <aside className="panel route-panel">
        <header className="panel-heading compact"><div><h2>Introduction routes</h2><p>Ranked by the available evidence.</p></div></header>
        <div className="route-body">
          <label className="checkbox"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> Confirmed links only</label>
          {from === target ? <Empty title="Same person selected" text="Choose two different profiles to find an introduction." />
            : routes.weighted && routes.shortest ? <>
              <RouteOption title="Strongest evidence" route={routes.weighted} active={activeMode === "weighted"} onClick={() => setMode("weighted")} />
              <RouteOption title="Fewest steps" route={routes.shortest} active={activeMode === "shortest"} onClick={() => setMode("shortest")} />
              {routes.alternatives.filter(a => a.nodes.join("|") !== routes.shortest?.nodes.join("|")).map(alt =>
                <RouteOption key={alt.nodes.join("|")} title="Alternative route" route={alt} active={route === alt} onClick={() => setMode("alternative-" + routes.alternatives.indexOf(alt))} />)}
            </> : <Empty title="No route in this network" text="Try another person, a larger connection limit, or allow inferred links." />}
          <details className="method"><summary>How scoring works</summary><p>Each link earns points for its type, duration, recency, and evidence status. The route score multiplies the link scores. It ranks records in this demo dataset.</p></details>
        </div>
      </aside>
    </div>
    <section className="panel trail">
      <header className="panel-heading"><div><h2>{person ? person.name : "Evidence trail"}</h2><p>{person ? person.title + " · " + orgName(person.orgId) : "Inspect each handoff on the selected route."}</p></div>
        {person ? <div className="head-actions"><button type="button" className="button" onClick={() => goPerson(person.id)}>Open profile ↗</button><button type="button" className="button" onClick={() => setSelected(null)}>Show route</button></div> : route && <Badge tone="mint">{connectionCount(route.edges.length)}</Badge>}</header>
      {person ? <div className="trail-body"><PersonBadge id={person.id} onClick={goPerson} /></div> : route?.edges.length ? <div className="trail-body evidence-grid">
        {route.edges.map((edge, i) => <Evidence key={edge.id} edge={edge} left={route.nodes[i]} right={route.nodes[i+1]} />)}
      </div> : <Empty title="No evidence trail" text="Evidence will appear when a route is available." />}
    </section>
  </>;
}

export function Explorer({ initial, theme, goPerson }: { initial: string; theme: "light" | "dark"; goPerson: (id: string) => void }) {
  const [origin, setOrigin] = useState(initial);
  const [inspected, setInspected] = useState(initial);
  const [confirmed, setConfirmed] = useState(false);
  const [degree, setDegree] = useState(2);
  const [kind, setKind] = useState("");
  const [since, setSince] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();
  const geometry = useMemo(() => getNeighborhood(origin, degree, {
    verifiedOnly: confirmed, kinds: kind ? [kind] : undefined, since,
  }), [origin, degree, confirmed, kind, since]);
  const selectedId = geometry.depth.has(inspected) ? inspected : origin;
  const selected = persons.get(selectedId);
  const selectedEdges = geometry.edges.filter(edge => edge.a === selectedId || edge.b === selectedId);
  const filterCount = Number(confirmed) + Number(Boolean(kind)) + Number(Boolean(since));

  function center(id: string) {
    setOrigin(id);
    setInspected(id);
  }

  return <>
    <PageHead title="Relationship Explorer" />
    <div className="panel explorer-workspace">
      <div className="explorer-toolbar">
        <PersonPicker label="Center on" id={origin} onSelect={center} />
        <div className="explorer-depth"><span>Depth</span><div className="depth-segments" role="group" aria-label="Network depth">
          {[1, 2].map(hops => <button type="button" key={hops} aria-pressed={degree === hops} onClick={() => setDegree(hops)}>{hops} {hops === 1 ? "hop" : "hops"}</button>)}
        </div></div>
        <button type="button" className="button explorer-filter-button" aria-expanded={filtersOpen} aria-controls={filtersId} onClick={() => setFiltersOpen(open => !open)}>
          <span className="filter-icon" aria-hidden="true"><i/><i/><i/></span> Filters {filterCount > 0 && <span className="filter-count">{filterCount}</span>}
        </button>
      </div>
      <div className="explorer-filter-row" id={filtersId} hidden={!filtersOpen}>
        <label>Relationship<select value={kind} onChange={e => setKind(e.target.value)}><option value="">All relationships</option>{Object.entries(edgeNames).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></label>
        <label>Last observed<select value={since} onChange={e => setSince(Number(e.target.value))}><option value={0}>Any year</option><option value={2022}>2022 onward</option><option value={2025}>2025 onward</option></select></label>
        <label className="checkbox"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> Confirmed links only</label>
        <button className="button" type="button" disabled={!filterCount} onClick={() => { setKind(""); setSince(0); setConfirmed(false); }}>Clear filters</button>
      </div>
      <div className="explorer-layout">
        <section className="explorer-map" aria-label="Network neighborhood">
          <header className="explorer-map-heading"><h2>Network neighborhood</h2><p role="status">{geometry.nodes.length} {geometry.nodes.length === 1 ? "person" : "people"} · {geometry.edges.length} {geometry.edges.length === 1 ? "link" : "links"}{geometry.limited && " · capped at 30 people"}</p></header>
          <Network nodes={geometry.nodes} edges={geometry.edges} origin={origin} depths={geometry.depth} selected={selectedId} theme={theme} onInspect={setInspected} />
          {geometry.edges.length === 0 && <div className="explorer-map-empty"><Empty title="No links in this view" text={filterCount ? "Clear filters to see more connections." : "Choose another person to explore their network."} /></div>}
          <div className="graph-legend explorer-legend"><span><i className="focus-mark" /> Center person</span><span><i className="line-mark" /> Confirmed</span><span><i className="line-mark dashed" /> Inferred</span></div>
        </section>
        <aside className="explorer-inspector" aria-label="Person inspector">
          <label>Inspect person<select value={selectedId} onChange={event => setInspected(event.target.value)}>{geometry.nodes.map(id => <option key={id} value={id}>{entityName(id)}</option>)}</select></label>
          {selected && <>
            <div className="inspector-person"><Avatar person={selected} /><div><h3>{selected.name}</h3><p>{selected.title} · {orgName(selected.orgId)}</p></div></div>
            <div className="inspector-actions"><button type="button" className="button" onClick={() => goPerson(selected.id)}>Open profile ↗</button>{selectedId !== origin && <button type="button" className="button" onClick={() => center(selectedId)}>Center here</button>}</div>
            <div className="inspector-evidence"><h3>Visible connections <span>{selectedEdges.length}</span></h3>
              {selectedEdges.length ? selectedEdges.map(edge => <Evidence key={edge.id} edge={edge} left={selectedId} right={edge.a === selectedId ? edge.b : edge.a} />)
                : <p>No connections for this person in the current view.</p>}
            </div>
          </>}
        </aside>
      </div>
    </div>
  </>;
}
