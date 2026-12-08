import { describe, expect, test } from "vitest";
import { alternatives, draftAnalysis, evidenceScore, findPath, getNeighborhood, graph, identityCandidates, ingest, searchPeople } from "./engine";
import { data, datasetSchema, demoIds } from "./model";

describe("seeded records", () => {
  test("has the expected coverage and valid normalized identifiers", () => {
    expect([data.people.length, data.orgs.length, data.edges.length]).toEqual([1250,200,6250]);
    expect(data.orgs.filter(org=>org.kind==="University")).toHaveLength(50);
    expect(datasetSchema.safeParse({...data,edges:[{...data.edges[0],b:"missing"}]}).success).toBe(false);
    expect(new Set(data.edges.map(edge=>[edge.a,edge.b].sort().join("|"))).size).toBe(data.edges.length);
    expect(new Set(data.people.map(person=>person.name)).size).toBe(data.people.length);
    expect(data.people.slice(1000).every(person=>graph.has(person.id))).toBe(true);
  });
});

describe("network neighborhoods", () => {
  test("shows links between people on the outer hop and applies filters to those links", () => {
    const direct = getNeighborhood(demoIds.origin, 1);
    const expanded = getNeighborhood(demoIds.origin, 2);
    expect(expanded.nodes.length).toBeGreaterThan(direct.nodes.length);
    expect(expanded.edges.some(edge => expanded.depth.get(edge.a) === 2 && expanded.depth.get(edge.b) === 2)).toBe(true);
    const filtered = getNeighborhood(demoIds.origin, 2, { verifiedOnly: true, kinds: ["colleague"], since: 2025 });
    expect(filtered.edges.length).toBeGreaterThan(0);
    expect(filtered.edges.every(edge => edge.evidence === "confirmed" && edge.kind === "colleague" && edge.lastYear >= 2025)).toBe(true);
    expect(getNeighborhood(demoIds.origin, 2, {}, 3)).toMatchObject({ limited: true, nodes: direct.nodes.slice(0, 3) });
  });
});
describe("introduction paths", () => {
  test("BFS finds two steps and Dijkstra finds a better three-step route", () => {
    const shortest=findPath(demoIds.origin,demoIds.target,"shortest")!;
    const weighted=findPath(demoIds.origin,demoIds.target,"weighted")!;
    expect(shortest.nodes).toEqual(["p-0000","p-0001","p-0003"]);
    expect(weighted.nodes).toEqual(["p-0000","p-0002","p-0004","p-0003"]);
    expect(weighted.quality).toBeGreaterThan(shortest.quality);
    expect(weighted.quality).toBeCloseTo(weighted.edges.reduce((score,edge)=>score*evidenceScore(edge).value,1));
    expect(alternatives(demoIds.origin,demoIds.target,weighted,{}).length).toBeGreaterThan(0);
  });
  test("respects filters, bounds, and absent routes", () => {
    expect(findPath(demoIds.origin,demoIds.target,"shortest",{verifiedOnly:true})?.edges).toHaveLength(3);
    expect(findPath(demoIds.origin,demoIds.target,"weighted",{maxHops:2,verifiedOnly:true})).toBeNull();
    expect(findPath(demoIds.origin,demoIds.target,"weighted",{since:2026})).toBeNull();
    expect(findPath(demoIds.origin,demoIds.isolated,"shortest")).toBeNull();
    expect(findPath(demoIds.origin,demoIds.origin,"weighted")?.edges).toHaveLength(0);
  });
});
describe("search and data review", () => {
  test("ranks a canonical name and recovers a typo", () => {
    expect(searchPeople("Maya Renn")[0].id).toBe(demoIds.origin);
    expect(searchPeople("Maya Ren",{city:"Atlanta"})[0].id).toBe(demoIds.origin);
    expect(searchPeople("Maya Renn",{city:"Boston"})).toHaveLength(0);
  });
  test("finds additional profiles and connects them to the original example", () => {
    const [sofia] = searchPeople("Sofia Navarro", { city: "Atlanta" });
    expect(sofia?.name).toBe("Sofia Navarro");
    expect(searchPeople("Cedric Diallo")[0]?.name).toBe("Cédric Diallo");
    expect(findPath(demoIds.origin, sofia.id, "shortest", { verifiedOnly: true })?.edges).toHaveLength(1);
  });
  test("shows conflicting affiliation even for an exact name", () => {
    const strong=identityCandidates(data.imports[0])[0];
    const conflict=identityCandidates(data.imports[1])[0];
    expect(strong.person.id).toBe(conflict.person.id);
    expect(strong.score).toBeGreaterThan(80);
    expect(conflict.score).toBeLessThan(40);
  });
  test("accepts quoted CSV and reports malformed input", () => {
    const csv='name,title,organization,city\nMaya Ren,"VP, Strategy",Meridian Metrics,Atlanta\n,Associate,Field Systems,Boston';
    const result=ingest(csv,false);
    expect(result.records[0].title).toBe("VP, Strategy");
    expect(result.errors).toEqual(["Row 2: name is missing or invalid"]);
    expect(()=>ingest('name,title\n"unterminated',false)).toThrow(/unclosed/);
    expect(()=>ingest('{}',true)).toThrow(/Import 1/);
  });
  test("returns record-backed analyst responses and explains unsupported questions", () => {
    const result=draftAnalysis("Find a path between Maya Renn and Jules Moreno");
    expect(result.tool).toBe("findIntroductionPaths");
    expect(result.ids).toHaveLength(4);
    expect(result.path).toHaveLength(3);
    expect(draftAnalysis("Find a path from Jules Moreno to Maya Renn").ids[0]).toBe(demoIds.target);
    expect(draftAnalysis("Which companies are the most connected?").path).toHaveLength(5);
    expect(draftAnalysis("Forecast the weather").tool).toBe("Unsupported intent");
  });
});
