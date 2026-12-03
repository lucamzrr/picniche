import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useState } from 'react';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { IconClose } from '../components/Icons';
import { SpotImage } from '../components/SpotImage';
import { getCategory } from '../data/categories';
import { getCity } from '../data/cities';
import type { Filters, SpotResult } from '../lib/filters';
import { formatDistance } from '../lib/geo';
import type { LatLng } from '../types';

interface Props {
  results: SpotResult[];
  filters: Filters;
  userPos: LatLng | null;
}

const iconCache = new Map<string, L.DivIcon>();
function pinIcon(color: string, viral: boolean) {
  const key = `${color}-${viral}`;
  if (!iconCache.has(key)) {
    iconCache.set(
      key,
      L.divIcon({
        className: 'pin-wrap',
        html: `<span class="pin" style="--c:${color}">${viral ? '<i class="pin-star"></i>' : ''}</span>`,
        iconSize: [30, 38],
        iconAnchor: [15, 36],
        popupAnchor: [0, -32],
      }),
    );
  }
  return iconCache.get(key)!;
}

/** Pastille de regroupement : les spots trop proches sont réunis, un appui zoome dessus. */
const clusterIcon = (cluster: { getChildCount: () => number }) =>
  L.divIcon({
    className: 'cluster-wrap',
    html: `<span class="cluster">${cluster.getChildCount()}</span>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });

/**
 * Recentre la carte quand la ville, le mode ou les résultats changent :
 * en mode ville, cadre tous les spots affichés (marqueurs plus faciles à toucher).
 */
function Recenter({ center, zoom, points }: { center: LatLng; zoom: number; points: LatLng[] | null }) {
  const map = useMap();
  const key = points ? points.map((p) => `${p.lat},${p.lng}`).join('|') : '';
  useEffect(() => {
    if (points && points.length > 1) {
      map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number])), {
        padding: [36, 36],
        maxZoom: 16,
      });
    } else if (points && points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 15);
    } else {
      map.setView([center.lat, center.lng], zoom);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, center.lat, center.lng, zoom, key]);
  return null;
}

export function MapScreen({ results, filters, userPos }: Props) {
  const [tilesFailed, setTilesFailed] = useState(false);
  const [noticeClosed, setNoticeClosed] = useState(false);
  const city = getCity(filters.cityId);
  const nearby = filters.mode === 'nearby' && userPos;
  const center = nearby ? userPos : city.center;
  const zoom = nearby ? 14 : city.zoom;
  // En mode ville, on cadre les résultats ; en mode « Autour de moi », on centre sur l'utilisateur.
  const points = nearby ? null : results.map((r) => r.spot.coords);
  const tileHandlers = useMemo(() => ({ tileerror: () => setTilesFailed(true) }), []);

  return (
    <div className={`map-wrap ${tilesFailed ? 'no-tiles' : ''}`}>
      <MapContainer center={[center.lat, center.lng]} zoom={zoom} className="map" zoomControl={false} attributionControl>
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
          eventHandlers={tileHandlers}
        />
        <Recenter center={center} zoom={zoom} points={points} />
        {userPos && (
          <CircleMarker center={[userPos.lat, userPos.lng]} radius={8} pathOptions={{ color: '#fbf8f1', weight: 3, fillColor: '#4b5e45', fillOpacity: 1 }} />
        )}
        <MarkerClusterGroup
          chunkedLoading
          maxClusterRadius={42}
          showCoverageOnHover={false}
          spiderfyOnMaxZoom
          iconCreateFunction={clusterIcon}
        >
        {results.map(({ spot, distanceKm }) => {
          const cat = getCategory(spot.category);
          return (
            <Marker
              key={spot.id}
              position={[spot.coords.lat, spot.coords.lng]}
              icon={pinIcon(cat.color, !!spot.tiktok?.viral)}
              title={spot.name}
              alt={spot.name}
            >
              <Popup className="spot-popup" closeButton={false} maxWidth={260} minWidth={240}>
                <a href={`#spot-${spot.id}`} className="popup-card">
                  <div className="popup-media"><SpotImage photo={spot.photos[0]} category={spot.category} /></div>
                  <div className="popup-body">
                    <span className="popup-cat">{cat.label}{!spot.coordsVerified ? ' · position approx.' : ''}</span>
                    <strong>{spot.name}</strong>
                    <span className="popup-meta">
                      {spot.area}{distanceKm != null ? ` · ${formatDistance(distanceKm)}` : ''}
                    </span>
                    <span className="popup-cta">Voir la fiche</span>
                  </div>
                </a>
              </Popup>
            </Marker>
          );
        })}
        </MarkerClusterGroup>
      </MapContainer>
      {tilesFailed && !noticeClosed && (
        <div className="map-notice" role="status">
          <p>Le fond de carte ne peut pas se charger ici. Les repères restent à leur place : touchez-en un pour ouvrir sa fiche.</p>
          <button type="button" className="notice-close" onClick={() => setNoticeClosed(true)} aria-label="Fermer le message">
            <IconClose width={16} height={16} />
          </button>
        </div>
      )}
      {results.length === 0 && (
        <p className="map-notice map-notice-top">Aucun spot ne correspond à ces filtres.</p>
      )}
    </div>
  );
}
