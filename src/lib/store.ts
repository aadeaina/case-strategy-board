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
import {
  DEFAULT_ENTITY_TYPES,
  DEFAULT_RELATIONSHIP_TYPES,
  newId,
  seedDemoCase,
} from './defaults';

const seed = seedDemoCase();

interface StoreState {
  // config (applies across all cases)
  entityTypes: EntityTypeConfig[];
  relationshipTypes: RelationshipTypeConfig[];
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
  searchQuery: string;
  settingsOpen: boolean;

  // case actions
  createCase: (name: string, description: string) => void;
  deleteCase: (id: string) => void;
  updateCase: (id: string, patch: Partial<Pick<CaseRecord, 'name' | 'description'>>) => void;
  setActiveCase: (id: string) => void;

  // entity actions
  addEntity: (typeId: string, position: { x: number; y: number }) => void;
  updateEntity: (id: string, patch: Partial<EntityRecord>) => void;
  moveEntity: (id: string, position: { x: number; y: number }) => void;
  deleteEntity: (id: string) => void;

  // connection actions
  addConnection: (sourceId: string, targetId: string, relationshipTypeId: string) => void;
  updateConnection: (id: string, patch: Partial<ConnectionRecord>) => void;
  deleteConnection: (id: string) => void;

  // config actions
  addEntityType: (t: Omit<EntityTypeConfig, 'id'>) => void;
  updateEntityType: (id: string, patch: Partial<EntityTypeConfig>) => void;
  deleteEntityType: (id: string) => void;
  addRelationshipType: (t: Omit<RelationshipTypeConfig, 'id'>) => void;
  updateRelationshipType: (id: string, patch: Partial<RelationshipTypeConfig>) => void;
  deleteRelationshipType: (id: string) => void;
  setOfficerName: (name: string) => void;
  setTheme: (t: ThemeMode) => void;

  // ui actions
  setView: (v: ViewMode) => void;
  selectEntity: (id: string | null) => void;
  selectConnection: (id: string | null) => void;
  setSearchQuery: (q: string) => void;
  setSettingsOpen: (open: boolean) => void;

  // import/export
  exportCase: (caseId: string) => string;
  importCase: (json: string) => void;
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      entityTypes: DEFAULT_ENTITY_TYPES,
      relationshipTypes: DEFAULT_RELATIONSHIP_TYPES,
      officerName: 'Det. R. Alvarez',
      theme: 'light',

      cases: seed.cases,
      entities: seed.entities,
      connections: seed.connections,

      activeCaseId: seed.cases[0].id,
      view: 'board',
      selectedEntityId: null,
      selectedConnectionId: null,
      searchQuery: '',
      settingsOpen: false,

      createCase: (name, description) =>
        set((s) => {
          const id = newId();
          return {
            cases: [...s.cases, { id, name, description, createdAt: new Date().toISOString() }],
            activeCaseId: id,
          };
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
          const type = s.entityTypes.find((t) => t.id === typeId);
          const now = new Date().toISOString();
          const id = newId();
          const entity: EntityRecord = {
            id,
            caseId: s.activeCaseId,
            typeId,
            name: `New ${type?.name ?? 'Entity'}`,
            description: '',
            position,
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

      addEntityType: (t) =>
        set((s) => ({ entityTypes: [...s.entityTypes, { ...t, id: newId() }] })),
      updateEntityType: (id, patch) =>
        set((s) => ({
          entityTypes: s.entityTypes.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        })),
      deleteEntityType: (id) =>
        set((s) => ({
          entityTypes: s.entityTypes.filter((t) => t.id !== id),
          entities: s.entities.filter((e) => e.typeId !== id),
        })),
      addRelationshipType: (t) =>
        set((s) => ({ relationshipTypes: [...s.relationshipTypes, { ...t, id: newId() }] })),
      updateRelationshipType: (id, patch) =>
        set((s) => ({
          relationshipTypes: s.relationshipTypes.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        })),
      deleteRelationshipType: (id) =>
        set((s) => ({
          relationshipTypes: s.relationshipTypes.filter((t) => t.id !== id),
          connections: s.connections.filter((c) => c.relationshipTypeId !== id),
        })),
      setOfficerName: (name) => set({ officerName: name }),
      setTheme: (t) => set({ theme: t }),

      setView: (v) => set({ view: v }),
      selectEntity: (id) => set({ selectedEntityId: id, selectedConnectionId: null }),
      selectConnection: (id) => set({ selectedConnectionId: id, selectedEntityId: null }),
      setSearchQuery: (q) => set({ searchQuery: q }),
      setSettingsOpen: (open) => set({ settingsOpen: open }),

      exportCase: (caseId) => {
        const s = get();
        const payload = {
          case: s.cases.find((c) => c.id === caseId),
          entities: s.entities.filter((e) => e.caseId === caseId),
          connections: s.connections.filter((c) => c.caseId === caseId),
          entityTypes: s.entityTypes,
          relationshipTypes: s.relationshipTypes,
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
            },
          ],
          entities: [...s.entities, ...entities],
          connections: [...s.connections, ...connections],
          activeCaseId: caseId,
        }));
      },
    }),
    { name: 'case-strategy-board' },
  ),
);
