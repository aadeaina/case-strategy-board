import { useState } from 'react';
import { Modal } from '../common/Modal';
import { useStore } from '../../lib/store';
import { PRESETS, BLANK_PRESET } from '../../lib/presets';
import { ICONS } from '../../lib/icons';

const ALL_PRESETS = [...PRESETS, BLANK_PRESET];

export function NewCaseModal({ onClose }: { onClose: () => void }) {
  const createCase = useStore((s) => s.createCase);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [presetId, setPresetId] = useState(PRESETS[0]?.id ?? 'blank');

  return (
    <Modal title="New board" onClose={onClose} width={480}>
      <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">Board name</label>
      <input
        autoFocus
        className="cb-input mb-3 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Q3 Feature Discovery"
      />
      <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">Description</label>
      <textarea
        className="cb-input mb-4 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
        rows={2}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      <label className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
        Start from a template
      </label>
      <div className="mb-4 grid max-h-64 grid-cols-1 gap-1.5 overflow-y-auto pr-1">
        {ALL_PRESETS.map((preset) => {
          const previewIcon = preset.entityTypes[0];
          const Icon = previewIcon ? ICONS[previewIcon.icon] : null;
          return (
            <button
              key={preset.id}
              onClick={() => setPresetId(preset.id)}
              className={`flex items-start gap-2.5 rounded-md border px-3 py-2 text-left ${
                presetId === preset.id
                  ? 'border-neutral-900 bg-neutral-50 dark:border-white dark:bg-neutral-800'
                  : 'border-neutral-200 hover:border-neutral-300 dark:border-neutral-700'
              }`}
            >
              <div
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                style={{ background: previewIcon?.color ?? '#9ca3af' }}
              >
                {Icon ? <Icon size={13} color="white" /> : null}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-800 dark:text-neutral-100">{preset.name}</p>
                <p className="text-xs text-neutral-400">{preset.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
          Cancel
        </button>
        <button
          onClick={() => {
            if (!name.trim()) return;
            createCase(name.trim(), description.trim(), presetId);
            onClose();
          }}
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900"
        >
          Create board
        </button>
      </div>
    </Modal>
  );
}
