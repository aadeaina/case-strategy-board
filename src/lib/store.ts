import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  CaseRecord,
  ConnectionRecord,
  EntityRecord,
  EntityTypeConfig,
  RelationshipTypeConfig,
  ThemeMode,
  ViewMode,
} from './types';
import { newId, seedDemoCase } from './defaults';
import { getPreset, BLANK_PRESET } from './presets';

const seed = seedDemoCase();

// A 4-column grid (cards are ~224px wide) with light jitter, so entities added
// back-to-back land with enough spacing to stay clickable rather than a purely
// random spot in a small box, which reliably overlaps once more than 2-3 exist.
function cascadePosition(existingCount: number): { x: number; y: number } {
  const col = existingCount % 4;
  const row = Math.floor(existingCount / 4);
  const jitter = () => Math.random() * 30 - 15;
  return { x: 120 + col * 260 + jitter(), y: 120 + row * 220 + jitter() };
}

interface StoreState {
  officerName: string;
  theme: ThemeMode;

  // data
  cases: CaseRecord[];
  entities: EntityRecord[];
  connections: ConnectionRecord[];

  // ui state
  activeCaseId: string;
  view: ViewMode;
  selectedEntityId: string | null;
  selectedConnectionId: string | null;
  placingEntityId: string | null; // entity awaiting a click-to-place location on the map
  searchQuery: string;
  settingsOpen: boolean;
  sidebarCollapsed: boolean;
  onboardingComplete: boolean;
  setOnboardingComplete: (done: boolean) => void;

  // collaboration — opt-in, points at a self-hosted sync server, no third party involved
  collabEnabled: boolean;
  syncServerUrl: string;
  setCollabEnabled: (on: boolean) => void;
  setSyncServerUrl: (url: string) => void;

  // case actions
  createCase: (name: string, description: string, presetId?: string) => void;
  deleteCase: (id: string) => void;
  updateCase: (id: string, patch: Partial<Pick<CaseRecord, 'name' | 'description'>>) => void;
  setActiveCase: (id: string) => void;

  // entity actions
  addEntity: (typeId: string, position?: { x: number; y: number }) => void;
  updateEntity: (id: string, patch: Partial<EntityRecord>) => void;
  moveEntity: (id: string, position: { x: number; y: number }) => void;
  deleteEntity: (id: string) => void;

  // connection actions
  addConnection: (sourceId: string, targetId: string, relationshipTypeId: string) => void;
  updateConnection: (id: string, patch: Partial<ConnectionRecord>) => void;
  deleteConnection: (id: string) => void;

  // batch actions — used by the text-extraction review flow
  bulkAddEntities: (
    items: { typeId: string; name: string; description: string; dateISO?: string }[],
  ) => string[];
  bulkAddConnections: (items: { sourceId: string; targetId: string; relationshipTypeId: string }[]) => void;

  // config actions — scoped to a case's own vocabulary
  addEntityType: (caseId: string, t: Omit<EntityTypeConfig, 'id'>) => void;
  updateEntityType: (caseId: string, id: string, patch: Partial<EntityTypeConfig>) => void;
  deleteEntityType: (caseId: string, id: string) => void;
  addRelationshipType: (caseId: string, t: Omit<RelationshipTypeConfig, 'id'>) => void;
  updateRelationshipType: (caseId: string, id: string, patch: Partial<RelationshipTypeConfig>) => void;
  deleteRelationshipType: (caseId: string, id: string) => void;
  setOfficerName: (name: string) => void;
  setTheme: (t: ThemeMode) => void;

  // ui actions
  setView: (v: ViewMode) => void;
  selectEntity: (id: string | null) => void;
  selectConnection: (id: string | null) => void;
  setPlacingEntityId: (id: string | null) => void;
  setSearchQuery: (q: string) => void;
  setSettingsOpen: (open: boolean) => void;
  toggleSidebar: () => void;

  // import/export
  exportCase: (caseId: string) => string;
  importCase: (json: string) => void;
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      officerName: 'You',
      theme: 'light',

      cases: seed.cases,
      entities: seed.entities,
      connections: seed.connections,

      activeCaseId: seed.cases[0].id,
      view: 'board',
      selectedEntityId: null,
      selectedConnectionId: null,
      placingEntityId: null,
      searchQuery: '',
      settingsOpen: false,
      sidebarCollapsed: false,
      onboardingComplete: false,
      setOnboardingComplete: (done) => set({ onboardingComplete: done }),

      collabEnabled: false,
      syncServerUrl: 'ws://localhost:1234',
      setCollabEnabled: (on) => set({ collabEnabled: on }),
      setSyncServerUrl: (url) => set({ syncServerUrl: url }),

      createCase: (name, description, presetId) =>
        set((s) => {
          const id = newId();
          const preset = (presetId && getPreset(presetId)) || BLANK_PRESET;
          const newCase: CaseRecord = {
            id,
            name,
            description,
            createdAt: new Date().toISOString(),
            entityTypes: preset.entityTypes,
            relationshipTypes: preset.relationshipTypes,
          };
          return { cases: [...s.cases, newCase], activeCaseId: id };
        }),
      deleteCase: (id) =>
        set((s) => {
          const remaining = s.cases.filter((c) => c.id !== id);
          return {
            cases: remaining,
            entities: s.entities.filter((e) => e.caseId !== id),
            connections: s.connections.filter((c) => c.caseId !== id),
            activeCaseId: s.activeCaseId === id ? remaining[0]?.id ?? '' : s.activeCaseId,
          };
        }),
      updateCase: (id, patch) =>
        set((s) => ({ cases: s.cases.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      setActiveCase: (id) => set({ activeCaseId: id, selectedEntityId: null, selectedConnectionId: null }),

      addEntity: (typeId, position) =>
        set((s) => {
          const activeCase = s.cases.find((c) => c.id === s.activeCaseId);
          const type = activeCase?.entityTypes.find((t) => t.id === typeId);
          const now = new Date().toISOString();
          const id = newId();
          const resolvedPosition = position ?? cascadePosition(s.entities.filter((e) => e.caseId === s.activeCaseId).length);
          const entity: EntityRecord = {
            id,
            caseId: s.activeCaseId,
            typeId,
            name: `New ${type?.name ?? 'Entity'}`,
            description: '',
            position: resolvedPosition,
            customFields: {},
            createdBy: s.officerName,
            createdAt: now,
            updatedAt: now,
          };
          return { entities: [...s.entities, entity], selectedEntityId: id, selectedConnectionId: null };
        }),
      updateEntity: (id, patch) =>
        set((s) => ({
          entities: s.entities.map((e) =>
            e.id === id ? { ...e, ...patch, updatedAt: new Date().toISOString() } : e,
          ),
        })),
      moveEntity: (id, position) =>
        set((s) => ({ entities: s.entities.map((e) => (e.id === id ? { ...e, position } : e)) })),
      deleteEntity: (id) =>
        set((s) => ({
          entities: s.entities.filter((e) => e.id !== id),
          connections: s.connections.filter((c) => c.sourceId !== id && c.targetId !== id),
          selectedEntityId: s.selectedEntityId === id ? null : s.selectedEntityId,
        })),

      addConnection: (sourceId, targetId, relationshipTypeId) =>
        set((s) => {
          const id = newId();
          const connection: ConnectionRecord = {
            id,
            caseId: s.activeCaseId,
            sourceId,
            targetId,
            relationshipTypeId,
            note: '',
            createdBy: s.officerName,
            createdAt: new Date().toISOString(),
          };
          return { connections: [...s.connections, connection], selectedConnectionId: id, selectedEntityId: null };
        }),
      updateConnection: (id, patch) =>
        set((s) => ({
          connections: s.connections.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      deleteConnection: (id) =>
        set((s) => ({
          connections: s.connections.filter((c) => c.id !== id),
          selectedConnectionId: s.selectedConnectionId === id ? null : s.selectedConnectionId,
        })),

      bulkAddEntities: (items) => {
        const s = get();
        const now = new Date().toISOString();
        const ids: string[] = [];
        const newEntities: EntityRecord[] = items.map((item, i) => {
          const id = newId();
          ids.push(id);
          return {
            id,
            caseId: s.activeCaseId,
            typeId: item.typeId,
            name: item.name,
            description: item.description,
            dateISO: item.dateISO,
            position: { x: 120 + (i % 5) * 220, y: 120 + Math.floor(i / 5) * 180 },
            customFields: {},
            createdBy: s.officerName,
            createdAt: now,
            updatedAt: now,
          };
        });
        set({ entities: [...s.entities, ...newEntities] });
        return ids;
      },
      bulkAddConnections: (items) =>
        set((s) => {
          const now = new Date().toISOString();
          const newConnections: ConnectionRecord[] = items.map((item) => ({
            id: newId(),
            caseId: s.activeCaseId,
            sourceId: item.sourceId,
            targetId: item.targetId,
            relationshipTypeId: item.relationshipTypeId,
            note: '',
            createdBy: s.officerName,
            createdAt: now,
          }));
          return { connections: [...s.connections, ...newConnections] };
        }),

      addEntityType: (caseId, t) =>
        set((s) => ({
          cases: s.cases.map((c) =>
            c.id === caseId ? { ...c, entityTypes: [...c.entityTypes, { ...t, id: newId() }] } : c,
          ),
        })),
      updateEntityType: (caseId, id, patch) =>
        set((s) => ({
          cases: s.cases.map((c) =>
            c.id === caseId
              ? { ...c, entityTypes: c.entityTypes.map((t) => (t.id === id ? { ...t, ...patch } : t)) }
              : c,
          ),
        })),
      deleteEntityType: (caseId, id) =>
        set((s) => ({
          cases: s.cases.map((c) =>
            c.id === caseId ? { ...c, entityTypes: c.entityTypes.filter((t) => t.id !== id) } : c,
          ),
          entities: s.entities.filter((e) => !(e.caseId === caseId && e.typeId === id)),
        })),
      addRelationshipType: (caseId, t) =>
        set((s) => ({
          cases: s.cases.map((c) =>
            c.id === caseId ? { ...c, relationshipTypes: [...c.relationshipTypes, { ...t, id: newId() }] } : c,
          ),
        })),
      updateRelationshipType: (caseId, id, patch) =>
        set((s) => ({
          cases: s.cases.map((c) =>
            c.id === caseId
              ? {
                  ...c,
                  relationshipTypes: c.relationshipTypes.map((t) => (t.id === id ? { ...t, ...patch } : t)),
                }
              : c,
          ),
        })),
      deleteRelationshipType: (caseId, id) =>
        set((s) => ({
          cases: s.cases.map((c) =>
            c.id === caseId ? { ...c, relationshipTypes: c.relationshipTypes.filter((t) => t.id !== id) } : c,
          ),
          connections: s.connections.filter((c) => !(c.caseId === caseId && c.relationshipTypeId === id)),
        })),
      setOfficerName: (name) => set({ officerName: name }),
      setTheme: (t) => set({ theme: t }),

      setView: (v) => set({ view: v }),
      selectEntity: (id) => set({ selectedEntityId: id, selectedConnectionId: null }),
      selectConnection: (id) => set({ selectedConnectionId: id, selectedEntityId: null }),
      setPlacingEntityId: (id) => set({ placingEntityId: id }),
      setSearchQuery: (q) => set({ searchQuery: q }),
      setSettingsOpen: (open) => set({ settingsOpen: open }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

      exportCase: (caseId) => {
        const s = get();
        const activeCase = s.cases.find((c) => c.id === caseId);
        const payload = {
          case: activeCase,
          entities: s.entities.filter((e) => e.caseId === caseId),
          connections: s.connections.filter((c) => c.caseId === caseId),
        };
        return JSON.stringify(payload, null, 2);
      },
      importCase: (json) => {
        const parsed = JSON.parse(json);
        const caseId = newId();
        const idMap = new Map<string, string>();
        const entities: EntityRecord[] = (parsed.entities ?? []).map((e: EntityRecord) => {
          const id = newId();
          idMap.set(e.id, id);
          return { ...e, id, caseId };
        });
        const connections: ConnectionRecord[] = (parsed.connections ?? []).map((c: ConnectionRecord) => ({
          ...c,
          id: newId(),
          caseId,
          sourceId: idMap.get(c.sourceId) ?? c.sourceId,
          targetId: idMap.get(c.targetId) ?? c.targetId,
        }));
        set((s) => ({
          cases: [
            ...s.cases,
            {
              id: caseId,
              name: `${parsed.case?.name ?? 'Imported case'} (imported)`,
              description: parsed.case?.description ?? '',
              createdAt: new Date().toISOString(),
              entityTypes: parsed.case?.entityTypes ?? [],
              relationshipTypes: parsed.case?.relationshipTypes ?? [],
            },
          ],
          entities: [...s.entities, ...entities],
          connections: [...s.connections, ...connections],
          activeCaseId: caseId,
        }));
      },
    }),
    { name: 'case-strategy-board-v2' },
  ),
);
