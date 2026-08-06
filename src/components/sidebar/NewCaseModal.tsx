import { useState } from 'react';
import { Modal } from '../common/Modal';
import { useStore } from '../../lib/store';

export function NewCaseModal({ onClose }: { onClose: () => void }) {
  const createCase = useStore((s) => s.createCase);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  return (
    <Modal title="New case" onClose={onClose}>
      <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">Case name</label>
      <input
        autoFocus
        className="mb-3 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Operation Blackwater"
      />
      <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">Description</label>
      <textarea
        className="mb-4 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        rows={3}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          Cancel
        </button>
        <button
          onClick={() => {
            if (!name.trim()) return;
            createCase(name.trim(), description.trim());
            onClose();
          }}
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900"
        >
          Create case
        </button>
      </div>
    </Modal>
  );
}
