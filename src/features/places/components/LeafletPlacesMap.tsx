import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { TaggedPlace } from '../types/place';
import {
  resolveAddressCoordinates,
  reverseGeocodeCoordinates,
  type GeoCoordinates,
} from '../services/geocodingService';

// Fix icone marker default di Leaflet con bundler Vite
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const DEFAULT_CENTER: [number, number] = [40.7736, 14.7915]; // Area Salerno / Fisciano
const DEFAULT_ZOOM = 12;
const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export interface LeafletPlacesMapProps {
  places: TaggedPlace[];
  frequentAddresses: string[];
  selectedCoords?: GeoCoordinates | null;
  onMapPointSelected: (coords: GeoCoordinates, suggestedAddress: string) => void;
}

export const LeafletPlacesMap: React.FC<LeafletPlacesMapProps> = ({
  places,
  frequentAddresses,
  selectedCoords,
  onMapPointSelected,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const [isResolvingClick, setIsResolvingClick] = useState(false);

  // Inizializzazione singola dell'istanza Leaflet
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView(DEFAULT_CENTER, DEFAULT_ZOOM);
    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = markersLayer;

    map.on('click', async (e: L.LeafletMouseEvent) => {
      const coords: GeoCoordinates = {
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      };

      setIsResolvingClick(true);
      const resolvedLabel = await reverseGeocodeCoordinates(coords.lat, coords.lng);
      setIsResolvingClick(false);

      onMapPointSelected(
        coords,
        resolvedLabel || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
      );
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, [onMapPointSelected]);

  // Rendering marker per luoghi etichettati, luoghi frequentati e selezione corrente
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    let isCancelled = false;

    async function renderMarkers() {
      if (!layer || !map) return;
      layer.clearLayers();
      const boundsPoints: L.LatLngExpression[] = [];

      // 1. Luoghi già etichettati (pin blu standard)
      for (const place of places) {
        const coords =
          place.lat !== undefined && place.lng !== undefined
            ? { lat: place.lat, lng: place.lng }
            : await resolveAddressCoordinates(place.addressPattern || place.label);

        if (isCancelled || !coords) continue;

        const point: L.LatLngExpression = [coords.lat, coords.lng];
        boundsPoints.push(point);

        L.marker(point)
          .bindPopup(
            `<strong>${place.label}</strong><br/><span style="font-size:11px;">Categoria: ${place.category}</span>`
          )
          .addTo(layer);
      }

      // 2. Top indirizzi frequentati non ancora etichettati (cerchi ambra)
      for (const addr of frequentAddresses.slice(0, 5)) {
        const alreadyTagged = places.some((p) =>
          addr.toLowerCase().includes((p.addressPattern || p.label).toLowerCase())
        );
        if (alreadyTagged) continue;

        const coords = await resolveAddressCoordinates(addr);
        if (isCancelled || !coords) continue;

        const point: L.LatLngExpression = [coords.lat, coords.lng];
        boundsPoints.push(point);

        L.circleMarker(point, {
          radius: 8,
          color: '#d97706',
          fillColor: '#f59e0b',
          fillOpacity: 0.75,
        })
          .bindPopup(
            `<strong>Luogo frequentato</strong><br/><span style="font-size:11px;">${addr}</span>`
          )
          .addTo(layer);
      }

      // 3. Punto cliccato dall'utente (cerchio verde)
      if (selectedCoords) {
        const point: L.LatLngExpression = [selectedCoords.lat, selectedCoords.lng];
        boundsPoints.push(point);

        L.circleMarker(point, {
          radius: 9,
          color: '#059669',
          fillColor: '#10b981',
          fillOpacity: 0.85,
        })
          .bindPopup('Nuovo punto selezionato')
          .addTo(layer);
      }

      if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 13);
      } else if (boundsPoints.length > 1) {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [32, 32], maxZoom: 14 });
      }
    }

    void renderMarkers();

    return () => {
      isCancelled = true;
    };
  }, [places, frequentAddresses, selectedCoords]);

  return (
    <div className="relative w-full h-80 rounded-lg overflow-hidden border border-slate-200">
      <div ref={containerRef} className="w-full h-full z-0" />
      <div className="absolute bottom-2 left-2 z-[400] bg-white/95 backdrop-blur px-2.5 py-1 rounded shadow text-[11px] text-slate-600">
        {isResolvingClick
          ? 'Ricerca indirizzo su OpenStreetMap...'
          : 'Clicca su un punto della mappa per selezionare luogo e coordinate'}
      </div>
    </div>
  );
};