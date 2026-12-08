import { data, edgeNames, importSchema, organizations, orgName, persons, type Edge, type Intake, type Person } from "./model";

type Link = { to: string; edge: Edge };
export type Route = { nodes: string[]; edges: Edge[]; quality: number };
export type PathOptions = { verifiedOnly?: boolean; maxHops?: number; excluded?: Set<string>; kinds?: string[]; since?: number };

export function indexGraph(edges: Edge[]) {
  const graph = new Map<string, Link[]>();
  for (const edge of edges) {
    for (const [from, to] of [[edge.a, edge.b], [edge.b, edge.a]]) {
      const list = graph.get(from) ?? [];
      list.push({ to, edge });
      graph.set(from, list);
    }
  }
  return graph;
}
export const graph = indexGraph(data.edges);

function matchesEdge(edge: Edge, options: PathOptions) {
  return (!options.verifiedOnly || edge.evidence === "confirmed")
    && !options.excluded?.has(edge.id)
    && (!options.kinds?.length || options.kinds.includes(edge.kind))
    && (!options.since || edge.lastYear >= options.since);
}

export function getNeighborhood(origin: string, maxHops: number, options: PathOptions = {}, limit = 30) {
  const depth = new Map([[origin, 0]]);
  const nodes = [origin];
  let limited = false;
  for (const id of nodes) {
    const level = depth.get(id)!;
    if (level >= maxHops) continue;
    for (const { to, edge } of graph.get(id) ?? []) {
      if (depth.has(to) || !matchesEdge(edge, options)) continue;
      if (nodes.length >= limit) { limited = true; continue; }
      depth.set(to, level + 1);
      nodes.push(to);
    }
  }

  const edges = new Map<string, Edge>();
  for (const id of nodes) {
    for (const { to, edge } of graph.get(id) ?? []) {
      if (depth.has(to) && matchesEdge(edge, options)) edges.set(edge.id, edge);
    }
  }
  return { nodes, depth, edges: [...edges.values()], limited };
}

export function rankOrganizations() {
  const counts = new Map<string, number>();
  for (const person of data.people) {
    counts.set(person.orgId, (counts.get(person.orgId) ?? 0) + (graph.get(person.id)?.length ?? 0));
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function evidenceScore(edge: Edge, asOf = data.asOf) {
  const type = { colleague: .26, board: .25, alumni: .15, advisor: .17 }[edge.kind];
  const duration = Math.min(edge.months, 48) / 48 * .22;
  const recency = Math.max(0, 1 - Math.max(0, asOf - edge.lastYear) / 12) * .18;
  const provenance = edge.evidence === "confirmed" ? .30 : .12;
  return { type, duration, recency, provenance, value: type + duration + recency + provenance };
}

function route(nodes: string[], edges: Edge[]): Route {
  return { nodes, edges, quality: edges.reduce((product, edge) => product * evidenceScore(edge).value, 1) };
}

type Entry = { id: string; cost: number; nodes: string[]; edges: Edge[] };

class MinHeap {
  private items: Entry[] = [];
  get length() { return this.items.length; }
  push(item: Entry) {
    let position = this.items.push(item) - 1;
    while (position > 0) {
      const parent = Math.floor((position - 1) / 2);
      if (this.items[parent].cost <= item.cost) break;
      this.items[position] = this.items[parent];
      position = parent;
    }
    this.items[position] = item;
  }
  pop(): Entry {
    const first = this.items[0];
    const last = this.items.pop()!;
    if (!this.items.length) return first;
    let i = 0;
    while (2 * i + 1 < this.items.length) {
      let child = 2 * i + 1;
      if (child + 1 < this.items.length && this.items[child + 1].cost < this.items[child].cost) child += 1;
      if (this.items[child].cost >= last.cost) break;
      this.items[i] = this.items[child];
      i = child;
    }
    this.items[i] = last;
    return first;
  }
}

export function findPath(start: string, end: string, mode: "shortest" | "weighted", options: PathOptions = {}, adjacency = graph): Route | null {
  if (start === end) return route([start], []);
  const maxHops = options.maxHops ?? 6;
  const source: Entry = { id: start, cost: 0, nodes: [start], edges: [] };
  const queue = [source];
  const heap = new MinHeap();
  const best = new Map<string, number>();
  const seen = new Set([start]);
  if (mode === "weighted") heap.push(source);
  for (let front = 0; mode === "shortest" ? front < queue.length : heap.length > 0; front += 1) {
    const current = mode === "shortest" ? queue[front] : heap.pop();
    if (mode === "weighted" && current.cost > (best.get(current.id + ":" + current.edges.length) ?? 0)) continue;
    if (current.id === end) return route(current.nodes, current.edges);
    if (current.edges.length >= maxHops) continue;
    for (const { to, edge } of adjacency.get(current.id) ?? []) {
      if (!matchesEdge(edge, options)) continue;
      if (mode === "shortest" && seen.has(to)) continue;
      const cost = current.cost - Math.log(evidenceScore(edge).value);
      const key = to + ":" + (current.edges.length + 1);
      if (mode === "weighted" && cost >= (best.get(key) ?? Infinity)) continue;
      const next = { id: to, cost, nodes: [...current.nodes, to], edges: [...current.edges, edge] };
      if (mode === "shortest") {
        seen.add(to);
        queue.push(next);
      } else {
        best.set(key, cost);
        heap.push(next);
      }
    }
  }
  return null;
}

export function alternatives(start: string, end: string, primary: Route | null, options: PathOptions) {
  const results = new Map<string, Route>();
  for (const edge of primary?.edges ?? []) {
    const alternate = findPath(start, end, "weighted", { ...options, excluded: new Set([edge.id]) });
    if (alternate) results.set(alternate.nodes.join("|"), alternate);
  }
  return [...results.values()].sort((a,b) => b.quality - a.quality).slice(0,3);
}

const normalize = (text: string) => text.toLowerCase().normalize("NFKD").replace(/\p{Diacritic}/gu, "").replace(/[^\p{L}\p{N} ]/gu, " ").trim();
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_,i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j-1] + 1, row[j-1] + Number(a[i-1] !== b[j-1]));
    row = next;
  }
  return row[b.length];
}
const directory = data.people.map(person => {
  const org = organizations.get(person.orgId);
  const heading = normalize(person.name);
  const fields = normalize([person.title, person.city, person.seniority, org?.name, org?.industry, ...person.history.map(h => orgName(h.orgId) + " " + h.title), ...person.education.map(e => orgName(e.orgId)), ...person.boards.map(orgName)].join(" "));
  return { person, heading, fields, words: (heading + " " + fields).split(/\s+/) };
});
export function searchPeople(query: string, filters: { industry?: string; city?: string; seniority?: string; verified?: boolean } = {}) {
  const phrase = normalize(query);
  const tokens = phrase.split(/\s+/).filter(Boolean);
  return directory.flatMap(({ person, heading, fields, words }) => {
    if ((filters.industry && organizations.get(person.orgId)?.industry !== filters.industry)
      || (filters.city && person.city !== filters.city)
      || (filters.seniority && person.seniority !== filters.seniority)
      || (filters.verified && !person.verified)) return [];
    let score = phrase && heading === phrase ? 24 : 0;
    for (const token of tokens) {
      if (heading.split(" ").some(word => word.startsWith(token))) score += 7;
      else if (fields.includes(token)) score += 3;
      else if (token.length >= 3 && words.some(word => Math.abs(word.length - token.length) <= 1 && distance(word, token) <= 1)) score += 1;
      else return [];
    }
    return [{ person, score }];
  }).sort((a,b) => b.score - a.score || a.person.id.localeCompare(b.person.id)).map(result => result.person);
}

export function identityCandidates(record: Intake, people: Person[] = data.people) {
  const name = normalize(record.name);
  return people.flatMap(person => {
    const other = normalize(person.name);
    const sameName = name === other;
    const near = !sameName && name.length >= 5 && distance(name, other) <= 1;
    if (!sameName && !near) return [];
    const org = normalize(record.organization);
    const company = [person.orgId, ...person.history.map(h => h.orgId)].some(id => normalize(orgName(id)) === org);
    const city = Boolean(record.city && normalize(record.city) === normalize(person.city));
    const role = normalize(record.title) === normalize(person.title);
    const factors = [
      { label: sameName ? "Exact name" : "Near name", points: sameName ? 42 : 33 },
      { label: company ? "Organization match" : "Different organization", points: company ? 36 : -22 },
      { label: city ? "Location match" : "Location unconfirmed", points: city ? 12 : 0 },
      { label: role ? "Role match" : "Role differs", points: role ? 10 : 0 },
    ];
    return [{ person, factors, score: Math.max(0, factors.reduce((sum, f) => sum + f.points, 0)) }];
  }).sort((a,b) => b.score - a.score || a.person.id.localeCompare(b.person.id)).slice(0,5);
}

function readCsv(source: string) {
  const rows: string[][] = [];
  let quoted = false, cell = "", row: string[] = [];
  for (let i = 0; i <= source.length; i++) {
    const ch = source[i] ?? "\n";
    if (ch === '"') {
      if (quoted && source[i+1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (ch === "," || ch === "\n")) {
      row.push(cell.trim()); cell = "";
      if (ch === "\n") { if (row.some(Boolean)) rows.push(row); row = []; }
    } else if (ch !== "\r" || quoted) cell += ch;
  }
  if (quoted) throw new Error("The CSV has an unclosed quoted field.");
  const [fields, ...rest] = rows;
  return rest.map(values => Object.fromEntries((fields ?? []).map((field, i) => [field.toLowerCase(), values[i] ?? ""])));
}
export function ingest(source: string, isJson: boolean) {
  const payload: unknown = isJson ? JSON.parse(source) : readCsv(source.replace(/^\uFEFF/, ""));
  if (!Array.isArray(payload) || !payload.length || payload.length > 1000) throw new Error("Import 1 to 1,000 records.");
  const records: Intake[] = [], errors: string[] = [];
  payload.forEach((candidate, i) => {
    const result = importSchema.safeParse(candidate && typeof candidate === "object" ? { id: "import-" + (i + 1), ...candidate } : candidate);
    if (result.success && !records.some(r=>r.id===result.data.id)) records.push(result.data);
    else errors.push("Row " + (i+1) + ": " + (result.success ? "duplicate ID" : (result.error.issues[0]?.path.join(".") || "record") + " is missing or invalid"));
  });
  return { records, errors };
}

export function draftAnalysis(query: string) {
  const lower = normalize(query);
  const selected = data.people.map(person => ({ person, position: lower.indexOf(normalize(person.name)) }))
    .filter(match => match.position >= 0).sort((a, b) => a.position - b.position).map(match => match.person);
  const org = data.orgs.find(item => lower.includes(normalize(item.name)));
  if (/most connected|highest connectivity/.test(lower) && /organization|compan/.test(lower)) {
    const ranked = rankOrganizations().slice(0, 5);
    return { tool: "rankOrganizations", input: "Relationship count by current organization",
      text: "Five organizations with the most professional connections.",
      ids: [], path: ranked.map(([id, count]) => orgName(id) + " · " + count + " connections") };
  }
  if (/intro|path|connect/.test(lower) && selected.length >= 2) {
    const [from, to] = selected;
    const result = findPath(from.id, to.id, "weighted");
    return { tool: "findIntroductionPaths", input: from.name + " → " + to.name,
      text: result ? "The highest-ranked route has " + result.edges.length + " connections." : "No route was found within six connections.",
      ids: result?.nodes ?? [], path: result?.edges.map(edge => edgeNames[edge.kind] + " · " + edge.evidence) ?? [] };
  }
  if (/worked together|shared|connection/.test(lower) && selected.length >= 1) {
    const links = (graph.get(selected[0].id) ?? []).filter(link => !/worked together/.test(lower) || link.edge.kind === "colleague");
    return { tool: "exploreRelationships", input: selected[0].name, text: links.length + " matching relationships.", ids: links.slice(0,8).map(link => link.to), path: links.slice(0,8).map(link => link.edge.detail) };
  }
  if (org && /decision maker|executive|leader/.test(lower)) {
    const matches = data.people.filter(p => p.orgId === org.id && p.seniority === "Executive");
    return { tool: "getOrganizationProfile", input: org.name, text: matches.length + " matching executives.", ids: matches.slice(0,8).map(p=>p.id), path: [] };
  }
  if (/executive|professional|people|search/.test(lower)) {
    const industry = [...new Set(data.orgs.map(item=>item.industry))].find(item => lower.includes(normalize(item)));
    if (industry) {
      const matches = searchPeople("", { industry, seniority: /executive/.test(lower) ? "Executive" : undefined });
      return { tool: "searchPeople", input: industry, text: matches.length + " matching profiles.", ids: matches.slice(0,8).map(p=>p.id), path: [] };
    }
  }
  return { tool: "Unsupported intent", input: query, text: "Try an introduction between two named profiles, executive search by industry, or relationships for a named person.", ids: [] as string[], path: [] as string[] };
}

export const entityName = (id: string) => persons.get(id)?.name ?? id;
