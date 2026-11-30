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
  const selectConnection = useStore((s) => s.selectConnection);
  // Confirmed (or unset) keeps the type's own line style; suspected is dotted;
  // disproven fades out and strikes through its label.
  const confidence = connection.confidence ?? 'confirmed';
  const dash = confidence === 'suspected' ? '2 5' : relType?.dashed ? '6 4' : undefined;
  const opacity = data?.dimmed ? 0.1 : confidence === 'disproven' ? 0.4 : 1;
  const width = (selected || data?.lit ? 2.75 : 1.75) * (confidence === 'suspected' ? 1.15 : 1);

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
          strokeWidth: width,
          strokeDasharray: dash,
          strokeLinecap: confidence === 'suspected' ? 'round' : undefined,
          opacity,
          transition: 'opacity 200ms ease',
        }}
      />
      <EdgeLabelRenderer>
        <div
          className="cb-edge-label nodrag nopan absolute rounded-full border bg-white px-2 py-0.5 text-[10px] font-medium shadow-sm dark:bg-neutral-800"
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            ['--rel-color' as string]: color,
            // The label renderer turns pointer events off; labels are a natural click target for the connection.
            pointerEvents: 'all',
            cursor: 'pointer',
            borderColor: color,
            borderStyle: confidence === 'suspected' ? 'dashed' : 'solid',
            color,
            opacity: data?.dimmed ? 0.15 : confidence === 'disproven' ? 0.55 : 1,
            textDecoration: confidence === 'disproven' ? 'line-through' : undefined,
          }}
          onClick={() => selectConnection(id)}
          title={confidence === 'confirmed' ? undefined : `${confidence[0].toUpperCase()}${confidence.slice(1)}`}
        >
          {confidence === 'suspected' ? '? ' : ''}
          {relType?.name ?? 'related'}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
