import { z } from "zod";
import seeded from "./data/demo.json";

export const orgSchema = z.object({
  id: z.string(), name: z.string(), kind: z.enum(["Company", "Investor", "University"]),
  industry: z.string(), city: z.string(),
});
export const personSchema = z.object({
  id: z.string(), name: z.string(), title: z.string(), orgId: z.string(), city: z.string(),
  seniority: z.string(), verified: z.boolean(), provenance: z.string(),
  education: z.array(z.object({ orgId: z.string(), degree: z.string(), year: z.number().int() })),
  history: z.array(z.object({ orgId: z.string(), title: z.string(), from: z.number().int(), to: z.number().int().nullable() })),
  boards: z.array(z.string()),
});
export const edgeSchema = z.object({
  id: z.string(), a: z.string(), b: z.string(), kind: z.enum(["colleague", "board", "alumni", "advisor"]),
  evidence: z.enum(["confirmed", "inferred"]), months: z.number().int().nonnegative(), lastYear: z.number().int(),
  detail: z.string().min(1),
});
export const importSchema = z.object({
  id: z.string().min(1).max(100), name: z.string().trim().min(2).max(100),
  title: z.string().trim().min(1).max(120), organization: z.string().trim().min(1).max(120),
  city: z.string().trim().max(100).default(""), source: z.string().trim().max(100).default("Local file"),
});
export const datasetSchema = z.object({
  asOf: z.number().int(), people: z.array(personSchema), orgs: z.array(orgSchema),
  edges: z.array(edgeSchema), imports: z.array(importSchema),
}).superRefine((data, ctx) => {
  const people = new Set(data.people.map(p => p.id));
  const orgs = new Set(data.orgs.map(o => o.id));
  const edges = new Set(data.edges.map(e => e.id));
  if (people.size !== data.people.length || orgs.size !== data.orgs.length || edges.size !== data.edges.length) {
    ctx.addIssue({ code: "custom", message: "Duplicate entity identifier" });
  }
  if (data.edges.some(e => !people.has(e.a) || !people.has(e.b) || e.a === e.b)
    || data.people.some(p => ![p.orgId, ...p.history.map(h => h.orgId), ...p.education.map(h => h.orgId), ...p.boards].every(id => orgs.has(id)))) {
    ctx.addIssue({ code: "custom", message: "Unknown or invalid relationship endpoint" });
  }
});
export type Person = z.infer<typeof personSchema>;
export type Org = z.infer<typeof orgSchema>;
export type Edge = z.infer<typeof edgeSchema>;
export type Intake = z.infer<typeof importSchema>;
export const data = datasetSchema.parse(seeded);
export const persons = new Map(data.people.map(person => [person.id, person]));
export const organizations = new Map(data.orgs.map(org => [org.id, org]));
export const orgName = (id: string) => organizations.get(id)?.name ?? "Unknown organization";
export const edgeNames: Record<Edge["kind"], string> = {
  colleague: "Project colleagues", board: "Board affiliation", alumni: "Shared education", advisor: "Advisory affiliation",
};
export const demoIds = { origin: "p-0000", target: "p-0003", isolated: "p-0005" };
