import { useEffect, useRef } from "react";
import cytoscape, { type Core, type ElementDefinition, type StylesheetStyle } from "cytoscape";
import { persons, type Edge } from "./model";
import type { Route } from "./engine";

type Props = {
  nodes: string[];
  edges: Edge[];
  route?: Route | null;
  origin?: string;
  target?: string;
  depths?: ReadonlyMap<string, number>;
  selected?: string;
  theme?: "light" | "dark";
  onInspect: (id: string) => void;
};

function explorerStyles(dark: boolean): StylesheetStyle[] {
  const labelInk = dark ? "#f1e4d7" : "#312623";
  const paper = dark ? "#21191a" : "#faf7f0";
  const rim = dark ? "#d4ac91" : "#816953";
  const highlight = dark ? "#edaab2" : "#793e49";
  return [
    { selector: "node", style: {
      width: 18, height: 18, "background-color": dark ? "#82685d" : "#c9aa8a", "border-width": 1.3, "border-color": rim,
      label: "data(label)", color: labelInk, "font-size": 13, "font-weight": "bold", "font-family": "Manrope, Segoe UI, sans-serif",
      "text-valign": "bottom", "text-margin-y": 6, "text-wrap": "wrap", "text-max-width": "102px",
      "text-outline-color": paper, "text-outline-width": 2.5, "min-zoomed-font-size": 6.5,
    } },
    { selector: "node.direct", style: { width: 23, height: 23, "background-color": dark ? "#b18c72" : "#af8569" } },
    { selector: "node.origin", style: { width: 31, height: 31, "background-color": highlight, "border-color": paper, "border-width": 2, "underlay-color": highlight, "underlay-opacity": .23, "underlay-padding": 4, "underlay-shape": "ellipse", "font-size": 15, "min-zoomed-font-size": 6.5 } },
    { selector: "node.compact-label", style: { "min-zoomed-font-size": 16 } },
    { selector: "edge", style: { width: 1.35, "line-color": dark ? "#c09d8e" : "#8a7164", "curve-style": "straight", opacity: .64 } },
    { selector: "edge.inferred", style: { "line-style": "dashed", "line-dash-pattern": [4, 5], opacity: .47 } },
    { selector: ".outside-focus", style: { opacity: .2 } },
    { selector: "edge.incident", style: { width: 2, "line-color": highlight, opacity: .9 } },
    { selector: "node.focused-person", style: { "border-color": highlight, "border-width": 3, "min-zoomed-font-size": 0 } },
  ];
}

function spreadAcrossViewport(net: Core) {
  const nodes = net.nodes();
  if (nodes.length < 2) return;
  const points = nodes.map(node => node.position());
  const center = points.reduce((sum, point) => ({ x: sum.x + point.x / points.length, y: sum.y + point.y / points.length }), { x: 0, y: 0 });
  let varianceX = 0;
  let varianceY = 0;
  let covariance = 0;
  for (const point of points) {
    const x = point.x - center.x;
    const y = point.y - center.y;
    varianceX += x * x;
    varianceY += y * y;
    covariance += x * y;
  }
  // Rotate the long axis of the layout to follow the canvas.
  const majorAxis = Math.atan2(2 * covariance, varianceX - varianceY) / 2;
  const angle = (net.width() >= net.height() ? 0 : Math.PI / 2) - majorAxis;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rotated = points.map(point => {
    const x = point.x - center.x;
    const y = point.y - center.y;
    return { x: x * cos - y * sin, y: x * sin + y * cos };
  });
  const xs = rotated.map(point => point.x);
  const ys = rotated.map(point => point.y);
  const scaleX = Math.max(130, net.width() - 135) / Math.max(1, Math.max(...xs) - Math.min(...xs));
  const scaleY = Math.max(140, net.height() - 105) / Math.max(1, Math.max(...ys) - Math.min(...ys));
  const maxStretch = Math.min(scaleX, scaleY) * 1.65;
  nodes.positions((_, index) => ({
    x: rotated[index].x * Math.min(scaleX, maxStretch),
    y: rotated[index].y * Math.min(scaleY, maxStretch),
  }));
}

function fitMap(net: Core, explorer: boolean) {
  if (explorer && net.nodes().length === 1) {
    net.zoom(1);
    net.center();
  } else net.fit(undefined, explorer ? 29 : 34);
}

function emphasize(net: Core, focused?: string) {
  net.batch(() => {
    net.elements().removeClass("outside-focus incident focused-person");
    if (!focused) return;
    const node = net.getElementById(focused);
    if (node.empty()) return;
    const nearby = node.closedNeighborhood();
    net.elements().difference(nearby).addClass("outside-focus");
    node.connectedEdges().addClass("incident");
    node.addClass("focused-person");
  });
}

export function Network({ nodes, edges, route, origin, target, depths, selected, theme, onInspect }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const current = useRef<Core | null>(null);
  const inspect = useRef(onInspect);
  const selectedRef = useRef(selected);
  useEffect(() => { inspect.current = onInspect; }, [onInspect]);

  useEffect(() => {
    if (!host.current) return;
    const active = new Set(route?.edges.map(edge => edge.id));
    const routeNodes = new Set(route?.nodes);
    const other = nodes.filter(id => !routeNodes.has(id));
    const nodeItems: ElementDefinition[] = nodes.map((id, index) => {
      const person = persons.get(id);
      const pathPosition = route?.nodes.indexOf(id) ?? -1;
      const outside = other.indexOf(id);
      const angle = index * 2.39996;
      const radius = 68 * Math.sqrt(index);
      const position = depths ? { x: Math.cos(angle) * radius * 1.2, y: Math.sin(angle) * radius }
        : pathPosition >= 0 ? { x: 95 + pathPosition * 160, y: 110 + (pathPosition % 3 === 1 ? -32 : 0) }
          : route ? { x: 185 + (outside % 4) * 138, y: 218 + Math.floor(outside / 4) * 95 } : undefined;
      return {
        group: "nodes",
        data: { id, label: person?.name ?? id },
        classes: [id === origin ? "origin" : id === target ? "target" : "", routeNodes.has(id) ? "on-route" : "", depths?.get(id) === 1 ? "direct" : depths?.get(id) === 2 ? "indirect" : ""].filter(Boolean).join(" "),
        position,
      };
    });
    const included = new Set(nodes);
    const edgeItems: ElementDefinition[] = edges.filter(edge => included.has(edge.a) && included.has(edge.b)).map(edge => ({
      group: "edges",
      data: { id: edge.id, source: edge.a, target: edge.b },
      classes: (active.has(edge.id) ? "on-route " : "") + edge.evidence,
    }));
    const net = cytoscape({
      container: host.current,
      elements: [...nodeItems, ...edgeItems],
      style: depths ? explorerStyles(theme === "dark") : [
        { selector: "node", style: { width: 44, height: 44, "background-fill": "radial-gradient", "background-gradient-stop-colors": ["#694e49", "#422d31"], "border-width": 1.5, "border-color": "#a58072", label: "data(label)", color: "#f9e7d6", "font-size": 15, "font-weight": "bold", "font-family": "Manrope, Segoe UI, sans-serif", "text-valign": "bottom", "text-margin-y": 9, "text-wrap": "wrap", "text-max-width": "116px" } },
        { selector: "node.on-route", style: { "background-gradient-stop-colors": ["#806146", "#4c3430"], "border-color": "#e3b587", "border-width": 2, "underlay-padding": 7, "underlay-color": "#ddae82", "underlay-opacity": .10, "underlay-shape": "ellipse" } },
        { selector: "node.origin", style: { "background-gradient-stop-colors": ["#b4885e", "#664830"], "border-color": "#f4cc9a", "border-width": 3 } },
        { selector: "node.target", style: { "background-gradient-stop-colors": ["#a66a77", "#633945"], "border-color": "#f6b9b5", "border-width": 3 } },
        { selector: "node:selected", style: { "border-color": "#fff3e1", "border-width": 3 } },
        { selector: "edge", style: { width: 1.25, "line-color": "#a17a71", "curve-style": "bezier", opacity: .49 } },
        { selector: "edge.on-route", style: { width: 2.8, "line-color": "#edc194", opacity: 1 } },
        { selector: "edge.inferred", style: { "line-style": "dashed", "line-dash-pattern": [5, 5] } },
      ],
      minZoom: depths ? .16 : .25,
      maxZoom: 4,
      autounselectify: Boolean(depths),
      layout: depths ? {
        name: "cose", fit: false, animate: false, randomize: false, nodeDimensionsIncludeLabels: true,
        idealEdgeLength: 125, nodeRepulsion: 420000, nodeOverlap: 45, gravity: .16, numIter: 1050,
      } : route ? { name: "preset", fit: true, padding: 58 } : { name: "concentric", padding: 48, minNodeSpacing: 35 },
    });
    current.current = net;
    net.on("tap", "node", (event) => inspect.current(event.target.id()));
    if (depths) {
      spreadAcrossViewport(net);
      emphasize(net, selectedRef.current === origin ? undefined : selectedRef.current);
      net.on("mouseover", "node", event => {
        if (event.target.id() !== origin) emphasize(net, event.target.id());
      });
      net.on("mouseout", "node", () => emphasize(net, selectedRef.current === origin ? undefined : selectedRef.current));
    }
    const resize = new ResizeObserver(() => {
      net.resize();
      if (depths) net.$("node.indirect").toggleClass("compact-label", net.width() < 430 && nodes.length > 12);
      fitMap(net, Boolean(depths));
    });
    resize.observe(host.current);
    return () => { resize.disconnect(); net.destroy(); if (current.current === net) current.current = null; };
  }, [nodes, edges, route, origin, target, depths, theme]);

  useEffect(() => {
    selectedRef.current = selected;
    if (depths && current.current) emphasize(current.current, selected === origin ? undefined : selected);
  }, [selected, origin, depths]);

  function zoom(multiplier: number) {
    const net = current.current;
    if (net) net.zoom({ level: net.zoom() * multiplier, renderedPosition: { x: net.width() / 2, y: net.height() / 2 } });
  }
  return <div className={depths ? "network neighborhood-network" : "network"}>
    <div ref={host} className="network-canvas" role="img" aria-label={depths ? "Network map. Use the person inspector to select a person by keyboard." : "Interactive network visualization"} />
    <div className="network-controls" aria-label="Graph controls">
      <button type="button" onClick={() => zoom(1.23)} aria-label="Zoom in">+</button>
      <button type="button" onClick={() => zoom(.81)} aria-label="Zoom out">−</button>
      <button type="button" onClick={() => { if (current.current) fitMap(current.current, Boolean(depths)); }} aria-label="Fit graph">{depths ? "Fit" : "⌗"}</button>
    </div>
  </div>;
}
