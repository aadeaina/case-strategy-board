import { useState } from 'react';
import { Modal } from '../common/Modal';
import { useStore } from '../../lib/store';

export function ConnectionModal({
  sourceId,
  targetId,
  onDone,
}: {
  sourceId: string;
  targetId: string;
  onDone: () => void;
}) {
  const relationshipTypes = useStore(
    (s) => s.cases.find((c) => c.id === s.activeCaseId)?.relationshipTypes ?? [],
  );
  const entities = useStore((s) => s.entities);
  const addConnection = useStore((s) => s.addConnection);
  const updateConnection = useStore((s) => s.updateConnection);

  const [relTypeId, setRelTypeId] = useState(relationshipTypes[0]?.id ?? '');
  const [note, setNote] = useState('');

  const source = entities.find((e) => e.id === sourceId);
  const target = entities.find((e) => e.id === targetId);

  return (
    <Modal title="Label this connection" onClose={onDone}>
      <p className="mb-3 text-xs text-neutral-500 dark:text-neutral-400">
        <span className="font-semibold">{source?.name}</span> &rarr; <span className="font-semibold">{target?.name}</span>
      </p>

      <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
        Relationship type
      </label>
      <select
        className="cb-input mb-3 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        value={relTypeId}
        onChange={(e) => setRelTypeId(e.target.value)}
      >
        {relationshipTypes.map((rt) => (
          <option key={rt.id} value={rt.id}>
            {rt.name}
          </option>
        ))}
      </select>

      <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">Note (optional)</label>
      <textarea
        className="cb-input mb-4 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        rows={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="e.g. Seen together on security footage, 11:40pm"
      />

      <div className="flex justify-end gap-2">
        <button
          onClick={onDone}
          className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          Cancel
        </button>
        <button
          onClick={() => {
            if (!relTypeId) return;
            addConnection(sourceId, targetId, relTypeId);
            const newConn = useStore.getState().connections.slice(-1)[0];
            if (note && newConn) updateConnection(newConn.id, { note });
            onDone();
          }}
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900"
        >
          Link entities
        </button>
      </div>
    </Modal>
  );
}
