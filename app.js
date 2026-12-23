"use strict";

const SVG_NS = "http://www.w3.org/2000/svg";
const NODE_RADIUS = 21;
const places = new Map(GRAPH.nodes.map((place) => [place.id, place]));
const outgoing = buildOutgoingNeighbors(GRAPH);
const nodeElements = new Map();
const roadElements = new Map();

const linesLayer = document.querySelector("#road-lines");
const timesLayer = document.querySelector("#road-times");
const placesLayer = document.querySelector("#places");
const clearButton = document.querySelector("#clear-route");
const startPlace = document.querySelector("#start-place");
const destinationPlace = document.querySelector("#destination-place");
const routePrompt = document.querySelector("#route-prompt");
const promptTitle = document.querySelector("#prompt-title");
const promptDetail = document.querySelector("#prompt-detail");
const routeResult = document.querySelector("#route-result");
const routeMinutes = document.querySelector("#route-minutes");
const routeStops = document.querySelector("#route-stops");
const announcement = document.querySelector("#route-announcement");

let start = null;
let destination = null;

function svgElement(tagName, attributes = {}) {
  const element = document.createElementNS(SVG_NS, tagName);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

function drawRoad(edge) {
  const from = places.get(edge.from);
  const to = places.get(edge.to);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  const ux = dx / distance;
  const uy = dy / distance;
  const startGap = NODE_RADIUS + 3;
  const endGap = NODE_RADIUS + 6;
  const line = svgElement("line", {
    class: "road",
    "data-from": edge.from,
    "data-to": edge.to,
    x1: from.x + ux * startGap,
    y1: from.y + uy * startGap,
    x2: to.x - ux * endGap,
    y2: to.y - uy * endGap,
    "marker-end": "url(#road-arrow)",
  });

  // Keep the label on a consistent side of each road, whichever way it runs.
  const direction = dy < 0 || (dy === 0 && dx < 0) ? -1 : 1;
  const labelX = (from.x + to.x) / 2 + 19 * uy * direction;
  const labelY = (from.y + to.y) / 2 - 19 * ux * direction;
  const label = svgElement("g", {
    class: "road-time",
    "data-from": edge.from,
    "data-to": edge.to,
    transform: `translate(${labelX} ${labelY})`,
  });
  const weight = svgElement("text", { y: 1 });
  weight.textContent = edge.weight;
  label.append(svgElement("rect", { x: -12, y: -10, width: 24, height: 20, rx: 5 }), weight);

  linesLayer.append(line);
  timesLayer.append(label);
  roadElements.set(edge, { line, label });
}

function drawPlace(place) {
  const node = svgElement("g", {
    class: "place",
    "data-id": place.id,
    transform: `translate(${place.x} ${place.y})`,
    role: "button",
    tabindex: 0,
    "aria-label": `${place.id}, ${place.name}`,
    "aria-pressed": "false",
  });
  const title = svgElement("title");
  title.textContent = `${place.id} · ${place.name}`;
  const id = svgElement("text", { class: "place-id", y: 1, "aria-hidden": "true" });
  id.textContent = place.id;

  node.append(
    title,
    svgElement("circle", { r: 27, class: "place-hit" }),
    svgElement("circle", { r: 26, class: "place-ring" }),
    svgElement("circle", { r: NODE_RADIUS, class: "place-dot" }),
    id,
  );

  node.addEventListener("click", () => selectPlace(place.id));
  node.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!event.repeat) selectPlace(place.id);
    }
  });

  placesLayer.append(node);
  nodeElements.set(place.id, node);
}

function placeLabel(id) {
  return `${id} · ${places.get(id).name}`;
}

function selectPlace(id) {
  if (start === null || destination !== null) {
    start = id;
    destination = null;
  } else {
    destination = id;
  }
  renderSelection();
}

function renderMap(route) {
  const activeRoads = new Set(route?.edges);
  const activeStops = new Set(route?.stops);

  for (const [edge, { line, label }] of roadElements) {
    const highlighted = activeRoads.has(edge);
    line.classList.toggle("is-route", highlighted);
    label.classList.toggle("is-route", highlighted);
    line.setAttribute("marker-end", highlighted ? "url(#route-arrow)" : "url(#road-arrow)");
  }

  for (const [id, node] of nodeElements) {
    node.classList.toggle("is-start", id === start);
    node.classList.toggle("is-destination", id === destination);
    node.classList.toggle("is-stop", activeStops.has(id));
    node.setAttribute("aria-pressed", id === start || id === destination);
  }
}

function showPrompt(title, detail, isUnreachable = false) {
  routePrompt.hidden = false;
  routeResult.hidden = true;
  routeStops.replaceChildren();
  routeMinutes.textContent = "";
  routePrompt.classList.toggle("is-unreachable", isUnreachable);
  promptTitle.textContent = title;
  promptDetail.textContent = detail;
  announcement.textContent = `${title}. ${detail}`;
}

function showRoute(route) {
  routePrompt.hidden = true;
  routeResult.hidden = false;
  routeMinutes.textContent = route.minutes;

  const stops = route.stops.map((id, index) => {
    const row = document.createElement("li");
    const badge = document.createElement("span");
    const name = document.createElement("span");
    badge.className = "stop-id";
    badge.textContent = id;
    name.className = "stop-name";
    name.textContent = places.get(id).name;
    row.append(badge, name);

    if (index > 0) {
      const travelTime = document.createElement("span");
      travelTime.className = "stop-time";
      travelTime.textContent = `+${route.edges[index - 1].weight} min`;
      row.append(travelTime);
    }

    return row;
  });

  routeStops.replaceChildren(...stops);
  announcement.textContent = `Fastest route from ${placeLabel(start)} to ${placeLabel(destination)}: ${route.minutes} minutes.`;
}

function renderSelection() {
  const route = destination === null ? null : findShortestRoute(outgoing, start, destination);
  renderMap(route);

  startPlace.textContent = start === null ? "Select a place" : placeLabel(start);
  startPlace.classList.toggle("has-place", start !== null);
  destinationPlace.textContent = destination === null ? "Select a place" : placeLabel(destination);
  destinationPlace.classList.toggle("has-place", destination !== null);
  clearButton.disabled = start === null;

  if (start === null) {
    showPrompt("Choose a starting place", "Click a letter on the map to begin.");
  } else if (destination === null) {
    showPrompt("Choose a destination", `Start: ${placeLabel(start)}. Click your destination on the map.`);
  } else if (route === null) {
    showPrompt("No route found", `The one-way roads do not connect ${places.get(start).name} to ${places.get(destination).name}.`, true);
  } else {
    showRoute(route);
  }
}

clearButton.addEventListener("click", () => {
  start = null;
  destination = null;
  renderSelection();
  nodeElements.values().next().value.focus({ preventScroll: true });
});

document.querySelector("#map-count").textContent = `${GRAPH.nodes.length} places · ${GRAPH.edges.length} roads`;
GRAPH.edges.forEach(drawRoad);
GRAPH.nodes.forEach(drawPlace);
