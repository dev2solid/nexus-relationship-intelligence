# Nexus · Relationship intelligence

A browser-based engineering portfolio project. Explore a fictional professional network, compare introduction routes, and trace each result back to the evidence record that supports it.

## Try the portfolio walkthrough

1. Open **Introduction Finder**. The default example asks how Maya Renn might reach Jules Moreno.
2. Compare **Fewest steps** with **Strongest evidence**. The short route has two inferred links. The stronger route has three confirmed links.
3. Open a link in **Evidence trail** to see its source, relationship type, and scoring factors.
4. Turn on **Confirmed links only**, or select Idra Lane as the target to try a case with no path.
5. In **Data Review**, compare the near-name match with the conflicting exact-name record. Approve a candidate, inspect the linked source on their profile, then reverse the decision.
6. Look up **Sofia Navarro** in **People**, then open her profile and choose **Explore network** to see the Meridian Metrics link to Maya.

## Run locally

Requires Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

Run `npm run standalone` after building to produce `dist/nexus-demo.html`, a single-file demo that opens locally in a browser.

The seed generator recreates the 1,250 people, 200 organizations and 6,250 relationships using fixed inputs.

```sh
npm run generate
```

## Architecture

```mermaid
flowchart LR
  fixtures["Seeded JSON"] --> schema["Validated entities"]
  intake["Local CSV or JSON"] --> review["Identity review"]
  review --> evidence["Approved source links"]
  evidence --> profile["Person profile"]
  schema --> graph["Person adjacency index"]
  schema --> profile
  graph --> routes["BFS and weighted Dijkstra"]
  routes --> ui["Introduction Finder and evidence trail"]
  schema --> analyst["Local query interpreter"]
  routes --> analyst
```

```mermaid
erDiagram
  PERSON ||--o{ AFFILIATION : holds
  ORGANIZATION ||--o{ AFFILIATION : hosts
  PERSON ||--o{ RELATIONSHIP : participates
  RELATIONSHIP ||--|| EVIDENCE : cites
  PERSON ||--o{ REVIEWED_RECORD : links
```

The graph compares hop count with the product of relationship evidence scores. The weighted solver converts each link score to a positive cost with a negative logarithm. Per-link scores use relationship type, overlap, recency and evidence status. A combined score ranks synthetic evidence. It carries no statistical calibration.

The analysis modules are independent of React. Cytoscape renders the network, Recharts renders computed industry counts, Zod validates inputs, and Vitest exercises the core algorithms and failure cases. The local analyst maps supported phrases to deterministic functions. Integration lookups use synthetic adapters.

For a GitHub Pages deployment, enable **GitHub Actions** as the Pages source and run **Deploy Nexus to Pages**. The workflow tests and builds the project before uploading the static site. Relative assets and hash navigation support deployment under a repository path.

[Technical case study](docs/CASE_STUDY.md)
