import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AiProvider,
  BoardFilters,
  CaseRecord,
  Confidence,
  ConnectionRecord,
  EntityRecord,
  GroupRecord,
  Highlight,
  SavedView,
  SourceRecord,
  SourceRef,
  EntityTypeConfig,
  RelationshipTypeConfig,
  ThemeMode,
  ViewMode,
} from './types';
import { newId, seedDemoCase } from './defaults';
import { getPreset, BLANK_PRESET } from './presets';
import { buildSampleBoards } from './samples';

const seed = seedDemoCase();

export const EMPTY_FILTERS: BoardFilters = { typeIds: [], confidences: [], origin: 'all' };

export function filtersActive(f: BoardFilters) {
  return f.typeIds.length > 0 || f.confidences.length > 0 || Boolean(f.dateFrom || f.dateTo) || f.origin !== 'all';
}

type RefTarget = { entityId: string } | { connectionId: string };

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

  // board material and organisation
  sources: SourceRecord[];
  groups: GroupRecord[];
  savedViews: SavedView[];
  addSource: (input: { title: string; content: string; kind: SourceRecord['kind']; url?: string }) => string;
  updateSource: (id: string, patch: Partial<Pick<SourceRecord, 'title' | 'content' | 'url'>>) => void;
  deleteSource: (id: string) => void;
  linkSource: (target: RefTarget, ref: SourceRef) => void;
  unlinkSource: (target: RefTarget, index: number) => void;
  addGroup: (label: string, position: { x: number; y: number }, size?: { width: number; height: number }) => string;
  updateGroup: (id: string, patch: Partial<Omit<GroupRecord, 'id' | 'caseId'>>) => void;
  /** Moves a frame and every entity whose centre sits inside it. */
  moveGroup: (id: string, position: { x: number; y: number }) => void;
  deleteGroup: (id: string) => void;
  applyLayout: (positions: Record<string, { x: number; y: number }>) => void;
  mergeEntities: (keepId: string, dropId: string) => void;

  // view state
  filters: BoardFilters;
  setFilters: (patch: Partial<BoardFilters>) => void;
  clearFilters: () => void;
  saveView: (name: string) => void;
  deleteView: (id: string) => void;
  highlight: Highlight | null;
  setHighlight: (h: Highlight | null) => void;
  /** Open Sources modal, optionally scrolled to a quote. Null when closed. */
  sourcesView: { sourceId?: string; quote?: string } | null;
  openSources: (focus?: { sourceId?: string; quote?: string }) => void;
  closeSources: () => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;

  // AI
  aiProvider: AiProvider;
  ollamaModel: string;
  setAiProvider: (p: AiProvider) => void;
  setOllamaModel: (m: string) => void;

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
    items: {
      typeId: string;
      name: string;
      description: string;
      dateISO?: string;
      sourceRefs?: SourceRef[];
      origin?: 'ai';
    }[],
  ) => string[];
  bulkAddConnections: (
    items: {
      sourceId: string;
      targetId: string;
      relationshipTypeId: string;
      note?: string;
      confidence?: Confidence;
      sourceRefs?: SourceRef[];
      origin?: 'ai';
    }[],
  ) => void;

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
  /** Adds the sample boards (idempotent: boards already present are skipped). */
  loadSampleBoards: () => void;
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

      sources: seed.sources,
      groups: [],
      savedViews: [],
      addSource: ({ title, content, kind, url }) => {
        const id = newId();
        set((s) => ({
          sources: [
            ...s.sources,
            {
              id,
              caseId: s.activeCaseId,
              title: title.trim() || 'Untitled source',
              kind,
              content,
              url,
              createdAt: new Date().toISOString(),
              createdBy: s.officerName,
            },
          ],
        }));
        return id;
      },
      updateSource: (id, patch) =>
        set((s) => ({ sources: s.sources.map((src) => (src.id === id ? { ...src, ...patch } : src)) })),
      deleteSource: (id) =>
        set((s) => {
          const strip = <T extends { sourceRefs?: SourceRef[] }>(r: T): T =>
            r.sourceRefs?.some((ref) => ref.sourceId === id)
              ? { ...r, sourceRefs: r.sourceRefs.filter((ref) => ref.sourceId !== id) }
              : r;
          return {
            sources: s.sources.filter((src) => src.id !== id),
            entities: s.entities.map(strip),
            connections: s.connections.map(strip),
          };
        }),
      linkSource: (target, ref) =>
        set((s) =>
          'entityId' in target
            ? {
                entities: s.entities.map((e) =>
                  e.id === target.entityId ? { ...e, sourceRefs: [...(e.sourceRefs ?? []), ref] } : e,
                ),
              }
            : {
                connections: s.connections.map((c) =>
                  c.id === target.connectionId ? { ...c, sourceRefs: [...(c.sourceRefs ?? []), ref] } : c,
                ),
              },
        ),
      unlinkSource: (target, index) =>
        set((s) =>
          'entityId' in target
            ? {
                entities: s.entities.map((e) =>
                  e.id === target.entityId ? { ...e, sourceRefs: (e.sourceRefs ?? []).filter((_, i) => i !== index) } : e,
                ),
              }
            : {
                connections: s.connections.map((c) =>
                  c.id === target.connectionId
                    ? { ...c, sourceRefs: (c.sourceRefs ?? []).filter((_, i) => i !== index) }
                    : c,
                ),
              },
        ),
      addGroup: (label, position, size = { width: 560, height: 360 }) => {
        const id = newId();
        set((s) => ({
          groups: [...s.groups, { id, caseId: s.activeCaseId, label, color: '#64748b', position, size }],
        }));
        return id;
      },
      updateGroup: (id, patch) =>
        set((s) => ({ groups: s.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) })),
      moveGroup: (id, position) =>
        set((s) => {
          const group = s.groups.find((g) => g.id === id);
          if (!group) return {};
          const dx = position.x - group.position.x;
          const dy = position.y - group.position.y;
          const inside = (e: EntityRecord) => {
            const cx = e.position.x + 120;
            const cy = e.position.y + 50;
            return (
              e.caseId === group.caseId &&
              cx >= group.position.x &&
              cx <= group.position.x + group.size.width &&
              cy >= group.position.y &&
              cy <= group.position.y + group.size.height
            );
          };
          return {
            groups: s.groups.map((g) => (g.id === id ? { ...g, position } : g)),
            entities: s.entities.map((e) =>
              inside(e) ? { ...e, position: { x: e.position.x + dx, y: e.position.y + dy } } : e,
            ),
          };
        }),
      deleteGroup: (id) => set((s) => ({ groups: s.groups.filter((g) => g.id !== id) })),
      applyLayout: (positions) =>
        set((s) => ({
          entities: s.entities.map((e) => (positions[e.id] ? { ...e, position: positions[e.id] } : e)),
        })),
      mergeEntities: (keepId, dropId) =>
        set((s) => {
          const keep = s.entities.find((e) => e.id === keepId);
          const drop = s.entities.find((e) => e.id === dropId);
          if (!keep || !drop || keepId === dropId) return {};
          const merged: EntityRecord = {
            ...keep,
            description: [keep.description, drop.description].filter(Boolean).join('\n\n'),
            dateISO: keep.dateISO ?? drop.dateISO,
            geo: keep.geo ?? drop.geo,
            customFields: { ...drop.customFields, ...keep.customFields },
            sourceRefs: [...(keep.sourceRefs ?? []), ...(drop.sourceRefs ?? [])],
            updatedAt: new Date().toISOString(),
          };
          const connections = s.connections
            .map((c) => ({
              ...c,
              sourceId: c.sourceId === dropId ? keepId : c.sourceId,
              targetId: c.targetId === dropId ? keepId : c.targetId,
            }))
            .filter((c) => c.sourceId !== c.targetId);
          return {
            entities: s.entities.filter((e) => e.id !== dropId).map((e) => (e.id === keepId ? merged : e)),
            connections,
            selectedEntityId: s.selectedEntityId === dropId ? keepId : s.selectedEntityId,
          };
        }),

      filters: EMPTY_FILTERS,
      setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
      clearFilters: () => set({ filters: EMPTY_FILTERS }),
      saveView: (name) =>
        set((s) => ({
          savedViews: [...s.savedViews, { id: newId(), caseId: s.activeCaseId, name: name.trim() || 'Saved view', filters: s.filters }],
        })),
      deleteView: (id) => set((s) => ({ savedViews: s.savedViews.filter((v) => v.id !== id) })),
      highlight: null,
      setHighlight: (h) => set({ highlight: h }),
      sourcesView: null,
      openSources: (focus) => set({ sourcesView: focus ?? {} }),
      closeSources: () => set({ sourcesView: null }),
      assistantOpen: false,
      setAssistantOpen: (open) => set({ assistantOpen: open }),

      aiProvider: 'claude',
      ollamaModel: '',
      setAiProvider: (p) => set({ aiProvider: p }),
      setOllamaModel: (m) => set({ ollamaModel: m }),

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
            sources: s.sources.filter((src) => src.caseId !== id),
            groups: s.groups.filter((g) => g.caseId !== id),
            savedViews: s.savedViews.filter((v) => v.caseId !== id),
            activeCaseId: s.activeCaseId === id ? remaining[0]?.id ?? '' : s.activeCaseId,
          };
        }),
      updateCase: (id, patch) =>
        set((s) => ({ cases: s.cases.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      setActiveCase: (id) =>
        set({ activeCaseId: id, selectedEntityId: null, selectedConnectionId: null, highlight: null, filters: EMPTY_FILTERS }),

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
        // Place the batch to the right of whatever is already on the board, so
        // extracted entities never land on top of existing ones.
        const existing = s.entities.filter((e) => e.caseId === s.activeCaseId);
        const originX = existing.length ? Math.max(...existing.map((e) => e.position.x)) + 340 : 120;
        const originY = existing.length ? Math.min(...existing.map((e) => e.position.y)) : 120;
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
            position: { x: originX + (i % 3) * 280, y: originY + Math.floor(i / 3) * 200 },
            customFields: {},
            sourceRefs: item.sourceRefs,
            origin: item.origin,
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
            note: item.note ?? '',
            confidence: item.confidence,
            sourceRefs: item.sourceRefs,
            origin: item.origin,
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

      loadSampleBoards: () =>
        set((s) => {
          const samples = buildSampleBoards();
          const existing = new Set(s.cases.map((c) => c.id));
          const fresh = new Set(samples.cases.filter((c) => !existing.has(c.id)).map((c) => c.id));
          if (fresh.size === 0) return {};
          return {
            cases: [...s.cases, ...samples.cases.filter((c) => fresh.has(c.id))],
            entities: [...s.entities, ...samples.entities.filter((e) => fresh.has(e.caseId))],
            connections: [...s.connections, ...samples.connections.filter((c) => fresh.has(c.caseId))],
            sources: [...s.sources, ...samples.sources.filter((src) => fresh.has(src.caseId))],
          };
        }),
      exportCase: (caseId) => {
        const s = get();
        const activeCase = s.cases.find((c) => c.id === caseId);
        const payload = {
          case: activeCase,
          entities: s.entities.filter((e) => e.caseId === caseId),
          connections: s.connections.filter((c) => c.caseId === caseId),
          sources: s.sources.filter((src) => src.caseId === caseId),
          groups: s.groups.filter((g) => g.caseId === caseId),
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
        const sourceIdMap = new Map<string, string>();
        const sources: SourceRecord[] = (parsed.sources ?? []).map((src: SourceRecord) => {
          const id = newId();
          sourceIdMap.set(src.id, id);
          return { ...src, id, caseId };
        });
        const remapRefs = (refs?: SourceRef[]) =>
          refs?.map((r) => ({ ...r, sourceId: sourceIdMap.get(r.sourceId) ?? r.sourceId }));
        entities.forEach((e) => {
          e.sourceRefs = remapRefs(e.sourceRefs);
        });
        const connections: ConnectionRecord[] = (parsed.connections ?? []).map((c: ConnectionRecord) => ({
          ...c,
          id: newId(),
          caseId,
          sourceId: idMap.get(c.sourceId) ?? c.sourceId,
          targetId: idMap.get(c.targetId) ?? c.targetId,
          sourceRefs: remapRefs(c.sourceRefs),
        }));
        const groups: GroupRecord[] = (parsed.groups ?? []).map((g: GroupRecord) => ({ ...g, id: newId(), caseId }));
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
          sources: [...s.sources, ...sources],
          groups: [...s.groups, ...groups],
          activeCaseId: caseId,
        }));
      },
    }),
    {
      name: 'case-strategy-board-v2',
      // Highlights and open modals are transient: never restore them on reload.
      partialize: ({ highlight: _h, sourcesView: _s, ...rest }) => rest,
    },
  ),
);
