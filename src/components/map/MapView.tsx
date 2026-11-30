import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, X } from 'lucide-react';
import { useStore } from '../../lib/store';
import { ICONS } from '../../lib/icons';
import type { EntityRecord } from '../../lib/types';
import { useSkin } from '../../lib/skin';

const DEFAULT_CENTER: [number, number] = [20, 0];
const DEFAULT_ZOOM = 2;

function markerIcon(color: string, selected: boolean) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width: 22px; height: 22px; border-radius: 9999px; background: ${color};
      border: 2px solid white; box-shadow: 0 1px 4px rgba(0,0,0,0.4);
      ${selected ? `outline: 2px solid ${color}; outline-offset: 2px;` : ''}
    "></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -14],
  });
}

function ClickToPlace() {
  const placingEntityId = useStore((s) => s.placingEntityId);
  const updateEntity = useStore((s) => s.updateEntity);
  const setPlacingEntityId = useStore((s) => s.setPlacingEntityId);

  useMapEvents({
    click(e) {
      if (!placingEntityId) return;
      updateEntity(placingEntityId, { geo: { lat: e.latlng.lat, lng: e.latlng.lng } });
      setPlacingEntityId(null);
    },
  });
  return null;
}

function FitToEntities({ entities }: { entities: EntityRecord[] }) {
  const map = useMap();
  const skin = useSkin();
  const key = entities.map((e) => `${e.geo!.lat},${e.geo!.lng}`).join('|');

  useEffect(() => {
    if (entities.length === 0) return;
    if (entities.length === 1) {
      map.setView([entities[0].geo!.lat, entities[0].geo!.lng], 12);
      return;
    }
    const bounds = L.latLngBounds(entities.map((e) => [e.geo!.lat, e.geo!.lng] as [number, number]));
    // Glass floats the sidebar and toolbar over the map, so keep markers clear of them.
    map.fitBounds(
      bounds,
      skin === 'glass' ? { paddingTopLeft: [320, 100], paddingBottomRight: [60, 60] } : { padding: [60, 60] },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, skin]);

  return null;
}

// Leaflet measures its container once; when the inspector or sidebar resizes
// the pane afterwards, the uncovered strip stays blank until told to re-measure.
function TrackContainerSize() {
  const map = useMap();
  useEffect(() => {
    // Deferred a frame: re-measuring inside the callback triggers a ResizeObserver loop warning.
    const observer = new ResizeObserver(() => requestAnimationFrame(() => map.invalidateSize()));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

export function MapView() {
  const activeCaseId = useStore((s) => s.activeCaseId);
  const activeCase = useStore((s) => s.cases.find((c) => c.id === activeCaseId));
  const allEntities = useStore((s) => s.entities);
  const allConnections = useStore((s) => s.connections);
  const entities = useMemo(() => allEntities.filter((e) => e.caseId === activeCaseId), [allEntities, activeCaseId]);
  const connections = useMemo(
    () => allConnections.filter((c) => c.caseId === activeCaseId),
    [allConnections, activeCaseId],
  );
  const selectedEntityId = useStore((s) => s.selectedEntityId);
  const selectEntity = useStore((s) => s.selectEntity);
  const updateEntity = useStore((s) => s.updateEntity);
  const placingEntityId = useStore((s) => s.placingEntityId);
  const setPlacingEntityId = useStore((s) => s.setPlacingEntityId);

  const placed = entities.filter((e) => e.geo);
  const unplaced = entities.filter((e) => !e.geo);
  const placingEntity = entities.find((e) => e.id === placingEntityId);

  const lines = connections
    .map((c) => {
      const source = entities.find((e) => e.id === c.sourceId);
      const target = entities.find((e) => e.id === c.targetId);
      if (!source?.geo || !target?.geo) return null;
      const relType = activeCase?.relationshipTypes.find((rt) => rt.id === c.relationshipTypeId);
      return { id: c.id, positions: [source.geo, target.geo] as const, relType };
    })
    .filter((l): l is NonNullable<typeof l> => l !== null);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        className="h-full w-full"
        style={{ background: '#e5e7eb' }}
      >
        <TrackContainerSize />
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <ClickToPlace />
        {placed.length > 0 && <FitToEntities entities={placed} />}

        {lines.map((l) => (
          <Polyline
            key={l.id}
            positions={l.positions.map((g) => [g.lat, g.lng])}
            pathOptions={{
              color: l.relType?.color ?? '#64748b',
              weight: 2,
              dashArray: l.relType?.dashed ? '6 6' : undefined,
            }}
          />
        ))}

        {placed.map((entity) => {
          const type = activeCase?.entityTypes.find((t) => t.id === entity.typeId);
          const color = type?.color ?? '#64748b';
          return (
            <Marker
              key={entity.id}
              position={[entity.geo!.lat, entity.geo!.lng]}
              icon={markerIcon(color, entity.id === selectedEntityId)}
              draggable
              eventHandlers={{
                click: () => selectEntity(entity.id),
                dragend: (e) => {
                  const { lat, lng } = e.target.getLatLng();
                  updateEntity(entity.id, { geo: { lat, lng } });
                },
              }}
            >
              <Popup>
                <span className="text-xs font-semibold">{entity.name}</span>
                <br />
                <span className="text-[10px] uppercase text-neutral-500">{type?.name}</span>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {placingEntity && (
        <div className="pointer-events-none absolute inset-x-0 top-3 z-[500] flex justify-center">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-neutral-900 px-4 py-2 text-xs font-medium text-white shadow-lg dark:bg-white dark:text-neutral-900">
            <MapPin size={13} />
            Click the map to place &ldquo;{placingEntity.name}&rdquo;
            <button
              onClick={() => setPlacingEntityId(null)}
              className="ml-1 rounded-full p-0.5 hover:bg-white/20 dark:hover:bg-black/10"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      )}

      {unplaced.length > 0 && (
        <div className="cb-float absolute bottom-3 left-3 right-3 z-[500] max-w-xs rounded-lg border border-neutral-200 bg-white/95 p-2.5 shadow-lg backdrop-blur dark:border-neutral-700 dark:bg-neutral-900/95">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
            Not yet placed ({unplaced.length})
          </p>
          <div className="flex flex-wrap gap-1">
            {unplaced.map((entity) => {
              const type = activeCase?.entityTypes.find((t) => t.id === entity.typeId);
              const Icon = ICONS[type?.icon ?? 'circle'];
              return (
                <button
                  key={entity.id}
                  onClick={() => setPlacingEntityId(entity.id)}
                  title={`Click to place ${entity.name}`}
                  className="flex items-center gap-1 rounded-full border border-neutral-200 py-1 pl-1 pr-2 text-[11px] text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
                >
                  <span
                    className="flex h-4 w-4 items-center justify-center rounded-full"
                    style={{ background: type?.color ?? '#64748b' }}
                  >
                    <Icon size={9} color="white" />
                  </span>
                  {entity.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
