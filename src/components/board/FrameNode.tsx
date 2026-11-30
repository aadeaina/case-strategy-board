import { memo, useState } from 'react';
import { NodeResizer, type NodeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import { useStore } from '../../lib/store';
import type { GroupFlowNode } from '../../lib/flowTypes';

const FRAME_COLORS = ['#64748b', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6'];

/** A labelled frame. Dragging it carries the entities inside along (see moveGroup in the store). */
function FrameNodeInner({ data, selected }: NodeProps<GroupFlowNode>) {
  const { group } = data;
  const updateGroup = useStore((s) => s.updateGroup);
  const deleteGroup = useStore((s) => s.deleteGroup);
  const [editing, setEditing] = useState(false);

  return (
    <div
      className="cb-frame h-full w-full rounded-2xl border-2 border-dashed"
      style={{
        ['--frame-color' as string]: group.color,
        borderColor: `${group.color}66`,
        background: `${group.color}0d`,
      }}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={240}
        minHeight={160}
        color={group.color}
        onResizeEnd={(_, p) => updateGroup(group.id, { position: { x: p.x, y: p.y }, size: { width: p.width, height: p.height } })}
      />
      <div className="flex items-center gap-1.5 px-3 pt-2">
        {editing ? (
          <input
            autoFocus
            defaultValue={group.label}
            aria-label="Frame label"
            className="nodrag cb-input w-48 rounded border border-neutral-300 bg-white px-1.5 py-0.5 text-sm font-semibold dark:border-neutral-600 dark:bg-neutral-800"
            onBlur={(e) => {
              updateGroup(group.id, { label: e.target.value.trim() || 'Untitled frame' });
              setEditing(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur();
            }}
          />
        ) : (
          <button
            className="cb-frame-label rounded px-1 text-sm font-semibold"
            style={{ color: group.color }}
            onDoubleClick={() => setEditing(true)}
            title="Double-click to rename"
          >
            {group.label}
          </button>
        )}
        {selected && (
          <div className="nodrag ml-auto flex items-center gap-1">
            {FRAME_COLORS.map((c) => (
              <button
                key={c}
                aria-label={`Frame colour ${c}`}
                onClick={() => updateGroup(group.id, { color: c })}
                className="h-3.5 w-3.5 rounded-full ring-offset-1"
                style={{ background: c, boxShadow: c === group.color ? `0 0 0 2px ${c}55` : undefined }}
              />
            ))}
            <button
              aria-label="Delete frame"
              title="Delete frame (keeps its entities)"
              onClick={() => deleteGroup(group.id)}
              className="ml-1 rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800"
            >
              <X size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export const FrameNode = memo(FrameNodeInner);
