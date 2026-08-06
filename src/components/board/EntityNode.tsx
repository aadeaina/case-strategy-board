import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { useStore } from '../../lib/store';
import { EntityCard } from './EntityCard';
import type { EntityFlowNode } from '../../lib/flowTypes';

const handleStyle = (color: string) => ({
  width: 10,
  height: 10,
  background: color,
  border: '2px solid white',
});

function EntityNodeInner({ data, selected }: NodeProps<EntityFlowNode>) {
  const entity = data.entity;
  const entityType = useStore((s) =>
    s.cases.find((c) => c.id === entity.caseId)?.entityTypes.find((t) => t.id === entity.typeId),
  );
  const color = entityType?.color ?? '#64748b';

  return (
    <div className="relative">
      {(
        [
          ['top', Position.Top],
          ['right', Position.Right],
          ['bottom', Position.Bottom],
          ['left', Position.Left],
        ] as const
      ).map(([side, position]) => (
        <Handle key={side} id={side} type="source" position={position} style={handleStyle(color)} />
      ))}

      <EntityCard entity={entity} selected={selected} />

      {entity.dateISO ? (
        <p className="absolute -bottom-4 left-0 text-[10px] font-medium text-neutral-400 dark:text-neutral-500">
          {entity.dateISO}
        </p>
      ) : null}
    </div>
  );
}

export const EntityNode = memo(EntityNodeInner);
