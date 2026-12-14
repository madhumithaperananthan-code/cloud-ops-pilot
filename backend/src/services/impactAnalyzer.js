// Dependency-graph helpers. An edge A -> B means "A depends on B";
// if B is unhealthy, A (and everything depending on A) is potentially affected.
const idOf = (x) => String(x && x._id ? x._id : x);

function dependentsMap(services) {
  const map = new Map(services.map((s) => [idOf(s), []]));
  for (const s of services) {
    for (const dep of s.dependencies || []) {
      if (map.has(idOf(dep))) map.get(idOf(dep)).push(idOf(s));
    }
  }
  return map;
}

// All services that transitively depend on rootId.
function blastRadius(services, rootId, dependents = dependentsMap(services)) {
  const seen = new Set();
  const queue = [...(dependents.get(String(rootId)) || [])];
  while (queue.length) {
    const id = queue.shift();
    if (seen.has(id) || id === String(rootId)) continue;
    seen.add(id);
    queue.push(...(dependents.get(id) || []));
  }
  return [...seen];
}

// For every service: the unhealthy services that put it at risk.
function buildImpact(services) {
  const dependents = dependentsMap(services);
  const impact = new Map();
  for (const root of services.filter((s) => s.status !== 'healthy')) {
    for (const id of blastRadius(services, idOf(root), dependents)) {
      if (!impact.has(id)) impact.set(id, new Set());
      impact.get(id).add(root.name);
    }
  }
  return { dependents, impact };
}

// graph: [{ id, deps: [id] }]. Adding fromId -> newDeps creates a cycle if fromId is reachable from a new dep.
function wouldCreateCycle(graph, fromId, newDeps) {
  const deps = new Map(graph.map((n) => [n.id, n.id === fromId ? [] : n.deps]));
  const stack = [...newDeps];
  const seen = new Set();
  while (stack.length) {
    const id = stack.pop();
    if (id === fromId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(deps.get(id) || []));
  }
  return false;
}

module.exports = { buildImpact, blastRadius, dependentsMap, wouldCreateCycle, idOf };
