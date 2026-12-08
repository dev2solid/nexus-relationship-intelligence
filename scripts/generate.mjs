import { mkdir, writeFile } from "node:fs/promises";

const industries = ["Software", "Financial services", "Healthcare", "Energy", "Manufacturing", "Education"];
const places = ["Atlanta", "Chicago", "Austin", "Boston", "Seattle", "New York"];
const labels = ["Meridian Metrics", "Porchline Ventures", "Vale North Labs", "Junction Field Systems", "Blue Finch Research", "Morrow Grove Institute"];
const roots = ["Alder", "Amber", "Atlas", "Beacon", "Birch", "Clearfield", "Crest", "Dovetail", "Eastbank", "Elm", "Fairway", "Fern", "Fieldstone", "Harbor", "Juniper", "Kestrel", "Linden", "Maple", "Northbank", "Oak", "Palisade", "Quarry", "Ridge", "Silver", "Threefold"];
const endings = ["Works", "Partners", "Systems", "Research", "Collective", "Ventures"];
const first = ["Adrian", "Amina", "Anika", "Ari", "Avery", "Bea", "Cam", "Clara", "Dara", "Dev", "Elian", "Emery", "Esme", "Finn", "Greta", "Hana", "Inez", "Jai", "Jalen", "Jin", "Kaya", "Leah", "Lina", "Luca", "Mara", "Mateo", "Mika", "Nina", "Noor", "Omar", "Pia", "Quinn", "Rafi", "Ren", "Rhea", "Samir", "Sana", "Tara", "Tess", "Wren"];
const last = ["Acosta", "Anwar", "Bains", "Bell", "Carden", "Choi", "Dey", "Duarte", "Elliot", "Farah", "Gale", "Ibarra", "Ito", "Kaur", "Liang", "Lin", "Miller", "Nadir", "Nash", "Nwosu", "Okafor", "Osman", "Patel", "Quill", "Reyes", "Santos", "Sethi", "Song", "Torres", "Vega"];
const roles = ["Managing Director", "VP, Strategy", "Director, Partnerships", "Chief Operating Officer", "Research Lead", "Head of Investments", "Founder", "Principal"];
const originalPeopleCount = 1000;
const originalEdgeCount = 5000;
const expansionCount = 250;
const expansionEdgeCount = 1250;
const code = (prefix, i) => prefix + "-" + String(i).padStart(4, "0");
let seed = 76213;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
const orgs = Array.from({ length: 200 }, (_, i) => ({
  id: code("o", i),
  name: i < 150 ? labels[i] ?? roots[i % roots.length] + " " + endings[Math.floor(i / roots.length)]
    : roots[(i - 150) % roots.length] + (i < 175 ? " School of Management" : " Technical University"),
  kind: i >= 150 ? "University" : i === 1 || i % 11 === 10 ? "Investor" : "Company",
  industry: i >= 150 ? "Education" : industries[i % industries.length],
  city: places[i % places.length],
}));
const anchors = [
  ["Maya Renn", "VP, Strategic Partnerships", 0, "Atlanta"],
  ["Tariq Ellis", "Managing Partner", 1, "Chicago"],
  ["Elena Vale", "Chief Operating Officer", 2, "Austin"],
  ["Jules Moreno", "Chief Executive Officer", 3, "Boston"],
  ["Nico Park", "Board Director", 4, "Seattle"],
  ["Idra Lane", "Research Director", 5, "New York"],
  ["Robin Morrow", "Product Director", 2, "Austin"],
];
const people = Array.from({ length: originalPeopleCount }, (_, i) => {
  const group = Math.floor((i - 7) / 23);
  const anchor = anchors[i];
  const seniority = i % 3 === 0 ? "Executive" : i % 3 === 1 ? "Director" : "Lead";
  const org = anchor ? anchor[2] : 6 + (i * 7) % 144;
  const prior = anchor ? [7, 8, 7, 9, 9, 11, 7][i] : 12 + group;
  const from = 2020 + Math.floor(random() * 5);
  const university = 150 + (anchor ? (i === 1 || i === 3 ? 2 : i) : group % 50);
  return {
    id: code("p", i),
    name: anchor?.[0] ?? first[i % first.length] + " " + last[Math.floor(i / first.length)],
    title: anchor?.[1] ?? roles[i % roles.length],
    orgId: code("o", org),
    city: anchor?.[3] ?? places[(i + group) % places.length],
    seniority: anchor ? "Executive" : seniority,
    verified: i < 7 || i % 6 !== 0,
    education: [{ orgId: code("o", university), degree: i % 2 === 0 ? "MBA" : "BS", year: 2006 + i % 14 }],
    history: [
      { orgId: code("o", org), title: anchor?.[1] ?? roles[i % roles.length], from, to: null },
      { orgId: code("o", prior), title: i < 7 ? "Program Leadership" : "Operations & Research", from: 2015 + i % 3, to: from - 1 },
    ],
    boards: i === 2 || i === 4 ? [code("o", 5)] : i > 6 && i % 6 === 0 ? [code("o", 25 + group)] : [],
    provenance: "Seeded synthetic professional record",
  };
});
const edges = [];
const present = new Set();
function add(a, b, kind, evidence, months, lastYear, detail) {
  const key = [a,b].sort((x,y)=>x-y).join(":");
  if (a === b || present.has(key)) return;
  present.add(key);
  edges.push({ id: code("r",edges.length), a: code("p",a), b: code("p",b), kind, evidence, months, lastYear, detail });
}
add(0, 1, "advisor", "inferred", 6, 2020, "Synthetic advisory roster names both people during the same engagement. Direct contact is unverified.");
add(1, 3, "alumni", "inferred", 12, 2018, "Both profiles list the same fictional business school. The records do not establish contact.");
add(0, 2, "colleague", "confirmed", 42, 2025, "A synthetic project record documents a multiyear operating partnership.");
add(2, 4, "board", "confirmed", 36, 2025, "The fictional Morrow Grove board roster records a shared committee assignment.");
add(4, 3, "colleague", "confirmed", 35, 2025, "A synthetic project handover identifies both executives as named collaborators.");
add(0, 6, "colleague", "confirmed", 10, 2023, "A synthetic operating plan lists a shared program assignment.");
add(6, 4, "advisor", "inferred", 9, 2021, "The fictional advisory records overlap. Direct contact is unverified.");
add(2, 6, "board", "inferred", 6, 2022, "The synthetic committee records identify a shared sponsor.");
for (let gap = 1; gap <= 5; gap++) {
  for (let i = 7; i < originalPeopleCount; i++) {
    const start = 7 + Math.floor((i - 7) / 23) * 23;
    const size = Math.min(23, originalPeopleCount - start);
    const j = start + (i - start + gap) % size;
    const inferred = (i + gap) % 3 === 0;
    add(i, j, inferred ? "alumni" : "colleague", inferred ? "inferred" : "confirmed",
      inferred ? 0 : 10 + Math.floor(random() * 31), 2018 + i % 8,
      inferred ? "The synthetic cohort records show a shared institution." : "A seeded synthetic project record links these colleagues.");
  }
}
for (let i = 7; edges.length < originalEdgeCount; i++) {
  const start = 7 + Math.floor((i - 7) / 23) * 23;
  const size = Math.min(23, originalPeopleCount - start);
  const j = start + (i - start + 6) % size;
  add(i, j, "advisor", "confirmed", 12, 2024, "A seeded synthetic advisory roster records a shared engagement.");
}

const expandedFirst = ["Abena", "Adil", "Alejandra", "Alina", "Ansel", "Arielle", "Bassem", "Camila", "Cédric", "Chiara", "Dalia", "Danilo", "Duy", "Eleni", "Farah", "Hadley", "Imani", "Inês", "Ismael", "Keiko", "Laila", "Lian", "Lucía", "Mariam", "Meera", "Nadia", "Nell", "Paloma", "Reina", "Saskia", "Silas", "Yara"];
const expandedLast = ["Abebe", "Alves", "Amini", "Arroyo", "Bello", "Ben-Ami", "Cardoso", "Chen", "Diallo", "Dinh", "Dlamini", "Ferreira", "Flores", "Haddad", "Hoshino", "Hwang", "Khan", "Mensah", "Mitsui", "Naidoo", "Neves", "Núñez", "Ochoa", "Qureshi", "Rahman", "Rivera", "Romero", "Salgado", "Tran", "Valdés", "Yilmaz", "Zaman"];
const expandedCities = [...places, "Philadelphia", "Dallas", "Oakland", "Baltimore", "Denver", "Charlotte"];
const expandedRoles = [
  ["VP, Business Development", "Executive"], ["Director, Product", "Director"],
  ["Partnerships Lead", "Lead"], ["Chief Financial Officer", "Executive"],
  ["Director, Research Operations", "Director"], ["Investment Associate", "Associate"],
  ["Data & Analytics Lead", "Lead"], ["Program Manager", "Manager"],
  ["Portfolio Operations Director", "Director"], ["Strategy Analyst", "Associate"],
];
const expandedAnchors = [
  { name: "Sofia Navarro", title: "Partnerships Lead", seniority: "Lead", org: 0, city: "Atlanta" },
  { name: "Miles Bennett", title: "Portfolio Operations Director", seniority: "Director", org: 1, city: "Chicago", board: 5 },
  { name: "Amara Okeke", title: "Board Director", seniority: "Director", org: 4, city: "Seattle", board: 5 },
  { name: "Leena Das", title: "Chief Financial Officer", seniority: "Executive", org: 3, city: "Boston" },
  { name: "Theo Baptiste", title: "Data & Analytics Lead", seniority: "Lead", org: 2, city: "Austin" },
  { name: "Jada Stevenson", title: "Director, Research Operations", seniority: "Director", org: 5, city: "Philadelphia" },
];

for (let index = 0; index < expansionCount; index++) {
  const anchor = expandedAnchors[index];
  const firstIndex = index % expandedFirst.length;
  const lastIndex = (Math.floor(index / expandedFirst.length) + 5 * firstIndex) % expandedLast.length;
  const name = anchor?.name ?? expandedFirst[firstIndex] + " " + expandedLast[lastIndex];
  const [title, seniority] = anchor ? [anchor.title, anchor.seniority] : expandedRoles[Math.floor(random() * expandedRoles.length)];
  const org = anchor?.org ?? 6 + Math.floor(random() * 144);
  const prior = 12 + index % 16;
  const startYear = 2021 + Math.floor(random() * 5);
  people.push({
    id: code("p", originalPeopleCount + index),
    name, title, seniority,
    orgId: code("o", org),
    city: anchor?.city ?? expandedCities[Math.floor(random() * expandedCities.length)],
    verified: Boolean(anchor) || index % 7 !== 0,
    education: [{ orgId: code("o", 150 + index % 50), degree: index % 3 === 0 ? "MBA" : "BS", year: 2008 + index % 14 }],
    history: [
      { orgId: code("o", org), title, from: startYear, to: null },
      { orgId: code("o", prior === org ? 28 : prior), title: "Strategy & Operations", from: 2016 + index % 4, to: startYear - 1 },
    ],
    boards: anchor?.board ? [code("o", anchor.board)] : [],
    provenance: "Seeded synthetic professional record",
  });
}

const [sofia, miles, amara, leena, theo, jada] = expandedAnchors.map((_, index) => originalPeopleCount + index);
add(0, sofia, "colleague", "confirmed", 30, 2026, "A fictional Meridian Metrics project brief names Maya and Sofia as leads on the same partnership.");
add(sofia, miles, "colleague", "confirmed", 16, 2025, "Synthetic project notes from the Meridian Metrics and Porchline Ventures pilot name Sofia and Miles as collaborators.");
add(miles, amara, "board", "confirmed", 24, 2025, "The fictional Morrow Grove Institute board roster lists Miles and Amara on the same committee.");
add(amara, leena, "advisor", "inferred", 8, 2024, "A fictional advisory program includes both profiles. The roster does not establish direct contact.");
add(2, theo, "colleague", "confirmed", 20, 2025, "A fictional Vale North Labs launch plan lists Elena and Theo on the same analytics project.");
add(theo, jada, "colleague", "confirmed", 12, 2024, "A synthetic research work plan names Theo and Jada as project collaborators.");
for (const gap of [1, 3, 7, 19, 47]) {
  for (let index = 0; index < expansionCount && edges.length < originalEdgeCount + expansionEdgeCount; index++) {
    const a = originalPeopleCount + index;
    const b = originalPeopleCount + (index + gap) % expansionCount;
    const inferred = (index + gap) % 4 === 0;
    add(a, b, inferred ? "advisor" : "colleague", inferred ? "inferred" : "confirmed",
      inferred ? 6 : 12 + Math.floor(random() * 24), 2020 + index % 7,
      inferred ? "A fictional advisory roster lists both people. Direct contact is unverified."
        : "A synthetic project record lists both people as collaborators.");
  }
}

const imports = [
  { id: "sample-a", name: "Maya Ren", title: "VP, Strategic Partnerships", organization: "Meridian Metrics", city: "Atlanta", source: "Demo directory" },
  { id: "sample-b", name: "Maya Renn", title: "Associate", organization: "Junction Field Systems", city: "Boston", source: "Conflicting sample" },
  { id: "sample-c", name: "Elena Vale", title: "Chief Operating Officer", organization: "Vale North Labs", city: "Austin", source: "Demo event roster" },
];
const dataDir = new URL("../src/data/", import.meta.url);
await mkdir(dataDir, { recursive: true });
await writeFile(new URL("demo.json", dataDir), JSON.stringify({ asOf: 2026, people, orgs, edges, imports }) + "\n");
console.log(`${people.length} people · ${orgs.length} organizations · ${edges.length} relationships`);
