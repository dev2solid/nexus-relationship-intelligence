import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { rankOrganizations } from "./engine";
import { data, organizations, orgName } from "./model";
import { Avatar, formatCount } from "./ui";

const observations = new Map<number, { year: number; confirmed: number; inferred: number }>();
for (const edge of data.edges) {
  const point = observations.get(edge.lastYear) ?? { year: edge.lastYear, confirmed: 0, inferred: 0 };
  point[edge.evidence]++;
  observations.set(edge.lastYear, point);
}
const timeline = [...observations.values()].sort((a, b) => a.year - b.year);
const confirmed = timeline.reduce((sum, point) => sum + point.confirmed, 0);
const coverage = [
  { label: "Verified profiles", value: formatCount(data.people.filter(person => person.verified).length) },
  { label: "Profiles complete", value: Math.round(100 * data.people.filter(person => person.city && person.history.length && person.education.length).length / data.people.length) + "%" },
  { label: "Graph density", value: (200 * data.edges.length / (data.people.length * (data.people.length - 1))).toFixed(2) + "%" },
];
const sectors = new Map<string, number>();
for (const person of data.people) {
  const industry = organizations.get(person.orgId)?.industry ?? "Other";
  sectors.set(industry, (sectors.get(industry) ?? 0) + 1);
}
const distribution = [...sectors.entries()].sort((a, b) => b[1] - a[1]);
const topOrganizations = rankOrganizations().slice(0, 4);
const transitions = data.people.filter(person => person.history[0]?.from === 2025 && person.history[1]).slice(0, 6);
const metrics = [
  { name: "People", value: data.people.length, detail: "Professional profiles", icon: "◉", path: "people" },
  { name: "Organizations", value: data.orgs.length, detail: "Companies, investors, schools", icon: "▤", path: "organizations" },
  { name: "Relationships", value: data.edges.length, detail: "Connections with evidence", icon: "◇", path: "explorer" },
  { name: "Confirmed links", value: confirmed, detail: Math.round(confirmed / data.edges.length * 100) + "% of all relationships", icon: "✓", path: "intro/confirmed" },
];
const ranges = [{ text: "All years", value: 0 }, { text: "2022 onward", value: 2022 }, { text: "2024 onward", value: 2024 }];

export function Overview({ go }: { go: (page: string) => void }) {
  const [since, setSince] = useState(0);
  const points = timeline.filter(point => point.year >= since);

  return <div className="overview-page">
    <header className="overview-hero">
      <div className="hero-content">
        <p className="hero-source"><i className="dot" /> Synthetic network</p>
        <h1>Network <em>intelligence.</em></h1>
        <p className="hero-description">Find the people, relationships, and evidence behind a better introduction.</p>
        <div className="action-row">
          <button type="button" className="button hero-action" onClick={() => go("intro")}>Find an introduction <span aria-hidden="true">↗</span></button>
          <button type="button" className="button hero-secondary" onClick={() => go("people")}>Browse people</button>
        </div>
      </div>
    </header>
    <section className="panel metric-strip" aria-label="Network totals">
      {metrics.map(metric => <button type="button" className="metric-tile" key={metric.name} onClick={() => go(metric.path)}>
        <span className="metric-label"><i aria-hidden="true">{metric.icon}</i>{metric.name}</span>
        <strong>{formatCount(metric.value)}</strong>
        <span className="metric-detail">{metric.detail}</span>
        <span className="metric-arrow" aria-hidden="true">↗</span>
      </button>)}
    </section>
    <div className="overview-grid">
      <section className="panel trend-panel">
        <header className="panel-heading">
          <div><h2>Relationship evidence</h2><p>By the most recent year each link was observed.</p></div>
          <div className="range-switch" role="group" aria-label="Relationship evidence years">
            {ranges.map(range => <button type="button" aria-pressed={range.value === since} key={range.value} onClick={() => setSince(range.value)}>{range.text}</button>)}
          </div>
        </header>
        <div className="trend-key"><span><i /> Confirmed</span><span><i /> Inferred</span></div>
        <div className="trend-chart">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={points} margin={{ top: 9, right: 16, bottom: 1, left: 0 }}>
              <defs><linearGradient id="confirmed-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-confirmed)" stopOpacity={.23} />
                <stop offset="100%" stopColor="var(--chart-confirmed)" stopOpacity={0} />
              </linearGradient></defs>
              <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="2 5" />
              <XAxis dataKey="year" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <YAxis allowDecimals={false} width={39} tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "var(--surface)", borderColor: "var(--line)", borderRadius: 9 }} labelFormatter={year => "Observed in " + year} />
              <Area type="monotone" dataKey="confirmed" name="Confirmed" stroke="var(--chart-confirmed)" strokeWidth={2} fill="url(#confirmed-fill)" isAnimationActive={false} />
              <Area type="monotone" dataKey="inferred" name="Inferred" stroke="var(--chart-inferred)" strokeWidth={1.7} strokeDasharray="4 3" fill="transparent" isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="panel sectors-panel">
        <header className="panel-heading"><div><h2>People by industry</h2><p>Grouped by current organization.</p></div></header>
        <ul className="sector-list">
          {distribution.map(([name, count]) => <li key={name}>
            <div><span>{name}</span><strong>{formatCount(count)}</strong></div>
            <span className="sector-track" aria-hidden="true"><i style={{ width: count / distribution[0][1] * 100 + "%" }} /></span>
          </li>)}
        </ul>
      </section>
    </div>
    <div className="overview-grid">
      <section className="panel">
        <header className="panel-heading"><div><h2>Recent career transitions</h2><p>New roles recorded in 2025.</p></div><button className="button" type="button" onClick={() => go("people")}>View directory ↗</button></header>
        <div className="transition-list">
          {transitions.map(person => <button key={person.id} type="button" className="person-badge" onClick={() => go("people/" + person.id)}>
            <Avatar person={person} /><span><strong>{person.name}</strong><small>{orgName(person.history[1].orgId)} → {orgName(person.orgId)}</small></span><span className="arrow muted" aria-hidden="true">↗</span>
          </button>)}
        </div>
      </section>
      <section className="panel">
        <header className="panel-heading"><div><h2>Most connected organizations</h2><p>By current employees’ mapped links.</p></div></header>
        <div className="organization-ranks">
          {topOrganizations.map(([id, count]) => <button className="rank-row" type="button" key={id} onClick={() => go("organizations/" + id)}><span>{orgName(id)}</span><strong>{count}</strong><span aria-hidden="true">↗</span></button>)}
        </div>
        <div className="coverage-summary" aria-label="Network coverage">
          {coverage.map(item => <div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}
        </div>
      </section>
    </div>
  </div>;
}
