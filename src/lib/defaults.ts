import { v4 as uuid } from 'uuid';
import type { CaseRecord, ConnectionRecord, EntityRecord } from './types';
import { getPreset } from './presets';

export function seedDemoCase(): {
  cases: CaseRecord[];
  entities: EntityRecord[];
  connections: ConnectionRecord[];
} {
  const caseId = 'demo-case';
  const now = new Date().toISOString();
  const officer = 'Det. R. Alvarez';
  const preset = getPreset('investigation')!;

  const cases: CaseRecord[] = [
    {
      id: caseId,
      name: 'Operation Nightfall',
      description: 'Multi-suspect fraud & disappearance case, downtown precinct.',
      createdAt: now,
      entityTypes: preset.entityTypes,
      relationshipTypes: preset.relationshipTypes,
    },
  ];

  const e = (
    id: string,
    typeId: string,
    name: string,
    description: string,
    position: { x: number; y: number },
    dateISO?: string,
    customFields: Record<string, string> = {},
  ): EntityRecord => ({
    id,
    caseId,
    typeId,
    name,
    description,
    position,
    dateISO,
    customFields,
    createdBy: officer,
    createdAt: now,
    updatedAt: now,
  });

  const entities: EntityRecord[] = [
    e('p1', 'person', 'Marcus Doyle', 'Primary suspect, last seen near the warehouse.', { x: 80, y: 80 }, '2026-07-30', {
      role: 'Suspect',
      lastKnownAddress: '14 Bellview St.',
    }),
    e('p2', 'person', 'Irene Cho', 'Business partner of Doyle, disputed financials.', { x: 420, y: 60 }, '2026-07-28', {
      role: 'Person of interest',
    }),
    e('l1', 'location', 'Harbor District Warehouse', 'Registered to a shell company.', { x: 80, y: 320 }, undefined, {
      address: '900 Harbor Rd.',
    }),
    e('ev1', 'evidence', 'Burner Phone', 'Recovered from vehicle, unlinked SIM.', { x: 420, y: 320 }, '2026-07-31', {
      caseNumber: 'EV-2291',
    }),
    e('ev2', 'event', 'Wire Transfer', '$240,000 moved offshore.', { x: 750, y: 160 }, '2026-07-29'),
    e('o1', 'organization', 'Cho & Doyle Holdings LLC', 'Shared shell company.', { x: 750, y: 380 }),
  ];

  const c = (
    id: string,
    sourceId: string,
    targetId: string,
    relationshipTypeId: string,
    note = '',
  ): ConnectionRecord => ({
    id,
    caseId,
    sourceId,
    targetId,
    relationshipTypeId,
    note,
    createdBy: officer,
    createdAt: now,
  });

  const connections: ConnectionRecord[] = [
    c('c1', 'p1', 'p2', 'associate', 'Co-founders of Cho & Doyle Holdings.'),
    c('c2', 'p1', 'l1', 'present-at', 'Seen on site camera night of the 30th.'),
    c('c3', 'ev1', 'l1', 'associate', 'Found 200m from warehouse entrance.'),
    c('c4', 'p1', 'o1', 'owns'),
    c('c5', 'p2', 'o1', 'owns'),
    c('c6', 'o1', 'ev2', 'suspect-in', 'Transfer originated from LLC account.'),
    c('c7', 'p2', 'ev2', 'alibi', 'Claims travel receipts contradict transfer timing.'),
  ];

  return { cases, entities, connections };
}

export const newId = () => uuid();
