import { v4 as uuid } from 'uuid';
import type {
  CaseRecord,
  ConnectionRecord,
  EntityRecord,
  EntityTypeConfig,
  RelationshipTypeConfig,
} from './types';

export const DEFAULT_ENTITY_TYPES: EntityTypeConfig[] = [
  {
    id: 'person',
    name: 'Person',
    color: '#3b82f6',
    icon: 'user',
    fields: [
      { key: 'role', label: 'Role in case' },
      { key: 'lastKnownAddress', label: 'Last known address' },
    ],
  },
  {
    id: 'location',
    name: 'Location',
    color: '#22c55e',
    icon: 'map-pin',
    fields: [{ key: 'address', label: 'Address' }],
  },
  {
    id: 'event',
    name: 'Event',
    color: '#f59e0b',
    icon: 'calendar',
    fields: [{ key: 'time', label: 'Time' }],
  },
  {
    id: 'evidence',
    name: 'Evidence',
    color: '#ef4444',
    icon: 'fingerprint',
    fields: [{ key: 'caseNumber', label: 'Evidence #' }],
  },
  {
    id: 'organization',
    name: 'Organization',
    color: '#a855f7',
    icon: 'building-2',
    fields: [],
  },
];

export const DEFAULT_RELATIONSHIP_TYPES: RelationshipTypeConfig[] = [
  { id: 'associate', name: 'Associate of', color: '#64748b', dashed: false, directional: false },
  { id: 'alibi', name: 'Alibi for', color: '#22c55e', dashed: true, directional: true },
  { id: 'owns', name: 'Owns', color: '#3b82f6', dashed: false, directional: true },
  { id: 'present-at', name: 'Present at', color: '#f59e0b', dashed: false, directional: true },
  { id: 'suspect-in', name: 'Suspect in', color: '#ef4444', dashed: false, directional: true },
];

export function seedDemoCase(): {
  cases: CaseRecord[];
  entities: EntityRecord[];
  connections: ConnectionRecord[];
} {
  const caseId = 'demo-case';
  const now = new Date().toISOString();
  const officer = 'Det. R. Alvarez';

  const cases: CaseRecord[] = [
    {
      id: caseId,
      name: 'Operation Nightfall',
      description: 'Multi-suspect fraud & disappearance case, downtown precinct.',
      createdAt: now,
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
