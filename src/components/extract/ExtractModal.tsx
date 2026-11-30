import { useState } from 'react';
import { Sparkles, ShieldCheck, Wand2 } from 'lucide-react';
import { AiExtract } from './AiExtract';
import { Modal } from '../common/Modal';
import { useStore } from '../../lib/store';
import { extractCandidates, type EntityCandidate, type ConnectionCandidate } from '../../lib/extraction';

const KIND_LABEL: Record<EntityCandidate['kind'], string> = {
  name: 'Name',
  date: 'Date',
  amount: 'Amount',
  address: 'Address',
};

function guessTypeId(kind: EntityCandidate['kind'], entityTypes: { id: string; name: string }[]): string {
  const byKeyword = (keywords: string[]) =>
    entityTypes.find((t) => keywords.some((k) => t.name.toLowerCase().includes(k)))?.id;

  const guess =
    kind === 'name'
      ? byKeyword(['person', 'persona', 'character', 'stakeholder'])
      : kind === 'date'
        ? byKeyword(['event', 'milestone', 'plot'])
        : kind === 'amount'
          ? byKeyword(['deal', 'metric', 'evidence'])
          : byKeyword(['location', 'company', 'organization']);

  return guess ?? entityTypes[0]?.id ?? '';
}

export function ExtractModal({ onClose }: { onClose: () => void }) {
  const aiProvider = useStore((s) => s.aiProvider);
  const [mode, setMode] = useState<'ai' | 'pattern'>(aiProvider === 'off' ? 'pattern' : 'ai');
  return (
    <Modal title="Extract entities from text" onClose={onClose} width={680}>
      <div className="mb-3 flex gap-1" role="tablist" aria-label="Extraction method">
        {(
          [
            ['ai', 'With AI', Wand2],
            ['pattern', 'Pattern matching (offline)', ShieldCheck],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            role="tab"
            aria-selected={mode === id}
            onClick={() => setMode(id)}
            disabled={id === 'ai' && aiProvider === 'off'}
            title={id === 'ai' && aiProvider === 'off' ? 'Turn AI on in Settings → Preferences' : undefined}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 ${
              mode === id
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800'
            }`}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>
      {mode === 'ai' ? <AiExtract onClose={onClose} /> : <PatternExtract onClose={onClose} />}
    </Modal>
  );
}

function PatternExtract({ onClose }: { onClose: () => void }) {
  const activeCase = useStore((s) => s.cases.find((c) => c.id === s.activeCaseId));
  const bulkAddEntities = useStore((s) => s.bulkAddEntities);
  const bulkAddConnections = useStore((s) => s.bulkAddConnections);

  const entityTypes = activeCase?.entityTypes ?? [];
  const relationshipTypes = activeCase?.relationshipTypes ?? [];

  const [text, setText] = useState('');
  const [analyzed, setAnalyzed] = useState(false);
  const [entities, setEntities] = useState<EntityCandidate[]>([]);
  const [connections, setConnections] = useState<ConnectionCandidate[]>([]);
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [connectionIncluded, setConnectionIncluded] = useState<Record<string, boolean>>({});
  const [typeAssignment, setTypeAssignment] = useState<Record<string, string>>({});
  const [relAssignment, setRelAssignment] = useState<Record<string, string>>({});
  const [nameOverride, setNameOverride] = useState<Record<string, string>>({});

  const defaultRelType = relationshipTypes.find((r) => !r.directional)?.id ?? relationshipTypes[0]?.id ?? '';

  const handleAnalyze = () => {
    const result = extractCandidates(text);
    setEntities(result.entities);
    setConnections(result.connections);
    setIncluded(Object.fromEntries(result.entities.map((e) => [e.id, e.kind === 'name'])));
    setConnectionIncluded({});
    setTypeAssignment(Object.fromEntries(result.entities.map((e) => [e.id, guessTypeId(e.kind, entityTypes)])));
    setRelAssignment(Object.fromEntries(result.connections.map((c) => [c.id, defaultRelType])));
    setNameOverride({});
    setAnalyzed(true);
  };

  const handleAdd = () => {
    const acceptedEntities = entities.filter((e) => included[e.id]);
    const idMap = new Map<string, string>();

    const newIds = bulkAddEntities(
      acceptedEntities.map((e) => ({
        typeId: typeAssignment[e.id] || entityTypes[0]?.id || '',
        name: nameOverride[e.id] ?? e.text,
        description: `Extracted from pasted text (${KIND_LABEL[e.kind].toLowerCase()}).`,
        dateISO: e.dateISO,
      })),
    );
    acceptedEntities.forEach((e, i) => idMap.set(e.id, newIds[i]));

    const acceptedConnections = connections.filter(
      (c) => connectionIncluded[c.id] && idMap.has(c.sourceCandidateId) && idMap.has(c.targetCandidateId),
    );
    if (acceptedConnections.length > 0) {
      bulkAddConnections(
        acceptedConnections.map((c) => ({
          sourceId: idMap.get(c.sourceCandidateId)!,
          targetId: idMap.get(c.targetCandidateId)!,
          relationshipTypeId: relAssignment[c.id] || defaultRelType,
        })),
      );
    }

    onClose();
  };

  const acceptedCount = entities.filter((e) => included[e.id]).length;
  const acceptedConnCount = connections.filter((c) => connectionIncluded[c.id]).length;

  return (
    <>
      <div className="mb-3 flex items-start gap-2 rounded-md bg-neutral-50 p-2.5 text-[11px] text-neutral-500 dark:bg-neutral-800/50 dark:text-neutral-400">
        <ShieldCheck size={14} className="mt-0.5 shrink-0" />
        <span>
          Runs entirely in your browser with plain pattern matching — nothing you paste here is sent anywhere.
          Review every suggestion before adding it; this is a rough first pass, not a verified read.
        </span>
      </div>

      {!analyzed ? (
        <>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder="Paste a report, interview notes, or transcript…"
            className="cb-input mb-3 w-full rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm dark:border-neutral-600 dark:bg-neutral-800"
          />
          <div className="flex justify-end gap-2">
            <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              Cancel
            </button>
            <button
              onClick={handleAnalyze}
              disabled={!text.trim() || entityTypes.length === 0}
              className="flex items-center gap-1.5 rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-40 dark:bg-white dark:text-neutral-900"
            >
              <Sparkles size={14} /> Analyze
            </button>
          </div>
          {entityTypes.length === 0 && (
            <p className="mt-2 text-xs text-red-500">This board has no entity types yet — add some in Board configuration first.</p>
          )}
        </>
      ) : (
        <>
          {entities.length === 0 ? (
            <p className="py-4 text-center text-sm text-neutral-400">Nothing matched. Try pasting more descriptive text.</p>
          ) : (
            <div className="max-h-[50vh] space-y-4 overflow-y-auto pr-1">
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                  Candidate entities ({acceptedCount} selected)
                </p>
                <div className="space-y-1.5">
                  {entities.map((e) => (
                    <div key={e.id} className="flex items-center gap-2 rounded-md border border-neutral-200 p-2 dark:border-neutral-700">
                      <input
                        type="checkbox"
                        checked={!!included[e.id]}
                        onChange={(ev) => setIncluded((s) => ({ ...s, [e.id]: ev.target.checked }))}
                      />
                      <span className="w-16 shrink-0 text-[10px] uppercase tracking-wide text-neutral-400">
                        {KIND_LABEL[e.kind]}
                      </span>
                      <input
                        value={nameOverride[e.id] ?? e.text}
                        onChange={(ev) => setNameOverride((s) => ({ ...s, [e.id]: ev.target.value }))}
                        className="min-w-0 flex-1 rounded border border-neutral-200 bg-white px-1.5 py-1 text-sm dark:border-neutral-600 dark:bg-neutral-800"
                      />
                      <select
                        value={typeAssignment[e.id] ?? ''}
                        onChange={(ev) => setTypeAssignment((s) => ({ ...s, [e.id]: ev.target.value }))}
                        className="shrink-0 rounded border border-neutral-200 bg-white px-1.5 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-800"
                      >
                        {entityTypes.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {connections.length > 0 && (
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                    Possible connections ({acceptedConnCount} selected) — low confidence, opt-in
                  </p>
                  <div className="space-y-1.5">
                    {connections.map((c) => {
                      const source = entities.find((e) => e.id === c.sourceCandidateId);
                      const target = entities.find((e) => e.id === c.targetCandidateId);
                      if (!source || !target || !included[source.id] || !included[target.id]) return null;
                      return (
                        <div key={c.id} className="flex items-center gap-2 rounded-md border border-dashed border-neutral-200 p-2 dark:border-neutral-700">
                          <input
                            type="checkbox"
                            checked={!!connectionIncluded[c.id]}
                            onChange={(ev) => setConnectionIncluded((s) => ({ ...s, [c.id]: ev.target.checked }))}
                          />
                          <span className="min-w-0 flex-1 truncate text-xs text-neutral-600 dark:text-neutral-300">
                            {nameOverride[source.id] ?? source.text} &harr; {nameOverride[target.id] ?? target.text}
                          </span>
                          <select
                            value={relAssignment[c.id] ?? defaultRelType}
                            onChange={(ev) => setRelAssignment((s) => ({ ...s, [c.id]: ev.target.value }))}
                            className="shrink-0 rounded border border-neutral-200 bg-white px-1.5 py-1 text-xs dark:border-neutral-600 dark:bg-neutral-800"
                          >
                            {relationshipTypes.map((rt) => (
                              <option key={rt.id} value={rt.id}>
                                {rt.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800">
              Cancel
            </button>
            <button
              onClick={handleAdd}
              disabled={acceptedCount === 0}
              className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-40 dark:bg-white dark:text-neutral-900"
            >
              Add {acceptedCount} {acceptedCount === 1 ? 'entity' : 'entities'} to board
            </button>
          </div>
        </>
      )}
    </>
  );
}
