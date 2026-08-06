import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import { useStore } from '../../lib/store';
import type { RelationshipFlowEdge } from '../../lib/flowTypes';

export function RelationshipEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps<RelationshipFlowEdge>) {
  const connection = data!.connection;
  const relType = useStore((s) =>
    s.cases.find((c) => c.id === connection.caseId)?.relationshipTypes.find((r) => r.id === connection.relationshipTypeId),
  );
  const color = relType?.color ?? '#64748b';

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  return (
    <>
      <defs>
        <marker
          id={`arrow-${id}`}
          markerWidth="10"
          markerHeight="10"
          refX="8"
          refY="3"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d="M0,0 L0,6 L9,3 z" fill={color} />
        </marker>
      </defs>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={relType?.directional ? `url(#arrow-${id})` : undefined}
        style={{
          stroke: color,
          strokeWidth: selected ? 2.5 : 1.75,
          strokeDasharray: relType?.dashed ? '6 4' : undefined,
        }}
      />
      <EdgeLabelRenderer>
        <div
          className="nodrag nopan absolute rounded-full border bg-white px-2 py-0.5 text-[10px] font-medium shadow-sm dark:bg-neutral-800"
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            borderColor: color,
            color,
          }}
        >
          {relType?.name ?? 'related'}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
