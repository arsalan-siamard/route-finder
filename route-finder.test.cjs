"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const graph = require("./graph.json");
const { buildOutgoingNeighbors, findShortestRoute } = require("./routing.js");

const outgoing = buildOutgoingNeighbors(graph);

test("the offline browser loads the original 20 places and 31 one-way roads", () => {
  const browserSource = fs.readFileSync(path.join(__dirname, "graph-data.js"), "utf8");
  const browserData = vm.runInNewContext(`${browserSource}\nJSON.stringify(GRAPH);`);

  assert.deepEqual(JSON.parse(browserData), graph);
  assert.equal(graph.directed, true);
  assert.equal(graph.nodes.length, 20);
  assert.equal(graph.edges.length, 31);
  assert.equal(outgoing.size, graph.nodes.length);

  for (const [id, roads] of outgoing) {
    assert.deepEqual(roads, graph.edges.filter((road) => road.from === id));
  }
});

test("A to B uses three roads totaling 5 minutes", () => {
  const direct = graph.edges.find((road) => road.from === "A" && road.to === "B");
  const route = findShortestRoute(outgoing, "A", "B");

  assert.equal(direct.weight, 9);
  assert.equal(route.minutes, 5);
  assert.deepEqual(route.stops, ["A", "F", "G", "B"]);
  assert.deepEqual(route.edges.map((road) => road.weight), [2, 2, 1]);
});

test("B to A is unreachable because A has no incoming roads", () => {
  assert.equal(graph.edges.some((road) => road.to === "A"), false);
  assert.equal(findShortestRoute(outgoing, "B", "A"), null);
});

test("G to G takes zero minutes and traverses no roads", () => {
  assert.deepEqual(findShortestRoute(outgoing, "G", "G"), {
    stops: ["G"],
    edges: [],
    minutes: 0,
  });
});

test("A to T takes 34 minutes across the directed road network", () => {
  const route = findShortestRoute(outgoing, "A", "T");

  assert.equal(route.minutes, 34);
  assert.equal(route.edges.reduce((sum, road) => sum + road.weight, 0), 34);
  assert.equal(route.stops[0], "A");
  assert.equal(route.stops.at(-1), "T");
});

test("T to A is unreachable because T has no outgoing roads", () => {
  assert.deepEqual(outgoing.get("T"), []);
  assert.equal(findShortestRoute(outgoing, "T", "A"), null);
});

test("consecutive searches keep their results independent", () => {
  const first = findShortestRoute(outgoing, "A", "B");
  assert.equal(findShortestRoute(outgoing, "D", "E").minutes, 2);
  assert.equal(findShortestRoute(outgoing, "B", "A"), null);
  assert.deepEqual(first.stops, ["A", "F", "G", "B"]);
  assert.deepEqual(findShortestRoute(outgoing, "A", "B"), first);
});

function referenceDistances() {
  const ids = graph.nodes.map((node) => node.id);
  const index = new Map(ids.map((id, position) => [id, position]));
  const best = ids.map((from) => ids.map((to) => from === to ? 0 : Infinity));

  for (const edge of graph.edges) {
    const from = index.get(edge.from);
    const to = index.get(edge.to);
    best[from][to] = Math.min(best[from][to], edge.weight);
  }

  // Floyd–Warshall builds an independent answer using intermediate places.
  for (let via = 0; via < ids.length; via += 1) {
    for (let from = 0; from < ids.length; from += 1) {
      for (let to = 0; to < ids.length; to += 1) {
        best[from][to] = Math.min(best[from][to], best[from][via] + best[via][to]);
      }
    }
  }

  return { ids, best };
}

test("all 400 ordered pairs match Floyd–Warshall, including their edge directions and weights", () => {
  const { ids, best } = referenceDistances();
  const originalRoads = new Set(graph.edges);

  for (const [fromIndex, from] of ids.entries()) {
    for (const [toIndex, to] of ids.entries()) {
      const description = `${from} to ${to}`;
      const route = findShortestRoute(outgoing, from, to);
      const expected = best[fromIndex][toIndex];

      if (expected === Infinity) {
        assert.equal(route, null, description);
        continue;
      }

      assert.ok(route, description);
      assert.equal(route.minutes, expected, description);
      assert.equal(route.stops[0], from, description);
      assert.equal(route.stops.at(-1), to, description);
      assert.equal(route.edges.length, route.stops.length - 1, description);
      assert.equal(route.edges.reduce((sum, edge) => sum + edge.weight, 0), expected, description);

      for (const [index, edge] of route.edges.entries()) {
        assert.ok(originalRoads.has(edge), description);
        assert.equal(edge.from, route.stops[index], description);
        assert.equal(edge.to, route.stops[index + 1], description);
      }
    }
  }
});
