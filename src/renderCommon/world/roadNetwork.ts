/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * roadNetwork.ts - Grafo global de estradas inter-cidades (MST + ciclos estratégicos + overrides do Editor).
 */

import type { SettlementDefinition } from '../game/data/settlementData';

export type RoadTier = 'primary' | 'secondary' | 'trail';

export interface RoadNode {
  id: string;
  settlementId: string;
  name: string;
  worldX: number;
  worldY: number;
  zLevel: number;
  type: string;
  factionId: string;
  tierRank: 1 | 2 | 3;
}

export interface RoadEdge {
  id: string;
  fromId: string;
  toId: string;
  tier: RoadTier;
  widthTiles: number;
  lengthTiles: number;
  seed: number;
}

export interface RoadGraph {
  nodes: RoadNode[];
  nodesById: Record<string, RoadNode>;
  edges: RoadEdge[];
}

export interface ForcedRoadEdge {
  fromId: string;
  toId: string;
  tier: RoadTier;
}

export interface RoadGraphOverrides {
  removedEdgeIds: string[];
  forcedEdges: ForcedRoadEdge[];
  edgeTierOverrides: Record<string, RoadTier>;
}

export const DEFAULT_ROAD_GRAPH_OVERRIDES: RoadGraphOverrides = {
  removedEdgeIds: [],
  forcedEdges: [],
  edgeTierOverrides: {},
};

export function cloneRoadGraphOverrides(ov?: RoadGraphOverrides | null): RoadGraphOverrides {
  if (!ov) {
    return {
      removedEdgeIds: [],
      forcedEdges: [],
      edgeTierOverrides: {},
    };
  }
  return {
    removedEdgeIds: Array.isArray(ov.removedEdgeIds) ? [...ov.removedEdgeIds] : [],
    forcedEdges: Array.isArray(ov.forcedEdges) ? ov.forcedEdges.map((e) => ({ ...e })) : [],
    edgeTierOverrides: ov.edgeTierOverrides ? { ...ov.edgeTierOverrides } : {},
  };
}

function makeEdgeId(a: string, b: string): string {
  return a < b ? `${a}__${b}` : `${b}__${a}`;
}

function getTierWidth(tier: RoadTier): number {
  if (tier === 'primary') return 3;
  if (tier === 'secondary') return 2;
  return 2;
}

export function buildRoadGraph(
  settlements: Iterable<SettlementDefinition>,
  overrides?: RoadGraphOverrides
): RoadGraph {
  const nodes: RoadNode[] = [];
  const nodesById: Record<string, RoadNode> = {};

  for (const s of settlements) {
    if (s.zLevel !== 0) continue;
    const tierRank: 1 | 2 | 3 =
      s.type === 'metropolis' || s.type === 'city' ? 3 : s.type === 'town' ? 2 : 1;
    const node: RoadNode = {
      id: s.id,
      settlementId: s.id,
      name: s.name,
      worldX: s.chunkX * 100 + s.centerX,
      worldY: s.chunkY * 100 + s.centerY,
      zLevel: s.zLevel,
      type: s.type,
      factionId: s.factionId,
      tierRank,
    };
    nodes.push(node);
    nodesById[node.id] = node;
  }

  const edgesMap = new Map<string, RoadEdge>();
  const removed = new Set(overrides?.removedEdgeIds || []);

  if (nodes.length >= 2) {
    // Prim's MST garantindo conectividade global mínima
    const connected = new Set<string>([nodes[0].id]);
    while (connected.size < nodes.length) {
      let bestDist = Infinity;
      let bestPair: [RoadNode, RoadNode] | null = null;

      for (const aId of connected) {
        const a = nodesById[aId];
        for (const b of nodes) {
          if (connected.has(b.id)) continue;
          const d = Math.hypot(a.worldX - b.worldX, a.worldY - b.worldY);
          if (d < bestDist) {
            bestDist = d;
            bestPair = [a, b];
          }
        }
      }

      if (!bestPair) break;
      const [u, v] = bestPair;
      connected.add(v.id);
      const edgeId = makeEdgeId(u.id, v.id);
      if (!removed.has(edgeId)) {
        const isMajor =
          u.type === 'metropolis' ||
          v.type === 'metropolis' ||
          u.type === 'city' ||
          v.type === 'city';
        const defaultTier: RoadTier = isMajor ? 'primary' : bestDist > 160 ? 'trail' : 'secondary';
        const tier = overrides?.edgeTierOverrides?.[edgeId] || defaultTier;
        edgesMap.set(edgeId, {
          id: edgeId,
          fromId: u.id < v.id ? u.id : v.id,
          toId: u.id < v.id ? v.id : u.id,
          tier,
          widthTiles: getTierWidth(tier),
          lengthTiles: Math.round(bestDist),
          seed: Math.abs(Math.round(u.worldX * 31 + v.worldY * 17)) || 7,
        });
      }
    }

    // Ciclos extras para rotas secundárias curtas
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const u = nodes[i];
        const v = nodes[j];
        const d = Math.hypot(u.worldX - v.worldX, u.worldY - v.worldY);
        if (d <= 155) {
          const edgeId = makeEdgeId(u.id, v.id);
          if (!edgesMap.has(edgeId) && !removed.has(edgeId)) {
            const tier = overrides?.edgeTierOverrides?.[edgeId] || 'secondary';
            edgesMap.set(edgeId, {
              id: edgeId,
              fromId: u.id < v.id ? u.id : v.id,
              toId: u.id < v.id ? v.id : u.id,
              tier,
              widthTiles: getTierWidth(tier),
              lengthTiles: Math.round(d),
              seed: Math.abs(Math.round(u.worldX * 19 + v.worldY * 29)) || 13,
            });
          }
        }
      }
    }
  }

  // Aplicar arestas forçadas pelo editor
  for (const forced of overrides?.forcedEdges || []) {
    const u = nodesById[forced.fromId];
    const v = nodesById[forced.toId];
    if (!u || !v || u.id === v.id) continue;
    const edgeId = makeEdgeId(u.id, v.id);
    if (removed.has(edgeId)) continue;
    const tier = overrides?.edgeTierOverrides?.[edgeId] || forced.tier;
    const dist = Math.round(Math.hypot(u.worldX - v.worldX, u.worldY - v.worldY));
    edgesMap.set(edgeId, {
      id: edgeId,
      fromId: u.id < v.id ? u.id : v.id,
      toId: u.id < v.id ? v.id : u.id,
      tier,
      widthTiles: getTierWidth(tier),
      lengthTiles: dist,
      seed: Math.abs(Math.round(u.worldX * 13 + v.worldY * 41)) || 23,
    });
  }

  return {
    nodes,
    nodesById,
    edges: Array.from(edgesMap.values()),
  };
}

export function sampleRoadEdgeWaypoints(
  edge: RoadEdge,
  nodesById: Record<string, RoadNode>,
  segments: number = 12
): Array<{ x: number; y: number }> {
  const from = nodesById[edge.fromId];
  const to = nodesById[edge.toId];
  if (!from || !to) return [];

  const dx = to.worldX - from.worldX;
  const dy = to.worldY - from.worldY;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const curveAmp = Math.min(18, len * 0.08) * ((edge.seed % 2 === 0 ? 1 : -1));

  const pts: Array<{ x: number; y: number }> = [];
  const count = Math.max(2, segments);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const arc = Math.sin(t * Math.PI) * curveAmp;
    pts.push({
      x: Math.round(from.worldX + dx * t + nx * arc),
      y: Math.round(from.worldY + dy * t + ny * arc),
    });
  }
  return pts;
}

export function getRoadInfoAtTile(
  wx: number,
  wy: number,
  graph: RoadGraph
): { onRoad: boolean; tier: RoadTier | null } {
  for (const edge of graph.edges) {
    const from = graph.nodesById[edge.fromId];
    const to = graph.nodesById[edge.toId];
    if (!from || !to) continue;
    const minX = Math.min(from.worldX, to.worldX) - 24;
    const maxX = Math.max(from.worldX, to.worldX) + 24;
    const minY = Math.min(from.worldY, to.worldY) - 24;
    const maxY = Math.max(from.worldY, to.worldY) + 24;
    if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;

    const pts = sampleRoadEdgeWaypoints(edge, graph.nodesById, Math.max(10, Math.floor(edge.lengthTiles / 8)));
    const halfW = edge.tier === 'primary' ? 1.5 : 1.0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const l2 = vx * vx + vy * vy;
      const proj = l2 > 0 ? Math.max(0, Math.min(1, ((wx - a.x) * vx + (wy - a.y) * vy) / l2)) : 0;
      const px = a.x + proj * vx;
      const py = a.y + proj * vy;
      if (Math.hypot(wx - px, wy - py) <= halfW) {
        return { onRoad: true, tier: edge.tier };
      }
    }
  }
  return { onRoad: false, tier: null };
}
