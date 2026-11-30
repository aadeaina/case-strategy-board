import type { CaseRecord, ConnectionRecord, EntityRecord, SourceRecord } from './types';
import { getPreset, BLANK_PRESET } from './presets';

/**
 * Sample boards for exercising the UI across templates and edge cases:
 * dense graphs, timeline-heavy boards, long copy, geo-tagged entities for the
 * map, an empty board, and a large stress board. Ids are fixed (`sample-*`) so
 * loading them twice is a no-op.
 */

type EntitySpec = [
  id: string,
  typeId: string,
  name: string,
  description: string,
  x: number,
  y: number,
  extra?: { date?: string; geo?: [number, number]; fields?: Record<string, string> },
];
type ConnectionSpec = [sourceId: string, targetId: string, relationshipTypeId: string, note?: string];

interface SampleSpec {
  id: string;
  presetId: string;
  name: string;
  description: string;
  author: string;
  entities: EntitySpec[];
  connections: ConnectionSpec[];
  sources?: { title: string; content: string }[];
}

const SPECS: SampleSpec[] = [
  {
    id: 'sample-discovery',
    presetId: 'product-discovery',
    name: 'Checkout Redesign Discovery',
    description: 'Dense graph: personas, pains, insights, features and the metrics they should move.',
    author: 'Priya N. (PM)',
    entities: [
      ['d-p1', 'persona', 'Busy Parent', 'Orders on mobile, one-handed, usually in a hurry.', 0, 0],
      ['d-p2', 'persona', 'Small Business Buyer', 'Repeat bulk orders, needs invoices and PO numbers.', 0, 260],
      ['d-p3', 'persona', 'First-time Visitor', 'Arrived from an ad, has never created an account.', 0, 520],
      ['d-pp1', 'pain-point', 'Forced account creation', 'Abandons when asked to sign up before paying.', 320, 40, { date: '2026-03-04' }],
      ['d-pp2', 'pain-point', 'Coupon field hunt', 'Leaves checkout to search for codes, often does not return.', 320, 280, { date: '2026-03-06' }],
      ['d-pp3', 'pain-point', 'No PO number field', 'Has to email support to attach a purchase order.', 320, 520, { date: '2026-03-11' }],
      ['d-i1', 'insight', '62% of drop-off happens at the account step', 'From funnel analysis across 14 days of sessions.', 640, 0, { date: '2026-03-14' }],
      ['d-i2', 'insight', 'Repeat buyers reuse the same cart', 'Two thirds of B2B orders match a previous order within 5%.', 640, 300, { date: '2026-03-18' }],
      ['d-f1', 'feature', 'Guest checkout', 'Pay first, offer an account after the order confirms.', 960, 40],
      ['d-f2', 'feature', 'Reorder in one tap', 'Clone a past order into the cart from the order history.', 960, 300],
      ['d-f3', 'feature', 'PO & invoice fields', 'Optional fields shown for business accounts only.', 960, 540],
      ['d-m1', 'metric', 'Checkout conversion', 'Baseline 2.8%, target 3.4% by end of Q3.', 1280, 160, { fields: { current: '2.8%', target: '3.4%' } }],
      ['d-m2', 'metric', 'Support tickets about invoices', 'Baseline 140 per week.', 1280, 460],
    ],
    connections: [
      ['d-p1', 'd-pp1', 'experiences'],
      ['d-p3', 'd-pp1', 'experiences'],
      ['d-p1', 'd-pp2', 'experiences'],
      ['d-p2', 'd-pp3', 'experiences'],
      ['d-pp1', 'd-i1', 'informs'],
      ['d-pp3', 'd-i2', 'informs'],
      ['d-i1', 'd-f1', 'informs'],
      ['d-i2', 'd-f2', 'informs'],
      ['d-f1', 'd-pp1', 'solves'],
      ['d-f3', 'd-pp3', 'solves'],
      ['d-f1', 'd-m1', 'moves'],
      ['d-f2', 'd-m1', 'moves'],
      ['d-f3', 'd-m2', 'moves'],
      ['d-m1', 'd-i1', 'validated-by', 'A/B test planned for April.'],
    ],
  },
  {
    id: 'sample-incident',
    presetId: 'incident-postmortem',
    name: 'INC-4471 Payments API Latency',
    description: 'Timeline-heavy: almost every entity is dated, several share a date.',
    author: 'On-call: J. Okafor',
    sources: [
      {
        title: 'Incident channel log',
        content: `02:11 UTC deploy 2026.10.14-3 finished rolling out to payments-api.
02:14 UTC PagerDuty: p99 latency above 2s for 5 minutes on payments-api. Primary on-call J. Okafor acknowledged.
02:17 UTC DB CPU on ledger-db at 98%. pg_stat_activity shows the JSONB index rebuild holding an ACCESS EXCLUSIVE lock on the ledger table.
02:21 UTC Connection pool raised from 40 to 120 to absorb queued requests. CPU climbed further.
02:29 UTC Decision to roll back the deploy. Rollback complete at 02:33 UTC.
02:44 UTC p99 back under 300ms. Checkout error rate peaked at 7.2% between 02:15 and 02:40.
Follow-up from the review on 16 October: schema migrations must run as separate, throttled jobs, never inside an application deploy. Owner: Platform team. The connection pool change was not reverted and is still at 120.`,
      },
    ],
    entities: [
      ['i-s1', 'service', 'payments-api', 'Public payments endpoint, p99 normally 180ms.', 0, 120],
      ['i-s2', 'service', 'ledger-db', 'Postgres primary for the ledger.', 0, 400],
      ['i-c1', 'change', 'Deploy 2026.10.14-3', 'Added a JSONB index rebuild to the migration.', 320, 0, { date: '2026-10-14' }],
      ['i-c2', 'change', 'Connection pool resize', 'Pool raised from 40 to 120 during the incident.', 320, 520, { date: '2026-10-15' }],
      ['i-a1', 'alert', 'p99 > 2s for 5m', 'Paged primary on-call at 02:14 UTC.', 640, 60, { date: '2026-10-15' }],
      ['i-a2', 'alert', 'DB CPU 98%', 'Fired 3 minutes after the latency alert.', 640, 300, { date: '2026-10-15' }],
      ['i-r1', 'root-cause', 'Index rebuild locked the ledger table', 'The migration ran inside the deploy rather than as a backfill.', 960, 180, { date: '2026-10-16' }],
      ['i-m1', 'mitigation', 'Rolled back deploy', 'Latency recovered within 11 minutes of rollback.', 960, 460, { date: '2026-10-15' }],
      ['i-m2', 'mitigation', 'Migrations run as separate jobs', 'Follow-up: schema changes never ship inside an app deploy.', 1280, 320, { date: '2026-10-22' }],
    ],
    connections: [
      ['i-c1', 'i-a1', 'triggered'],
      ['i-c1', 'i-a2', 'triggered'],
      ['i-a1', 'i-r1', 'caused-by'],
      ['i-r1', 'i-s2', 'impacted'],
      ['i-s2', 'i-s1', 'impacted'],
      ['i-a1', 'i-a2', 'correlates-with'],
      ['i-r1', 'i-m1', 'mitigated-by'],
      ['i-r1', 'i-m2', 'mitigated-by'],
      ['i-c2', 'i-a2', 'correlates-with', 'Pool resize made CPU worse before rollback.'],
    ],
  },
  {
    id: 'sample-sales',
    presetId: 'sales-war-room',
    name: 'Northwind Logistics — Enterprise Renewal & Expansion FY27',
    description: 'Long names and long descriptions, plus geo-tagged offices for the map.',
    author: 'AE: M. Delacroix-Whitfield',
    sources: [
      {
        title: 'QBR call notes, 12 November',
        content: `Attendees: Dr. Annelise Vandermeer-Okonkwo (VP Global Operations), Tomás Ribeiro (Head of Procurement), Hiroko Tanaka (CISO, joined for the last 20 minutes).

Annelise wants the APAC rollout live before peak season in March and said she will present the renewal to the board on 15 January. She asked whether we can match the regional bundle FreightOS Cloud offered.

Tomás opened with price: our per-seat price is 18% above the FreightOS quote. He reports to Annelise for this renewal but said the CFO, Martin Achebe, signs anything above $1.5M.

Hiroko said nine questions in the security review are still open, mostly about data residency. Legal will not sign until customer data for APAC stays in Singapore or Tokyo.`,
      },
    ],
    entities: [
      ['s-co', 'company', 'Northwind Logistics International Holdings', 'Global freight forwarder with 41 regional offices; renewal is up in February and procurement has signalled a competitive review.', 480, 0, { geo: [51.5072, -0.1276] }],
      ['s-d1', 'deal', 'FY27 Renewal + 3 new regions', 'Three-year term, $1.8M ARR, expansion into APAC, LATAM and the Nordics contingent on the security review closing before the end of January.', 480, 300, { date: '2027-02-01', fields: { stage: 'Security review', closeDate: '2027-01-31' } }],
      ['s-st1', 'stakeholder', 'Dr. Annelise Vandermeer-Okonkwo', 'VP Global Operations. Sponsor of the original rollout; wants the APAC expansion done before peak season.', 0, 120, { geo: [52.3676, 4.9041] }],
      ['s-st2', 'stakeholder', 'Tomás Ribeiro', 'Head of Procurement. Running the competitive review; cares about price per seat above all.', 0, 420, { geo: [-23.5505, -46.6333] }],
      ['s-st3', 'stakeholder', 'Hiroko Tanaka', 'CISO. Owns the security questionnaire; 112 questions, 9 still open.', 960, 120, { geo: [35.6762, 139.6503] }],
      ['s-ob1', 'objection', 'Price per seat is 18% above the competitor quote', 'Raised in the November QBR. Counter with the regional bundle and the 3-year discount.', 960, 420, { date: '2026-11-12' }],
      ['s-ob2', 'objection', 'Data residency for APAC', 'Needs in-region storage in Singapore or Tokyo before legal will sign.', 960, 640, { date: '2026-11-20' }],
      ['s-cp', 'competitor', 'FreightOS Cloud', 'Incumbent in two regions; aggressive on price, weaker on customs integrations.', 0, 700],
    ],
    connections: [
      ['s-st1', 's-d1', 'champions'],
      ['s-st2', 's-st1', 'reports-to'],
      ['s-st3', 's-d1', 'blocks', 'Will not approve until the residency question is answered.'],
      ['s-ob1', 's-st2', 'raised-by'],
      ['s-ob2', 's-st3', 'raised-by'],
      ['s-cp', 's-d1', 'competes-for'],
      ['s-co', 's-d1', 'competes-for'],
    ],
  },
  {
    id: 'sample-story',
    presetId: 'story-bible',
    name: 'The Lantern Keeper — Story Bible',
    description: 'Writers’ room: characters, places and threads of foreshadowing.',
    author: 'Writers’ room',
    entities: [
      ['t-c1', 'character', 'Mara Vell', 'Lighthouse keeper’s daughter; narrator.', 0, 0],
      ['t-c2', 'character', 'Ansel Crane', 'The new harbourmaster, charming and evasive.', 0, 300],
      ['t-c3', 'character', 'Old Tobiah', 'Retired keeper who still climbs the tower at night.', 0, 600],
      ['t-l1', 'location', 'Gull Point Light', 'The tower, the lamp room, the stair with 214 steps.', 340, 140],
      ['t-l2', 'location', 'Saltmarsh Harbour', 'The village below the light.', 340, 460],
      ['t-p1', 'plot-point', 'The lamp goes dark', 'Chapter 3. A ship runs aground the same night.', 680, 0, { date: '1897-10-02' }],
      ['t-p2', 'plot-point', 'The logbook page is missing', 'Chapter 7.', 680, 300, { date: '1897-10-19' }],
      ['t-cl1', 'clue', 'Wet boots on the stair', 'Seen by Mara in chapter 1; paid off in chapter 7.', 680, 600],
      ['t-th1', 'theme', 'Keeping watch', 'Who watches, and who is being watched.', 1020, 300],
    ],
    connections: [
      ['t-c1', 't-c2', 'loves'],
      ['t-c2', 't-c3', 'betrays'],
      ['t-c1', 't-l1', 'set-at'],
      ['t-c2', 't-l2', 'set-at'],
      ['t-cl1', 't-p2', 'foreshadows'],
      ['t-p1', 't-p2', 'foreshadows'],
      ['t-p1', 't-th1', 'explores'],
      ['t-c3', 't-l1', 'set-at'],
    ],
  },
  {
    id: 'sample-cbt',
    presetId: 'cbt-thought-record',
    name: 'Thought Record — Team Presentation',
    description: 'Small board: one thought record from situation to reframe.',
    author: 'You',
    entities: [
      ['b-s', 'situation', 'Presenting the roadmap to leadership', 'Monday, 10am, twelve people in the room.', 0, 100, { date: '2026-11-23' }],
      ['b-t', 'thought', '“They’ll think I don’t know what I’m doing.”', 'Belief at the time: 80%.', 320, 0],
      ['b-e', 'emotion', 'Anxiety', 'Intensity 7/10, tight chest.', 320, 260],
      ['b-b', 'behavior', 'Over-prepared slides until 1am', 'Skipped the gym and dinner.', 640, 260],
      ['b-cb', 'core-belief', 'I have to be perfect to be competent', '', 640, 0],
    ],
    connections: [
      ['b-s', 'b-t', 'triggered'],
      ['b-t', 'b-e', 'led-to'],
      ['b-e', 'b-b', 'drove'],
      ['b-b', 'b-cb', 'reinforces'],
      ['b-t', 'b-cb', 'reframed-as', 'Last two reviews went fine; questions are not a verdict.'],
    ],
  },
  {
    id: 'sample-empty',
    presetId: 'blank',
    name: 'Untitled board (empty)',
    description: 'No types and no entities: checks every empty state.',
    author: 'You',
    entities: [],
    connections: [],
  },
];

/** A 30-node program risk map laid out in a grid, for stress-testing pan, zoom and density. */
function riskMapSpec(): SampleSpec {
  const teams = ['Platform', 'Mobile', 'Payments', 'Data', 'Identity', 'Growth'];
  const entities: EntitySpec[] = [];
  const connections: ConnectionSpec[] = [];
  teams.forEach((team, row) => {
    const y = row * 240;
    entities.push([`r-t${row}`, 'team', `${team} team`, `${3 + row} engineers, one EM.`, 0, y]);
    entities.push([`r-d${row}`, 'deliverable', `${team} v2 launch`, 'Scoped for the Q2 program increment.', 320, y, { date: `2026-0${(row % 6) + 4}-15` }]);
    entities.push([`r-m${row}`, 'milestone', `${team} beta`, 'Internal dogfood gate.', 640, y, { date: `2026-0${(row % 6) + 3}-01` }]);
    entities.push([`r-r${row}`, 'risk', `${team} staffing gap`, 'Two open reqs; hiring pipeline is thin.', 960, y]);
    entities.push([`r-x${row}`, 'dependency', `${team} → shared auth SDK`, 'Waits on Identity for the token refresh fix.', 1280, y]);
    connections.push([`r-t${row}`, `r-d${row}`, 'owns']);
    connections.push([`r-d${row}`, `r-m${row}`, 'feeds']);
    connections.push([`r-r${row}`, `r-d${row}`, 'threatens']);
    connections.push([`r-d${row}`, `r-x${row}`, 'depends-on']);
    if (row > 0) connections.push([`r-x${row}`, `r-d${row - 1}`, 'blocks']);
  });
  return {
    id: 'sample-risk',
    presetId: 'program-risk-map',
    name: 'H1 Program Risk Map (30 nodes)',
    description: 'Stress test: six teams, thirty entities, a long dependency chain.',
    author: 'TPM: L. Haddad',
    entities,
    connections,
  };
}

export function buildSampleBoards(): {
  cases: CaseRecord[];
  entities: EntityRecord[];
  connections: ConnectionRecord[];
  sources: SourceRecord[];
} {
  const now = new Date().toISOString();
  const cases: CaseRecord[] = [];
  const entities: EntityRecord[] = [];
  const connections: ConnectionRecord[] = [];
  const sources: SourceRecord[] = [];

  [...SPECS.slice(0, 5), riskMapSpec(), SPECS[5]].forEach((spec) => {
    const preset = spec.presetId === 'blank' ? BLANK_PRESET : getPreset(spec.presetId) ?? BLANK_PRESET;
    cases.push({
      id: spec.id,
      name: spec.name,
      description: spec.description,
      createdAt: now,
      entityTypes: preset.entityTypes,
      relationshipTypes: preset.relationshipTypes,
    });
    spec.entities.forEach(([id, typeId, name, description, x, y, extra]) => {
      entities.push({
        id: `${spec.id}:${id}`,
        caseId: spec.id,
        typeId,
        name,
        description,
        position: { x, y },
        dateISO: extra?.date,
        geo: extra?.geo ? { lat: extra.geo[0], lng: extra.geo[1] } : undefined,
        customFields: extra?.fields ?? {},
        createdBy: spec.author,
        createdAt: now,
        updatedAt: now,
      });
    });
    spec.sources?.forEach((src, i) => {
      sources.push({
        id: `${spec.id}:s${i}`,
        caseId: spec.id,
        title: src.title,
        kind: 'text',
        content: src.content,
        createdAt: now,
        createdBy: spec.author,
      });
    });
    spec.connections.forEach(([sourceId, targetId, relationshipTypeId, note], i) => {
      connections.push({
        id: `${spec.id}:c${i}`,
        caseId: spec.id,
        sourceId: `${spec.id}:${sourceId}`,
        targetId: `${spec.id}:${targetId}`,
        relationshipTypeId,
        note: note ?? '',
        createdBy: spec.author,
        createdAt: now,
      });
    });
  });

  return { cases, entities, connections, sources };
}
