# Architecture and implementation notes

## The business problem

A directory can answer who works where. A relationship intelligence system also needs to show why a connection might be useful and what evidence supports it. This demonstration uses fictional professional records so a reviewer can inspect the complete workflow without access to a data provider.

## Visual design

The overview groups four linked metrics in one strip and shows how many confirmed and inferred relationships were last observed each year. Year filters update that chart from the same records that power the graph. Efferd Dashboard 7 inspired the compact charts and shared panel borders. The Nexus wordmark, warm color palette, and brass relationship map are original to this project. Instrument Serif and Manrope are bundled with their font licenses.

The built-in image generation tool created the overview artwork at `src/art/orbit.jpg` using this prompt.

> Use case: product-mockup. Create a horizontal 3:2 hero photograph for a luxury relationship intelligence dashboard. Photograph a real-feeling abstract kinetic sculpture in a dark museum display: three burnished champagne-brass elliptical orbital hoops intersect in three dimensions, carrying a few small smoky amber glass spheres and one polished dark garnet sphere, connected into a single precise physical object. Cropped close at the right edge with most of the sculpture in the right two thirds, and the left third fully dark near-black aubergine negative space. Directional tungsten highlights from above right, deep wine-brown velvet shadows, matte background, restrained high-end editorial design, film grain, strong depth of field with sharp foreground junctions. Warm ivory glints, aubergine-black and muted metallic bronze. Strong visible large forms scaled for a website banner. No typography, letters, markings, logos, diagrams, neon, gradients in neon hues, watermarks, or people.

## Normalized data model

People and organizations have stable IDs. A person links to dated employment, education and board affiliation records by organization ID. A relationship links two people and carries a type, evidence description, observation year, duration and evidence status. The visual explorer can focus on a local neighborhood, and the route engine follows person-to-person links.

The explorer starts at two hops and draws the eligible relationships among all visible people, including links within the outer hop. A force-directed layout follows the links and spreads them across the available canvas. Selecting a person highlights their incident links and opens the same evidence in a keyboard-accessible inspector.

## Route ranking

Breadth-first search uses a queue and visits each person at their earliest hop count. The weighted solver uses Dijkstra with `-log(linkStrength)` costs and a binary min-heap. A node and hop count together identify a weighted search state, which preserves the ability to honor a maximum hop count. Ranking maximizes the product of the link strengths. Returned paths have inspectable edges, and optional filters limit the evidence included. Alternative routes are explored by excluding individual edges of the strongest route.

The default fixture intentionally gives Maya Renn a two-step inferred route to Jules Moreno and a three-step confirmed route with better evidence. An isolated fixture checks the empty state.

## Identity review

Input records are parsed locally and validated. The candidate scorer combines name similarity with organization, location and job title evidence. A same-name record at a different employer gets a conflict penalty. Approval links the source record to a canonical ID and keeps the original inputs visible and reversible. Browser storage saves review decisions and their provenance.

## Deployment and trade-offs

A frontend-only app keeps the demo inexpensive to distribute and lets a reviewer exercise the real search and graph algorithms. Static fixtures avoid dependence on provider access. Local adapter and analyst interfaces illustrate possible integration contracts.

For production, a shared canonical store would need source lineage, transactional revision history, data access controls and independent evaluation of entity matches. Larger graphs would benefit from indexed neighborhoods and server-side traversal. Integrating a model would require tool-call validation, evidence citation checks, and measurements against recorded test cases.
