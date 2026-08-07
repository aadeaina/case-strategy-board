import { useMemo, useState, useCallback } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  ConnectionMode,
  type NodeTypes,
  type EdgeTypes,
  type NodeChange,
  type Connection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useStore } from '../../lib/store';
import type { Peer } from '../../lib/collab';
import { EntityNode } from './EntityNode';
import { RelationshipEdge } from './RelationshipEdge';
import { ConnectionModal } from './ConnectionModal';
import type { EntityFlowNode, RelationshipFlowEdge } from '../../lib/flowTypes';

const nodeTypes: NodeTypes = { entity: EntityNode };
const edgeTypes: EdgeTypes = { relationship: RelationshipEdge };

export function BoardView({ peers = [] }: { peers?: Peer[] }) {
  const activeCaseId = useStore((s) => s.activeCaseId);
  const allEntities = useStore((s) => s.entities);
  const allConnections = useStore((s) => s.connections);
  const entities = useMemo(() => allEntities.filter((e) => e.caseId === activeCaseId), [allEntities, activeCaseId]);
  const connections = useMemo(
    () => allConnections.filter((c) => c.caseId === activeCaseId),
    [allConnections, activeCaseId],
  );
  const searchQuery = useStore((s) => s.searchQuery.trim().toLowerCase());
  const moveEntity = useStore((s) => s.moveEntity);
  const selectEntity = useStore((s) => s.selectEntity);
  const selectConnection = useStore((s) => s.selectConnection);
  const selectedEntityId = useStore((s) => s.selectedEntityId);
  const selectedConnectionId = useStore((s) => s.selectedConnectionId);

  const [pendingConnection, setPendingConnection] = useState<{ source: string; target: string } | null>(null);

  const matchesSearch = useCallback(
    (name: string, description: string) =>
      !searchQuery || name.toLowerCase().includes(searchQuery) || description.toLowerCase().includes(searchQuery),
    [searchQuery],
  );

  const peerColorsByEntity = useMemo(() => {
    const map = new Map<string, string[]>();
    peers.forEach((p) => {
      if (!p.selectedEntityId) return;
      if (!map.has(p.selectedEntityId)) map.set(p.selectedEntityId, []);
      map.get(p.selectedEntityId)!.push(p.color);
    });
    return map;
  }, [peers]);

  const nodes: EntityFlowNode[] = useMemo(
    () =>
      entities.map((entity) => ({
        id: entity.id,
        type: 'entity',
        position: entity.position,
        data: { entity, peerColors: peerColorsByEntity.get(entity.id) ?? [] },
        selected: entity.id === selectedEntityId,
        style: { opacity: matchesSearch(entity.name, entity.description) ? 1 : 0.25 },
      })),
    [entities, selectedEntityId, matchesSearch, peerColorsByEntity],
  );

  const edges: RelationshipFlowEdge[] = useMemo(
    () =>
      connections.map((connection) => ({
        id: connection.id,
        source: connection.sourceId,
        target: connection.targetId,
        type: 'relationship',
        data: { connection },
        selected: connection.id === selectedConnectionId,
      })),
    [connections, selectedConnectionId],
  );

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      changes.forEach((change) => {
        if (change.type === 'position' && change.position) {
          moveEntity(change.id, change.position);
        }
      });
    },
    [moveEntity],
  );

  const onConnect = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target || connection.source === connection.target) return;
    setPendingConnection({ source: connection.source, target: connection.target });
  }, []);

  return (
    <div className="relative h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onConnect={onConnect}
        connectionMode={ConnectionMode.Loose}
        onNodeClick={(_, node) => selectEntity(node.id)}
        onEdgeClick={(_, edge) => selectConnection(edge.id)}
        onPaneClick={() => {
          selectEntity(null);
          selectConnection(null);
        }}
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="var(--board-dot)" />
        <Controls showInteractive={false} />
        <MiniMap pannable zoomable className="!bg-white dark:!bg-neutral-800" />
      </ReactFlow>

      {pendingConnection && (
        <ConnectionModal
          sourceId={pendingConnection.source}
          targetId={pendingConnection.target}
          onDone={() => setPendingConnection(null)}
        />
      )}
    </div>
  );
}
