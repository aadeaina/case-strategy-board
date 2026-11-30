import { useStore } from '../store';
import type { Board } from './tasks';

/** The active board as the AI tasks see it, read at call time so answers reflect the latest edits. */
export function currentBoard(): Board | null {
  const s = useStore.getState();
  const caseRecord = s.cases.find((c) => c.id === s.activeCaseId);
  if (!caseRecord) return null;
  return {
    caseRecord,
    entities: s.entities.filter((e) => e.caseId === caseRecord.id),
    connections: s.connections.filter((c) => c.caseId === caseRecord.id),
    sources: s.sources.filter((src) => src.caseId === caseRecord.id),
  };
}
