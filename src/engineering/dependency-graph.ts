export type DependencyNode = { path: string; dependencies: readonly string[] };
export function buildDependencyGraph(nodes: readonly DependencyNode[]) {
  const paths = new Set(nodes.map(n => n.path));
  if (paths.size !== nodes.length) throw new Error("Duplicate dependency node");
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  for (const path of paths) incoming.set(path, []);
  for (const node of nodes) {
    const deps = [...new Set(node.dependencies)].filter(d => paths.has(d)).sort();
    outgoing.set(node.path, deps);
    for (const dep of deps) incoming.get(dep)!.push(node.path);
  }
  for (const list of incoming.values()) list.sort();
  function impact(changed: readonly string[]) {
    for (const path of changed) if (!paths.has(path)) throw new Error("Unknown dependency node");
    const seen = new Set(changed);
    const queue = [...seen];
    for (let i = 0; i < queue.length; i++) {
      for (const dependent of incoming.get(queue[i]) ?? []) {
        if (!seen.has(dependent)) { seen.add(dependent); queue.push(dependent); }
      }
    }
    const roots = new Set(changed);
    return [...seen].filter(p => !roots.has(p)).sort();
  }
  return { outgoing, incoming, impact };
}
