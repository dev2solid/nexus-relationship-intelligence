import { useId, useState, type ReactNode } from "react";
import { data, orgName, persons, type Person } from "./model";
import { searchPeople } from "./engine";

export function initials(name: string) {
  return name.split(" ").map(word => word[0]).slice(0,2).join("");
}
export function Avatar({ person, size = "" }: { person: Person; size?: string }) {
  return <span className={"avatar " + size} data-palette={Number(person.id.slice(-2)) % 5} aria-hidden="true">{initials(person.name)}</span>;
}
export function Badge({ children, tone = "" }: { children: ReactNode; tone?: string }) {
  return <span className={"badge " + tone}>{children}</span>;
}
export function PersonBadge({ id, onClick }: { id: string; onClick: (id: string) => void }) {
  const person = persons.get(id);
  if (!person) return null;
  return <button type="button" className="person-badge" onClick={() => onClick(id)}><Avatar person={person} /><span><strong>{person.name}</strong><small>{orgName(person.orgId)}</small></span><span className="muted arrow" aria-hidden="true">↗</span></button>;
}
export function PersonPicker({ label, id, onSelect }: { label: string; id: string; onSelect: (value: string) => void }) {
  const person = persons.get(id);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [index, setIndex] = useState(0);
  const listId = useId();
  const matches = editing ? searchPeople(text).slice(0,6) : [];
  function choose(value: string) {
    onSelect(value);
    setEditing(false);
  }
  return <div className="person-picker">
    <label>{label}<input role="combobox" aria-autocomplete="list" aria-expanded={editing} aria-controls={editing ? listId : undefined}
      aria-activedescendant={matches[index] ? listId + "-" + index : undefined}
      value={editing ? text : person?.name ?? ""} onFocus={() => { setText(""); setIndex(0); setEditing(true); }}
      onChange={event => { setText(event.target.value); setIndex(0); setEditing(true); }} onBlur={() => setEditing(false)}
      onKeyDown={event => {
        if (event.key === "Escape") setEditing(false);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          if (!editing) { setText(""); setIndex(0); setEditing(true); return; }
          if (matches.length) setIndex(current => Math.min(matches.length - 1, Math.max(0, current + (event.key === "ArrowDown" ? 1 : -1))));
        }
        if (event.key === "Enter" && matches[index]) { event.preventDefault(); choose(matches[index].id); }
      }} placeholder="Search a person…" /></label>
    {editing && <div className="picker-results"><div id={listId} role="listbox" aria-label={label}>{matches.map((item, position) =>
      <div key={item.id} id={listId + "-" + position} role="option" aria-selected={position === index}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(item.id)}>
        <Avatar person={item} /><span><strong>{item.name}</strong><small>{orgName(item.orgId)}</small></span>
      </div>)}</div>{!matches.length && <p role="status">No profiles match.</p>}</div>}
  </div>;
}
export function PageHead({ section, title, text, actions }: { section?: string; title: string; text?: string; actions?: ReactNode }) {
  return <header className="page-head"><div>{section && <div className="eyebrow">{section}</div>}<h1>{title}</h1>{text && <p>{text}</p>}</div>{actions && <div className="head-actions">{actions}</div>}</header>;
}
export function Empty({ title, text }: { title: string; text: string }) {
  return <div className="empty"><strong>{title}</strong><p>{text}</p></div>;
}
export function formatCount(number: number) { return new Intl.NumberFormat("en-US").format(number); }
export const unique = (values: string[]) => [...new Set(values)].sort();
export const industries = unique(data.orgs.map(item => item.industry));
