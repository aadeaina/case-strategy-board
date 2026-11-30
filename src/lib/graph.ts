import dagre from '@dagrejs/dagre';
import type { ConnectionRecord, EntityRecord } from './types';

/** Undirected adjacency: entity id -> [neighbour id, connection id][] */
function adjacency(connections: ConnectionRecord[]) {
  const adj = new Map<string, [string, string][]>();
  const add = (a: string, b: string, edge: string) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a)!.push([b, edge]);
  };
  connections.forEach((c) => {
    add(c.sourceId, c.targetId, c.id);
    add(c.targetId, c.sourceId, c.id);
  });
  return adj;
}

/** Everything within `hops` links of `startId`, ignoring direction. */
export function neighborhood(startId: string, connections: ConnectionRecord[], hops: number) {
  const adj = adjacency(connections);
  const nodeIds = new Set([startId]);
  const edgeIds = new Set<string>();
  let frontier = [startId];
  for (let i = 0; i < hops; i++) {
    const next: string[] = [];
    frontier.forEach((id) =>
      (adj.get(id) ?? []).forEach(([n, edge]) => {
        edgeIds.add(edge);
        if (!nodeIds.has(n)) {
          nodeIds.add(n);
          next.push(n);
        }
      }),
    );
    frontier = next;
  }
  return { nodeIds: [...nodeIds], edgeIds: [...edgeIds] };
}

/** Shortest path by number of links (breadth-first, ignoring direction). Null when unreachable. */
export function shortestPath(fromId: string, toId: string, connections: ConnectionRecord[]) {
  if (fromId === toId) return { nodeIds: [fromId], edgeIds: [] };
  const adj = adjacency(connections);
  const prev = new Map<string, [string, string]>();
  const seen = new Set([fromId]);
  const queue = [fromId];
  while (queue.length) {
    const id = queue.shift()!;
    for (const [n, edge] of adj.get(id) ?? []) {
      if (seen.has(n)) continue;
      seen.add(n);
      prev.set(n, [id, edge]);
      if (n === toId) {
        const nodeIds = [toId];
        const edgeIds: string[] = [];
        let cur = toId;
        while (prev.has(cur)) {
          const [p, e] = prev.get(cur)!;
          edgeIds.unshift(e);
          nodeIds.unshift(p);
          cur = p;
        }
        return { nodeIds, edgeIds };
      }
      queue.push(n);
    }
  }
  return null;
}

/** Edges whose both ends are in the set (used to light up connections between highlighted entities). */
export function edgesWithin(nodeIds: string[], connections: ConnectionRecord[]) {
  const set = new Set(nodeIds);
  return connections.filter((c) => set.has(c.sourceId) && set.has(c.targetId)).map((c) => c.id);
}

/**
 * Layered left-to-right layout. Connected components are laid out together;
 * entities with no connections are tucked into a grid underneath so they do
 * not stretch the graph.
 */
export function autoLayout(
  entities: EntityRecord[],
  connections: ConnectionRecord[],
  sizes: Record<string, { width: number; height: number }>,
): Record<string, { x: number; y: number }> {
  const connected = new Set(connections.flatMap((c) => [c.sourceId, c.targetId]));
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'LR', nodesep: 48, ranksep: 110, marginx: 40, marginy: 40 });
  g.setDefaultEdgeLabel(() => ({}));

  const sizeOf = (id: string) => sizes[id] ?? { width: 240, height: 110 };
  entities.filter((e) => connected.has(e.id)).forEach((e) => g.setNode(e.id, sizeOf(e.id)));
  connections.forEach((c) => {
    if (g.hasNode(c.sourceId) && g.hasNode(c.targetId)) g.setEdge(c.sourceId, c.targetId);
  });
  dagre.layout(g);

  const positions: Record<string, { x: number; y: number }> = {};
  let maxY = 0;
  g.nodes().forEach((id) => {
    const n = g.node(id);
    const { width, height } = sizeOf(id);
    positions[id] = { x: n.x - width / 2, y: n.y - height / 2 };
    maxY = Math.max(maxY, n.y + height / 2);
  });

  const loose = entities.filter((e) => !connected.has(e.id));
  loose.forEach((e, i) => {
    positions[e.id] = { x: 40 + (i % 5) * 280, y: maxY + 100 + Math.floor(i / 5) * 160 };
  });
  return positions;
}
