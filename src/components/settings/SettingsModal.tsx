import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useStore } from '../../lib/store';
import { fetchAiStatus, type AiStatus } from '../../lib/ai/client';
import { ICONS, ICON_NAMES } from '../../lib/icons';
import type { CustomFieldDef } from '../../lib/types';

type Tab = 'entity-types' | 'relationship-types' | 'preferences';

const inputClass =
  'cb-input rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100';

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('entity-types');
  const activeCase = useStore((s) => s.cases.find((c) => c.id === s.activeCaseId));

  return (
    <Modal title={`Board configuration — ${activeCase?.name ?? ''}`} onClose={onClose} width={640}>
      <div className="mb-4 flex gap-1 border-b border-neutral-200 dark:border-neutral-700">
        {(
          [
            ['entity-types', 'Entity types'],
            ['relationship-types', 'Relationship types'],
            ['preferences', 'Preferences'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3 py-2 text-sm font-medium ${
              tab === id
                ? 'border-b-2 border-neutral-900 text-neutral-900 dark:border-white dark:text-white'
                : 'text-neutral-400 hover:text-neutral-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeCase && tab === 'entity-types' && <EntityTypesTab caseId={activeCase.id} />}
      {activeCase && tab === 'relationship-types' && <RelationshipTypesTab caseId={activeCase.id} />}
      {tab === 'preferences' && <PreferencesTab />}
    </Modal>
  );
}

function EntityTypesTab({ caseId }: { caseId: string }) {
  const entityTypes = useStore((s) => s.cases.find((c) => c.id === caseId)?.entityTypes ?? []);
  const addEntityType = useStore((s) => s.addEntityType);
  const updateEntityType = useStore((s) => s.updateEntityType);
  const deleteEntityType = useStore((s) => s.deleteEntityType);

  return (
    <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
      {entityTypes.map((type) => {
        const Icon = ICONS[type.icon];
        return (
          <div key={type.id} className="rounded-lg border border-neutral-200 p-3 dark:border-neutral-700">
            <div className="mb-2 flex items-center gap-2">
              <input
                type="color"
                value={type.color}
                onChange={(e) => updateEntityType(caseId, type.id, { color: e.target.value })}
                className="h-7 w-7 shrink-0 cursor-pointer rounded border border-neutral-300"
              />
              <select
                className={`${inputClass} shrink-0`}
                value={type.icon}
                onChange={(e) => updateEntityType(caseId, type.id, { icon: e.target.value as typeof type.icon })}
              >
                {ICON_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <Icon size={16} style={{ color: type.color }} />
              <input
                className={`${inputClass} flex-1`}
                value={type.name}
                onChange={(e) => updateEntityType(caseId, type.id, { name: e.target.value })}
              />
              <button
                onClick={() => deleteEntityType(caseId, type.id)}
                className="rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
              >
                <Trash2 size={15} />
              </button>
            </div>

            <CustomFieldsEditor
              fields={type.fields}
              onChange={(fields) => updateEntityType(caseId, type.id, { fields })}
            />
          </div>
        );
      })}

      <button
        onClick={() =>
          addEntityType(caseId, { name: 'New type', color: '#6366f1', icon: 'circle', fields: [] })
        }
        className="flex items-center gap-1.5 rounded-md border border-dashed border-neutral-300 px-3 py-2 text-sm text-neutral-500 hover:border-neutral-400 hover:text-neutral-700 dark:border-neutral-600"
      >
        <Plus size={14} /> Add entity type
      </button>
    </div>
  );
}

function CustomFieldsEditor({
  fields,
  onChange,
}: {
  fields: CustomFieldDef[];
  onChange: (fields: CustomFieldDef[]) => void;
}) {
  return (
    <div className="ml-9 space-y-1.5">
      {fields.map((f, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <input
            className={`${inputClass} w-28 text-xs`}
            placeholder="key"
            value={f.key}
            onChange={(e) => {
              const next = [...fields];
              next[i] = { ...f, key: e.target.value };
              onChange(next);
            }}
          />
          <input
            className={`${inputClass} flex-1 text-xs`}
            placeholder="Field label"
            value={f.label}
            onChange={(e) => {
              const next = [...fields];
              next[i] = { ...f, label: e.target.value };
              onChange(next);
            }}
          />
          <button
            onClick={() => onChange(fields.filter((_, idx) => idx !== i))}
            className="text-neutral-300 hover:text-red-500"
          >
            <X size={13} />
          </button>
        </div>
      ))}
      <button
        onClick={() => onChange([...fields, { key: '', label: '' }])}
        className="flex items-center gap-1 text-xs text-neutral-400 hover:text-neutral-600"
      >
        <Plus size={12} /> custom field
      </button>
    </div>
  );
}

function RelationshipTypesTab({ caseId }: { caseId: string }) {
  const relationshipTypes = useStore((s) => s.cases.find((c) => c.id === caseId)?.relationshipTypes ?? []);
  const addRelationshipType = useStore((s) => s.addRelationshipType);
  const updateRelationshipType = useStore((s) => s.updateRelationshipType);
  const deleteRelationshipType = useStore((s) => s.deleteRelationshipType);

  return (
    <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
      {relationshipTypes.map((rt) => (
        <div
          key={rt.id}
          className="flex items-center gap-2 rounded-lg border border-neutral-200 p-2.5 dark:border-neutral-700"
        >
          <input
            type="color"
            value={rt.color}
            onChange={(e) => updateRelationshipType(caseId, rt.id, { color: e.target.value })}
            className="h-7 w-7 shrink-0 cursor-pointer rounded border border-neutral-300"
          />
          <input
            className={`${inputClass} flex-1`}
            value={rt.name}
            onChange={(e) => updateRelationshipType(caseId, rt.id, { name: e.target.value })}
          />
          <label className="flex shrink-0 items-center gap-1 text-xs text-neutral-500">
            <input
              type="checkbox"
              checked={rt.dashed}
              onChange={(e) => updateRelationshipType(caseId, rt.id, { dashed: e.target.checked })}
            />
            dashed
          </label>
          <label className="flex shrink-0 items-center gap-1 text-xs text-neutral-500">
            <input
              type="checkbox"
              checked={rt.directional}
              onChange={(e) => updateRelationshipType(caseId, rt.id, { directional: e.target.checked })}
            />
            directional
          </label>
          <button
            onClick={() => deleteRelationshipType(caseId, rt.id)}
            className="rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}

      <button
        onClick={() =>
          addRelationshipType(caseId, { name: 'New relationship', color: '#6366f1', dashed: false, directional: false })
        }
        className="flex items-center gap-1.5 rounded-md border border-dashed border-neutral-300 px-3 py-2 text-sm text-neutral-500 hover:border-neutral-400 hover:text-neutral-700 dark:border-neutral-600"
      >
        <Plus size={14} /> Add relationship type
      </button>
    </div>
  );
}

function PreferencesTab() {
  const officerName = useStore((s) => s.officerName);
  const setOfficerName = useStore((s) => s.setOfficerName);
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const collabEnabled = useStore((s) => s.collabEnabled);
  const setCollabEnabled = useStore((s) => s.setCollabEnabled);
  const syncServerUrl = useStore((s) => s.syncServerUrl);
  const setSyncServerUrl = useStore((s) => s.setSyncServerUrl);

  return (
    <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
          Your name
        </label>
        <p className="mb-1 text-[11px] text-neutral-400">
          Attached to every entity and connection you create, for attribution.
        </p>
        <input
          className={`${inputClass} w-full`}
          value={officerName}
          onChange={(e) => setOfficerName(e.target.value)}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">Theme</label>
        <div className="flex gap-2">
          {(['light', 'dark'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTheme(t)}
              className={`rounded-md border px-3 py-1.5 text-sm capitalize ${
                theme === t
                  ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
                  : 'border-neutral-300 text-neutral-600 dark:border-neutral-600 dark:text-neutral-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-neutral-200 pt-4 dark:border-neutral-700">
        <label className="mb-1 flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-neutral-300">
          <input
            type="checkbox"
            checked={collabEnabled}
            onChange={(e) => setCollabEnabled(e.target.checked)}
          />
          Live collaboration
        </label>
        <p className="mb-2 text-[11px] text-neutral-400">
          Syncs this board in real time with anyone else pointed at the same sync server — a small process you
          run yourself (see <code className="rounded bg-neutral-100 px-1 dark:bg-neutral-800">server/sync-server.mjs</code>
          {' '}or the included Docker setup). No third-party service is involved; nothing leaves your infrastructure.
        </p>
        {collabEnabled && (
          <input
            className={`${inputClass} w-full`}
            value={syncServerUrl}
            onChange={(e) => setSyncServerUrl(e.target.value)}
            placeholder="ws://localhost:1234"
          />
        )}
      </div>

      <AiPreferences />
    </div>
  );
}

function AiPreferences() {
  const aiProvider = useStore((s) => s.aiProvider);
  const setAiProvider = useStore((s) => s.setAiProvider);
  const ollamaModel = useStore((s) => s.ollamaModel);
  const setOllamaModel = useStore((s) => s.setOllamaModel);
  const [status, setStatus] = useState<AiStatus | null | 'loading'>('loading');

  useEffect(() => {
    let live = true;
    fetchAiStatus().then((st) => {
      if (!live) return;
      setStatus(st);
      // Pick the first local model so Ollama works without another click.
      if (st?.ollama.models.length && !useStore.getState().ollamaModel) setOllamaModel(st.ollama.models[0]);
    });
    return () => {
      live = false;
    };
  }, [setOllamaModel]);

  const st = status === 'loading' ? null : status;
  const statusLine =
    status === 'loading'
      ? 'Checking the AI server…'
      : !st
        ? 'AI server not running. Start it with npm run ai-server.'
        : aiProvider === 'claude'
          ? st.claude.configured
            ? `Ready: ${st.claude.model}.`
            : 'The AI server has no Claude credentials. Set ANTHROPIC_API_KEY where it runs.'
          : aiProvider === 'ollama'
            ? st.ollama.reachable
              ? `Ollama is running with ${st.ollama.models.length} model${st.ollama.models.length === 1 ? '' : 's'}.`
              : 'Ollama is not reachable from the AI server.'
            : 'AI features are hidden.';
  const ok = st && ((aiProvider === 'claude' && st.claude.configured) || (aiProvider === 'ollama' && st.ollama.reachable));

  return (
    <div className="border-t border-neutral-200 pt-4 dark:border-neutral-700">
      <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">AI assistant</label>
      <p className="mb-2 text-[11px] text-neutral-400">
        Powers extraction, questions, board review and briefings. Requests go through the AI server
        (<code className="rounded bg-neutral-100 px-1 dark:bg-neutral-800">server/ai-server.mjs</code>), which holds the credentials.
      </p>
      <div className="mb-2 flex gap-2">
        {(
          [
            ['claude', 'Claude'],
            ['ollama', 'Local (Ollama)'],
            ['off', 'Off'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setAiProvider(id)}
            aria-pressed={aiProvider === id}
            className={`rounded-md border px-3 py-1.5 text-sm ${
              aiProvider === id
                ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900'
                : 'border-neutral-300 text-neutral-600 dark:border-neutral-600 dark:text-neutral-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {aiProvider === 'ollama' && (
        <select
          aria-label="Ollama model"
          className={`${inputClass} mb-2 w-full`}
          value={ollamaModel}
          onChange={(e) => setOllamaModel(e.target.value)}
        >
          {!st?.ollama.models.includes(ollamaModel) && <option value={ollamaModel}>{ollamaModel || 'Choose a model'}</option>}
          {st?.ollama.models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      )}
      <p className={`text-[11px] ${ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-neutral-500'}`}>{statusLine}</p>
    </div>
  );
}
