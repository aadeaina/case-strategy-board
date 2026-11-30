// Real-time board sync over a self-hosted Yjs relay (see server/sync-server.mjs).
// No third-party service is involved: the browser talks only to the WebSocket
// URL the user configured in Settings > Preferences.
//
// Scope: only entities and connections for the active case are synced — the
// case list, entity/relationship type config, and local UI state stay
// per-browser. Two clients on the same board share a Y.Doc room named
// `board-${caseId}`; each entity/connection is one key in a Y.Map, so
// concurrent edits to *different* records merge cleanly. Concurrent edits to
// the *same* record at the same instant last-write-wins.

import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useStore } from './store';
import type { ConnectionRecord, EntityRecord } from './types';

const LOCAL_PUSH_ORIGIN = 'local-push';

interface CollabSession {
  caseId: string;
  doc: Y.Doc;
  provider: WebsocketProvider;
  yEntities: Y.Map<EntityRecord>;
  yConnections: Y.Map<ConnectionRecord>;
  unsubscribeStore: () => void;
}

let session: CollabSession | null = null;
let applyingToStore = false;

const PRESENCE_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6'];

function colorForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return PRESENCE_COLORS[hash % PRESENCE_COLORS.length];
}

function pushLocalToDoc(caseId: string) {
  if (!session) return;
  const { entities, connections } = useStore.getState();
  const localEntities = entities.filter((e) => e.caseId === caseId);
  const localConnections = connections.filter((c) => c.caseId === caseId);

  session.doc.transact(() => {
    const { yEntities, yConnections } = session!;
    const localIds = new Set(localEntities.map((e) => e.id));
    localEntities.forEach((e) => {
      const existing = yEntities.get(e.id);
      if (!existing || JSON.stringify(existing) !== JSON.stringify(e)) yEntities.set(e.id, e);
    });
    Array.from(yEntities.keys()).forEach((id) => {
      if (!localIds.has(id)) yEntities.delete(id);
    });

    const localConnIds = new Set(localConnections.map((c) => c.id));
    localConnections.forEach((c) => {
      const existing = yConnections.get(c.id);
      if (!existing || JSON.stringify(existing) !== JSON.stringify(c)) yConnections.set(c.id, c);
    });
    Array.from(yConnections.keys()).forEach((id) => {
      if (!localConnIds.has(id)) yConnections.delete(id);
    });
  }, LOCAL_PUSH_ORIGIN);
}

function applyDocToStore(caseId: string) {
  if (!session) return;
  const remoteEntities = Array.from(session.yEntities.values());
  const remoteConnections = Array.from(session.yConnections.values());
  applyingToStore = true;
  useStore.setState((s) => ({
    entities: [...s.entities.filter((e) => e.caseId !== caseId), ...remoteEntities],
    connections: [...s.connections.filter((c) => c.caseId !== caseId), ...remoteConnections],
  }));
  applyingToStore = false;
}

export function disconnectCollab() {
  if (!session) return;
  session.unsubscribeStore();
  session.provider.destroy();
  session.doc.destroy();
  session = null;
}

export function connectCollab(caseId: string, url: string) {
  if (session?.caseId === caseId && session.provider.url === url) return;
  disconnectCollab();

  const doc = new Y.Doc();
  const provider = new WebsocketProvider(url, `board-${caseId}`, doc, { connect: true });
  const yEntities = doc.getMap<EntityRecord>('entities');
  const yConnections = doc.getMap<ConnectionRecord>('connections');

  const { officerName } = useStore.getState();
  provider.awareness.setLocalStateField('user', { name: officerName, color: colorForName(officerName) });

  provider.once('sync', (isSynced: boolean) => {
    if (!isSynced) return;
    if (yEntities.size === 0 && yConnections.size === 0) {
      pushLocalToDoc(caseId);
    } else {
      applyDocToStore(caseId);
    }
  });

  yEntities.observe((_event, transaction) => {
    if (transaction.origin === LOCAL_PUSH_ORIGIN) return;
    applyDocToStore(caseId);
  });
  yConnections.observe((_event, transaction) => {
    if (transaction.origin === LOCAL_PUSH_ORIGIN) return;
    applyDocToStore(caseId);
  });

  const unsubscribeStore = useStore.subscribe((state, prevState) => {
    if (applyingToStore) return;
    if (state.entities === prevState.entities && state.connections === prevState.connections) return;
    pushLocalToDoc(caseId);
  });

  session = { caseId, doc, provider, yEntities, yConnections, unsubscribeStore };
}

export function setLocalSelection(entityId: string | null) {
  session?.provider.awareness.setLocalStateField('selectedEntityId', entityId);
}

export interface Peer {
  clientId: number;
  name: string;
  color: string;
  selectedEntityId: string | null;
}

export function useCollabPeers(): { connected: boolean; peers: Peer[] } {
  const collabEnabled = useStore((s) => s.collabEnabled);
  const activeCaseId = useStore((s) => s.activeCaseId);
  const syncServerUrl = useStore((s) => s.syncServerUrl);
  const [connected, setConnected] = useState(false);
  const [peers, setPeers] = useState<Peer[]>([]);

  useEffect(() => {
    if (!collabEnabled || !activeCaseId) {
      disconnectCollab();
      setConnected(false);
      setPeers([]);
      return;
    }

    connectCollab(activeCaseId, syncServerUrl);
    const provider = session?.provider;
    if (!provider) return;

    const onStatus = ({ status }: { status: string }) => setConnected(status === 'connected');
    const onAwareness = () => {
      const states = Array.from(provider.awareness.getStates().entries()).filter(
        ([clientId]) => clientId !== provider.awareness.clientID,
      );
      setPeers(
        states
          .filter(([, s]) => s.user)
          .map(([clientId, s]) => ({
            clientId,
            name: s.user.name,
            color: s.user.color,
            selectedEntityId: s.selectedEntityId ?? null,
          })),
      );
    };

    provider.on('status', onStatus);
    provider.awareness.on('change', onAwareness);
    onAwareness();
    setConnected(provider.wsconnected);

    return () => {
      provider.off('status', onStatus);
      provider.awareness.off('change', onAwareness);
    };
  }, [collabEnabled, activeCaseId, syncServerUrl]);

  useEffect(() => () => disconnectCollab(), []);

  return { connected, peers };
}
