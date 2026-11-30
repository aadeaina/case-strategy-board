import { v4 as uuid } from 'uuid';
import type { CaseRecord, ConnectionRecord, EntityRecord, SourceRecord } from './types';
import { getPreset } from './presets';

export function seedDemoCase(): {
  cases: CaseRecord[];
  entities: EntityRecord[];
  connections: ConnectionRecord[];
  sources: SourceRecord[];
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

  const sources: SourceRecord[] = [
    {
      id: 'src-nightfall-1',
      caseId,
      title: 'Patrol report, 31 July',
      kind: 'text',
      createdAt: now,
      createdBy: officer,
      content: `Officers responded to the Harbor District Warehouse at 900 Harbor Rd. at 23:40 on 30 July after a noise complaint. A grey sedan registered to Marcus Doyle was parked at the loading bay. The warehouse lease is held by Cho & Doyle Holdings LLC; the site manager, Dana Whitlock, said she had not seen Doyle there since June.

A burner phone was recovered from the sedan's glovebox on 31 July. The SIM was purchased with cash at a kiosk on 12th Street. The handset's call log shows four calls to a number registered to Dana Whitlock between 28 and 30 July.

Irene Cho told detectives she was in Denver from 27 to 30 July. Bank records obtained on 2 August show the $240,000 wire transfer was authorised from a device at the Cho & Doyle office on 29 July at 16:05.`,
    },
  ];

  return { cases, entities, connections, sources };
}

export const newId = () => uuid();
