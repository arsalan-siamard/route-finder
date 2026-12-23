"use strict";

function buildOutgoingNeighbors(graph) {
  const outgoing = new Map(graph.nodes.map(({ id }) => [id, []]));

  for (const edge of graph.edges) {
    outgoing.get(edge.from).push(edge);
  }

  return outgoing;
}

function recoverRoute(previousEdge, start, destination, minutes) {
  const edges = [];

  let stop = destination;
  while (stop !== start) {
    const edge = previousEdge.get(stop);
    edges.push(edge);
    stop = edge.from;
  }

  edges.reverse();
  return { stops: [start, ...edges.map((edge) => edge.to)], edges, minutes };
}

function findShortestRoute(outgoing, start, destination) {
  if (!outgoing.has(start) || !outgoing.has(destination)) {
    throw new RangeError("Both places must exist in the graph.");
  }

  const unvisited = new Set(outgoing.keys());
  const distance = new Map([[start, 0]]);
  const previousEdge = new Map();

  while (unvisited.size > 0) {
    let closest;
    let closestMinutes = Infinity;

    for (const id of unvisited) {
      const minutes = distance.get(id) ?? Infinity;
      if (minutes < closestMinutes) {
        closest = id;
        closestMinutes = minutes;
      }
    }

    if (closest === undefined) break;
    // At selection time, no other unsettled place has a lower travel time.
    if (closest === destination) {
      return recoverRoute(previousEdge, start, destination, closestMinutes);
    }

    unvisited.delete(closest);

    for (const edge of outgoing.get(closest)) {
      const candidate = closestMinutes + edge.weight;
      if (candidate < (distance.get(edge.to) ?? Infinity)) {
        distance.set(edge.to, candidate);
        previousEdge.set(edge.to, edge);
      }
    }
  }

  return null;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { buildOutgoingNeighbors, findShortestRoute };
}
