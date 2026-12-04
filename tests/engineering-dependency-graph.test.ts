import { describe, expect, it } from "vitest";
import { buildDependencyGraph } from "../src/engineering/dependency-graph.js";
describe("engineering dependency graph", () => {
  it("finds transitive dependents and excludes unrelated files", () => {
    const graph = buildDependencyGraph([
      {path:"ui",dependencies:["service"]},
      {path:"service",dependencies:["db"]},
      {path:"db",dependencies:[]},
      {path:"other",dependencies:[]}
    ]);
    expect(graph.impact(["db"])).toEqual(["service","ui"]);
  });
  it("terminates on cycles and deduplicates edges", () => {
    const graph = buildDependencyGraph([
      {path:"a",dependencies:["b","b"]},
      {path:"b",dependencies:["a"]}
    ]);
    expect(graph.impact(["a"])).toEqual(["b"]);
    expect(graph.outgoing.get("a")).toEqual(["b"]);
  });
  it("rejects unknown changed paths and duplicate nodes", () => {
    expect(() => buildDependencyGraph([]).impact(["missing"])).toThrow();
    expect(() => buildDependencyGraph([{path:"a",dependencies:[]},{path:"a",dependencies:[]}])).toThrow();
  });
});
