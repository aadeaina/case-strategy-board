import { useMemo, useState, useCallback, useEffect, useRef } from 'react';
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
  type FitViewOptions,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useStore } from '../../lib/store';
import { neighborhood, shortestPath, autoLayout } from '../../lib/graph';
import { FrameNode } from './FrameNode';
import { BoardTools } from './BoardTools';
import type { Peer } from '../../lib/collab';
import { EntityNode } from './EntityNode';
import { RelationshipEdge } from './RelationshipEdge';
import { ConnectionModal } from './ConnectionModal';
import {
  GROUP_NODE_PREFIX,
  type BoardFlowNode,
  type EntityFlowNode,
  type GroupFlowNode,
  type RelationshipFlowEdge,
} from '../../lib/flowTypes';
import type { EntityRecord } from '../../lib/types';
import { useSkin } from '../../lib/skin';

const nodeTypes: NodeTypes = { entity: EntityNode, frame: FrameNode };
const edgeTypes: EdgeTypes = { relationship: RelationshipEdge };

// In the Glass skin the sidebar and toolbar float over the canvas, so fitting
// the view has to leave room for them or nodes land under the chrome.
// Both leave room at the top for the floating board tools.
const GLASS_FIT: FitViewOptions = { padding: { top: '140px', left: '300px', right: '48px', bottom: '48px' }, maxZoom: 1.25 };
const CLASSIC_FIT: FitViewOptions = { padding: { top: '72px', left: '32px', right: '32px', bottom: '32px' }, maxZoom: 1.25 };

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
  const theme = useStore((s) => s.theme);
  const activeCase = useStore((s) => s.cases.find((c) => c.id === s.activeCaseId));
  const allGroups = useStore((s) => s.groups);
  const groups = useMemo(() => allGroups.filter((g) => g.caseId === activeCaseId), [allGroups, activeCaseId]);
  const moveGroup = useStore((s) => s.moveGroup);
  const addGroup = useStore((s) => s.addGroup);
  const applyLayout = useStore((s) => s.applyLayout);
  const filters = useStore((s) => s.filters);
  const highlight = useStore((s) => s.highlight);
  const setHighlight = useStore((s) => s.setHighlight);

  const skin = useSkin();
  const fitViewOptions = skin === 'glass' ? GLASS_FIT : CLASSIC_FIT;
  const flowRef = useRef<ReactFlowInstance<BoardFlowNode, RelationshipFlowEdge> | null>(null);
  // Refit when the board or skin changes. Skipped on an empty board: React Flow
  // queues a fitView until nodes exist, so it would fire on the first entity
  // added and zoom right into it.
  const hasContent = entities.length > 0 || groups.length > 0;
  useEffect(() => {
    if (hasContent) flowRef.current?.fitView({ ...fitViewOptions, duration: 300 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitViewOptions, activeCaseId]);

  // Clicking a node opens the inspector on the right: Glass floats it over the
  // canvas, Classic narrows the canvas to make room. Either way a node near the
  // right edge would end up hidden by the panel it just opened, so pan just far
  // enough to keep it in view. Only on an explicit click: entities added from
  // the palette are auto-selected too, and panning for each of those would slide
  // the whole board left one addition at a time.
  const keepClearOfInspector = useCallback(
    (id: string) => {
      const flow = flowRef.current;
      const node = flow?.getInternalNode(id);
      if (!flow || !node) return;
      const width = node.measured.width ?? 240;
      // Screen coordinates are unaffected by Classic's pane narrowing, so this
      // can run before that width transition finishes.
      const rightEdge = flow.flowToScreenPosition({
        x: node.internals.positionAbsolute.x + width,
        y: node.internals.positionAbsolute.y,
      }).x;
      // Panel width (Glass: 19rem plus its 12px gap; Classic: w-72) plus breathing room.
      const panelWidth = skin === 'glass' ? 19 * 16 + 12 : 18 * 16;
      const inspectorLeft = window.innerWidth - panelWidth - 24;
      if (rightEdge <= inspectorLeft) return;
      const viewport = flow.getViewport();
      flow.setViewport({ ...viewport, x: viewport.x - (rightEdge - inspectorLeft) }, { duration: 300 });
    },
    [skin],
  );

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

  // Nodes are controlled, so React Flow's measured sizes have to be kept and
  // passed back — without them the minimap has nothing to draw.
  const [measured, setMeasured] = useState<Record<string, { width: number; height: number }>>({});

  // Filters hide; highlights dim. Undated entities drop out once a date range is set.
  const passesFilters = useCallback(
    (e: EntityRecord) =>
      (filters.typeIds.length === 0 || filters.typeIds.includes(e.typeId)) &&
      (!filters.dateFrom || (e.dateISO !== undefined && e.dateISO >= filters.dateFrom)) &&
      (!filters.dateTo || (e.dateISO !== undefined && e.dateISO <= filters.dateTo)) &&
      (filters.origin === 'all' || (filters.origin === 'ai') === (e.origin === 'ai')),
    [filters],
  );
  const visibleIds = useMemo(() => new Set(entities.filter(passesFilters).map((e) => e.id)), [entities, passesFilters]);
  const litNodes = useMemo(() => (highlight ? new Set(highlight.nodeIds) : null), [highlight]);
  const litEdges = useMemo(() => (highlight ? new Set(highlight.edgeIds) : null), [highlight]);

  const nodes: BoardFlowNode[] = useMemo(() => {
    const frames: GroupFlowNode[] = groups.map((group) => ({
      id: GROUP_NODE_PREFIX + group.id,
      type: 'frame',
      position: group.position,
      style: { width: group.size.width, height: group.size.height },
      width: group.size.width,
      height: group.size.height,
      zIndex: -1,
      data: { group },
      selectable: true,
    }));
    const entityNodes: EntityFlowNode[] = entities.map((entity) => {
      const dimmedBySearch = !matchesSearch(entity.name, entity.description);
      const dimmedByHighlight = litNodes !== null && !litNodes.has(entity.id);
      return {
        id: entity.id,
        type: 'entity',
        position: entity.position,
        measured: measured[entity.id],
        hidden: !visibleIds.has(entity.id),
        data: { entity, peerColors: peerColorsByEntity.get(entity.id) ?? [] },
        selected: entity.id === selectedEntityId,
        className: litNodes?.has(entity.id) ? 'is-lit' : undefined,
        style: { opacity: dimmedByHighlight ? 0.18 : dimmedBySearch ? 0.25 : 1, transition: 'opacity 200ms ease' },
      };
    });
    return [...frames, ...entityNodes];
  }, [groups, entities, selectedEntityId, matchesSearch, peerColorsByEntity, measured, visibleIds, litNodes]);

  const edges: RelationshipFlowEdge[] = useMemo(
    () =>
      connections.map((connection) => ({
        id: connection.id,
        source: connection.sourceId,
        target: connection.targetId,
        type: 'relationship',
        hidden:
          !visibleIds.has(connection.sourceId) ||
          !visibleIds.has(connection.targetId) ||
          (filters.confidences.length > 0 && !filters.confidences.includes(connection.confidence ?? 'confirmed')),
        data: { connection, dimmed: litEdges !== null && !litEdges.has(connection.id), lit: litEdges?.has(connection.id) ?? false },
        selected: connection.id === selectedConnectionId,
      })),
    [connections, selectedConnectionId, visibleIds, filters.confidences, litEdges],
  );

  // ---- Focus and path tools -------------------------------------------------
  const [focusHops, setFocusHops] = useState<0 | 1 | 2>(0);
  const [pathPick, setPathPick] = useState<string[] | null>(null);
  const nameOf = useCallback((id: string) => entities.find((e) => e.id === id)?.name ?? 'entity', [entities]);

  // A highlight set elsewhere (an AI answer, clearing the chip) ends focus mode.
  useEffect(() => {
    if (highlight?.kind !== 'focus') setFocusHops(0);
  }, [highlight]);

  // Bring what an answer or a path lights up into view, clear of the assistant
  // panel along the bottom when it is open.
  const assistantOpen = useStore((s) => s.assistantOpen);
  useEffect(() => {
    const flow = flowRef.current;
    if (!flow || !highlight || highlight.kind === 'focus' || highlight.nodeIds.length === 0) return;
    const base = (typeof fitViewOptions.padding === 'object' ? fitViewOptions.padding : {}) as Record<string, `${number}px`>;
    flow.fitView({
      nodes: highlight.nodeIds.map((id) => ({ id })),
      padding: { ...base, top: base.top ?? '72px', bottom: assistantOpen ? '380px' : (base.bottom ?? '48px') },
      maxZoom: 1.1,
      duration: 400,
    });
    // Only when the highlight itself changes, not when the panel opens or closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlight]);

  const onFocus = () => {
    const next = focusHops === 0 ? 1 : focusHops === 1 ? 2 : 0;
    if (next === 0 || !selectedEntityId) {
      setFocusHops(0);
      setHighlight(null);
      return;
    }
    setFocusHops(next);
    const hood = neighborhood(selectedEntityId, connections, next);
    setHighlight({
      kind: 'focus',
      label: `Within ${next} link${next > 1 ? 's' : ''} of ${nameOf(selectedEntityId)}`,
      ...hood,
    });
  };

  const pickForPath = (id: string) => {
    const picked = [...(pathPick ?? []), id];
    if (picked.length < 2) {
      setPathPick(picked);
      setHighlight({ kind: 'path', label: `From ${nameOf(id)} to… (pick a second entity)`, nodeIds: picked, edgeIds: [] });
      return;
    }
    setPathPick(null);
    const path = shortestPath(picked[0], picked[1], connections);
    setHighlight(
      path
        ? {
            kind: 'path',
            label: `${nameOf(picked[0])} → ${nameOf(picked[1])}: ${path.edgeIds.length} link${path.edgeIds.length === 1 ? '' : 's'}`,
            ...path,
          }
        : { kind: 'path', label: `No connection between ${nameOf(picked[0])} and ${nameOf(picked[1])}`, nodeIds: picked, edgeIds: [] },
    );
  };

  // ---- Layout and frames ---------------------------------------------------
  const [layoutUndo, setLayoutUndo] = useState<Record<string, { x: number; y: number }> | null>(null);
  useEffect(() => {
    if (!layoutUndo) return;
    const t = setTimeout(() => setLayoutUndo(null), 10_000);
    return () => clearTimeout(t);
  }, [layoutUndo]);

  const onLayout = () => {
    const visible = entities.filter((e) => visibleIds.has(e.id));
    setLayoutUndo(Object.fromEntries(visible.map((e) => [e.id, e.position])));
    applyLayout(autoLayout(visible, connections, measured));
    setTimeout(() => flowRef.current?.fitView({ ...fitViewOptions, duration: 400 }), 50);
  };

  // New frames go in empty space below everything on the board (entities and
  // other frames), not on top of cards and edges, then the view widens to show it.
  const onAddFrame = () => {
    const flow = flowRef.current;
    const boxes = [
      ...entities.map((e) => ({ ...e.position, ...(measured[e.id] ?? { width: 240, height: 110 }) })),
      ...groups.map((g) => ({ ...g.position, ...g.size })),
    ];
    let position = { x: 0, y: 0 };
    if (boxes.length) {
      position = { x: Math.min(...boxes.map((b) => b.x)), y: Math.max(...boxes.map((b) => b.y + b.height)) + 80 };
    } else if (flow) {
      const pane = document.querySelector('.react-flow')?.getBoundingClientRect();
      if (pane) {
        const c = flow.screenToFlowPosition({ x: pane.x + pane.width / 2, y: pane.y + pane.height / 2 });
        position = { x: c.x - 280, y: c.y - 180 };
      }
    }
    addGroup('New frame', position);
    setTimeout(() => flowRef.current?.fitView({ ...fitViewOptions, duration: 400 }), 50);
  };

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const sizes: Record<string, { width: number; height: number }> = {};
      changes.forEach((change) => {
        if (change.type === 'position' && change.position && change.id.startsWith(GROUP_NODE_PREFIX)) {
          moveGroup(change.id.slice(GROUP_NODE_PREFIX.length), change.position);
        } else if (change.type === 'position' && change.position) {
          moveEntity(change.id, change.position);
        } else if (change.type === 'dimensions' && change.dimensions) {
          sizes[change.id] = change.dimensions;
        }
      });
      if (Object.keys(sizes).length > 0) setMeasured((prev) => ({ ...prev, ...sizes }));
    },
    [moveEntity, moveGroup],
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
        onNodeClick={(_, node) => {
          if (node.type === 'frame') return;
          if (pathPick) {
            pickForPath(node.id);
            return;
          }
          selectEntity(node.id);
          keepClearOfInspector(node.id);
        }}
        onEdgeClick={(_, edge) => selectConnection(edge.id)}
        onPaneClick={() => {
          selectEntity(null);
          selectConnection(null);
        }}
        fitView
        fitViewOptions={fitViewOptions}
        onInit={(instance) => {
          flowRef.current = instance;
        }}
        colorMode={theme}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="var(--board-dot)" />
        <Controls showInteractive={false} fitViewOptions={fitViewOptions} />
        {entities.length > 0 && (
        <MiniMap
          pannable
          zoomable
          nodeBorderRadius={6}
          nodeColor={(node) => {
            if (node.type === 'frame') return 'transparent';
            const typeId = (node as EntityFlowNode).data.entity.typeId;
            return activeCase?.entityTypes.find((t) => t.id === typeId)?.color ?? '#94a3b8';
          }}
        />
        )}
      </ReactFlow>

      <BoardTools
        focusHops={focusHops}
        onFocus={onFocus}
        pathMode={pathPick !== null}
        pathCount={pathPick?.length ?? 0}
        onTogglePath={() => {
          if (pathPick) {
            setPathPick(null);
            setHighlight(null);
          } else {
            setPathPick([]);
          }
        }}
        onLayout={onLayout}
        canUndoLayout={layoutUndo !== null}
        onUndoLayout={() => {
          if (layoutUndo) applyLayout(layoutUndo);
          setLayoutUndo(null);
        }}
        onAddFrame={onAddFrame}
      />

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
