'use client';

import * as React from 'react';
import { Navigation, Compass, AlertCircle } from 'lucide-react';
import { CITY_CONFIG, Locality, calculateDistanceKm } from '@bookwise/shared';

export interface MapProviderItem {
  id: string;
  businessName: string;
  hourlyRate: number;
  address: string;
  city?: string;
  latitude?: number | null;
  longitude?: number | null;
  ratingAverage: number;
  ratingCount: number;
  isVerified?: boolean;
  category?: {
    id?: string;
    name: string;
    slug?: string;
  } | null;
  services?: {
    id: string;
    title: string;
    price: number;
  }[];
  distanceKm?: number;
}

interface ProviderMapProps {
  providers: MapProviderItem[];
  selectedProviderId?: string | null;
  onSelectProvider?: (id: string) => void;
  userLocation?: { lat: number; lng: number };
  radiusKm?: number;
  showUserRadius?: boolean;
  className?: string;
  onLocalityChange?: (locality: Locality) => void;
}

const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function hasValidCoordinates(p: {
  latitude?: number | null;
  longitude?: number | null;
}): p is { latitude: number; longitude: number } {
  return (
    typeof p.latitude === 'number' &&
    typeof p.longitude === 'number' &&
    Number.isFinite(p.latitude) &&
    Number.isFinite(p.longitude) &&
    !(p.latitude === 0 && p.longitude === 0) &&
    Math.abs(p.latitude) <= 90 &&
    Math.abs(p.longitude) <= 180
  );
}

export function ProviderMap({
  providers,
  selectedProviderId,
  onSelectProvider,
  userLocation = { lat: 19.076, lng: 72.8777 },
  radiusKm = 15,
  showUserRadius = false,
  className = 'h-[550px] w-full',
  onLocalityChange,
}: ProviderMapProps) {
  const mapContainerRef = React.useRef<HTMLDivElement>(null);
  const mapInstanceRef = React.useRef<any>(null);
  const leafletRef = React.useRef<any>(null);
  const markersRef = React.useRef<Map<string, any>>(new Map());
  const circleRef = React.useRef<any>(null);
  const userMarkerRef = React.useRef<any>(null);
  const tileLayerRef = React.useRef<any>(null);

  const [mapLoaded, setMapLoaded] = React.useState(false);
  const [tileErrorCount, setTileErrorCount] = React.useState(0);

  const mappableProviders = React.useMemo(
    () => providers.filter((p) => hasValidCoordinates(p)),
    [providers]
  );
  const unmappedCount = providers.length - mappableProviders.length;

  const safeFocusMap = React.useCallback(
    (center: [number, number], zoom: number, duration = 0.8) => {
      const map = mapInstanceRef.current;
      const container = mapContainerRef.current;
      if (!map || !container) return;
      if (
        !Number.isFinite(center[0]) ||
        !Number.isFinite(center[1]) ||
        !Number.isFinite(zoom)
      ) {
        return;
      }

      const isVisible =
        container.clientWidth > 0 &&
        container.clientHeight > 0 &&
        container.offsetParent !== null;

      try {
        map.invalidateSize({ animate: false });
        if (isVisible) {
          map.flyTo(center, zoom, { duration });
        } else {
          map.setView(center, zoom, { animate: false });
        }
      } catch {
        // Ignore transient Leaflet animation frames during teardown
      }
    },
    []
  );

  // Initialize Leaflet map with OpenStreetMap / env-configured tile provider
  React.useEffect(() => {
    let isMounted = true;
    let resizeObserver: ResizeObserver | null = null;

    async function initMap() {
      const container = mapContainerRef.current;
      if (!container || mapInstanceRef.current) return;

      const L = (await import('leaflet')).default;
      if (!isMounted || !mapContainerRef.current) return;

      // Clear any stale Leaflet container marker left behind by fast route/StrictMode transitions
      if ((mapContainerRef.current as any)._leaflet_id) {
        try {
          delete (mapContainerRef.current as any)._leaflet_id;
        } catch {
          (mapContainerRef.current as any)._leaflet_id = undefined;
        }
      }

      leafletRef.current = L;

      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      const initLat = Number.isFinite(userLocation.lat) ? userLocation.lat : 19.076;
      const initLng = Number.isFinite(userLocation.lng) ? userLocation.lng : 72.8777;

      const map = L.map(mapContainerRef.current, {
        center: [initLat, initLng],
        zoom: 12,
        zoomControl: false,
      });

      const tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL?.trim() || DEFAULT_TILE_URL;
      const tileAttribution =
        process.env.NEXT_PUBLIC_MAP_ATTRIBUTION?.trim() || DEFAULT_TILE_ATTRIBUTION;

      const tileLayer = L.tileLayer(tileUrl, {
        attribution: tileAttribution,
        maxZoom: 19,
      });

      tileLayer.on('tileerror', () => {
        if (isMounted) setTileErrorCount((c) => c + 1);
      });
      tileLayer.on('tileload', () => {
        if (isMounted) setTileErrorCount(0);
      });

      tileLayer.addTo(map);
      tileLayerRef.current = tileLayer;

      L.control.zoom({ position: 'topright' }).addTo(map);

      if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
        resizeObserver = new ResizeObserver((entries) => {
          const entry = entries[0];
          if (!entry || !mapInstanceRef.current) return;
          if (entry.contentRect.width > 0 && entry.contentRect.height > 0) {
            try {
              mapInstanceRef.current.invalidateSize({ animate: false });
            } catch {
              // Ignore during teardown
            }
          }
        });
        resizeObserver.observe(mapContainerRef.current);
      }

      mapInstanceRef.current = map;
      setMapLoaded(true);
    }

    initMap();

    return () => {
      isMounted = false;
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      markersRef.current.clear();
      if (tileLayerRef.current) {
        try {
          tileLayerRef.current.off();
        } catch {}
        tileLayerRef.current = null;
      }
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.stop();
          mapInstanceRef.current.remove();
        } catch {}
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update User Location Marker, Radius Circle & Centering
  React.useEffect(() => {
    if (!mapInstanceRef.current || !leafletRef.current || !mapLoaded) return;
    const L = leafletRef.current;
    const map = mapInstanceRef.current;

    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }
    if (circleRef.current) {
      map.removeLayer(circleRef.current);
      circleRef.current = null;
    }

    const userIcon = L.divIcon({
      className: 'user-location-pin',
      html: `
        <div style="position: relative; width: 22px; height: 22px;">
          <div style="position: absolute; width: 22px; height: 22px; border-radius: 9999px; background: rgba(23, 36, 58, 0.25); animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          <div style="position: absolute; top: 4px; left: 4px; width: 14px; height: 14px; border-radius: 9999px; background: #17243A; border: 2.5px solid #ffffff; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.2);"></div>
        </div>
      `,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], {
      icon: userIcon,
      zIndexOffset: 500,
    })
      .bindTooltip('Current Search Center', { direction: 'top', offset: [0, -10] })
      .addTo(map);

    if (showUserRadius) {
      circleRef.current = L.circle([userLocation.lat, userLocation.lng], {
        radius: radiusKm * 1000,
        color: '#17243A',
        weight: 1.5,
        opacity: 0.65,
        fillColor: '#233B5D',
        fillOpacity: 0.08,
        dashArray: '4, 6',
      }).addTo(map);
    }

    safeFocusMap([userLocation.lat, userLocation.lng], showUserRadius ? 12.5 : 11.5, 0.8);
  }, [userLocation, radiusKm, showUserRadius, mapLoaded, safeFocusMap]);

  // Update Provider Markers (only providers with valid coordinates)
  React.useEffect(() => {
    if (!mapInstanceRef.current || !leafletRef.current || !mapLoaded) return;
    const L = leafletRef.current;
    const map = mapInstanceRef.current;

    markersRef.current.forEach((marker) => {
      marker.off();
      map.removeLayer(marker);
    });
    markersRef.current.clear();

    mappableProviders.forEach((p) => {
      const isSelected = selectedProviderId === p.id;
      const distance =
        p.distanceKm !== undefined
          ? p.distanceKm
          : showUserRadius
          ? calculateDistanceKm(userLocation.lat, userLocation.lng, p.latitude!, p.longitude!)
          : undefined;

      const ratingLabel = p.ratingCount > 0 ? `★${Number(p.ratingAverage).toFixed(1)}` : 'New';
      const categoryLabel = escapeHtml(p.category?.name || 'Local Service');
      const businessNameSafe = escapeHtml(p.businessName);
      const addressSafe = escapeHtml(p.address || p.city || CITY_CONFIG.name);
      const firstService = p.services?.[0];

      const pinHtml = `
        <div class="custom-provider-pin" style="cursor: pointer;">
          <div style="
            display: flex;
            align-items: center;
            gap: 4px;
            padding: 4px 9px;
            border-radius: 9999px;
            background: ${isSelected ? '#E9A23B' : '#17243A'};
            color: ${isSelected ? '#17243A' : '#ffffff'};
            font-size: 11px;
            font-weight: 700;
            font-family: Inter, system-ui, sans-serif;
            box-shadow: 0 4px 10px rgba(23,36,58,0.28);
            border: 2px solid #ffffff;
            white-space: nowrap;
          ">
            <span>₹${p.hourlyRate}</span>
            <span style="opacity: 0.85; font-size: 10px;">${ratingLabel}</span>
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'custom-pin-container',
        html: pinHtml,
        iconSize: [72, 26],
        iconAnchor: [36, 13],
      });

      const popupHtml = `
        <div style="width: 240px; padding: 12px; font-family: Inter, system-ui, sans-serif;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; gap: 6px;">
            <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; background: #F8F6F1; color: #17243A; padding: 2px 6px; border-radius: 6px; border: 1px solid #E6E8EB;">
              ${categoryLabel}
            </span>
            <span style="font-size: 11px; font-weight: 700; color: #8A5A10;">
              ${p.ratingCount > 0 ? `★ ${Number(p.ratingAverage).toFixed(1)} (${p.ratingCount})` : 'New'}
            </span>
          </div>

          <div style="font-size: 13px; font-weight: 800; color: #17243A; line-height: 1.25; margin-bottom: 4px;">
            ${businessNameSafe}
          </div>

          <div style="font-size: 11px; color: #566173; margin-bottom: 6px;">
            ${addressSafe}${distance !== undefined ? ` &bull; <strong style="color: #17243A;">${distance} km away</strong>` : ''}
          </div>

          ${
            firstService
              ? `<div style="font-size: 11px; color: #202938; margin-bottom: 8px; background: #F8F6F1; padding: 4px 6px; border-radius: 6px;">
                  ${escapeHtml(firstService.title)} &bull; <strong>₹${firstService.price}</strong>
                </div>`
              : ''
          }

          <div style="display: flex; align-items: center; justify-content: space-between; border-top: 1px solid #E6E8EB; padding-top: 8px;">
            <div>
              <span style="font-size: 9px; color: #687385; display: block;">Starting at</span>
              <span style="font-size: 14px; font-weight: 800; color: #17243A;">₹${p.hourlyRate}</span>
            </div>
            <a href="/providers/${encodeURIComponent(p.id)}" style="
              display: inline-block;
              background: #E9A23B;
              color: #17243A;
              font-size: 11px;
              font-weight: 800;
              padding: 6px 12px;
              border-radius: 8px;
              text-decoration: none;
            ">
              Book Slot
            </a>
          </div>
        </div>
      `;

      const marker = L.marker([p.latitude!, p.longitude!], {
        icon: customIcon,
        zIndexOffset: isSelected ? 1000 : 100,
      })
        .bindPopup(popupHtml, { maxWidth: 280 })
        .addTo(map);

      marker.on('click', () => {
        if (onSelectProvider) {
          onSelectProvider(p.id);
        }
      });

      markersRef.current.set(p.id, marker);
    });
  }, [mappableProviders, selectedProviderId, userLocation, showUserRadius, mapLoaded, onSelectProvider]);

  // Pan to selected provider when selectedProviderId changes
  React.useEffect(() => {
    if (!mapInstanceRef.current || !selectedProviderId || !mapLoaded) return;
    const provider = mappableProviders.find((p) => p.id === selectedProviderId);
    const marker = markersRef.current.get(selectedProviderId);

    if (provider && mapInstanceRef.current) {
      safeFocusMap([provider.latitude!, provider.longitude!], 14, 1.0);
      if (marker) {
        marker.openPopup();
      }
    }
  }, [selectedProviderId, mappableProviders, mapLoaded, safeFocusMap]);

  const handleRecenter = () => {
    safeFocusMap([userLocation.lat, userLocation.lng], 12.5, 0.9);
  };

  return (
    <div className="relative isolate z-0 rounded-2xl overflow-hidden border border-[#E6E8EB] dark:border-[#233B5D] shadow-elevation-1 bg-white dark:bg-[#141F30]">
      {/* Map Container */}
      <div ref={mapContainerRef} className={className} />

      {/* Top Controls & Status Notices */}
      <div className="absolute top-4 left-4 right-14 z-[400] flex flex-wrap items-center gap-2 pointer-events-none">
        <button
          type="button"
          onClick={handleRecenter}
          className="pointer-events-auto px-3 py-2 rounded-xl bg-white/95 dark:bg-[#141F30]/95 backdrop-blur-md border border-[#E6E8EB] dark:border-[#233B5D] text-xs font-bold text-[#17243A] dark:text-white shadow-elevation-2 hover:bg-[#F8F6F1] dark:hover:bg-[#17243A] flex items-center gap-1.5 transition-all"
        >
          <Navigation className="w-3.5 h-3.5 text-[#17243A] dark:text-[#E9A23B]" />
          <span>Center on Locality</span>
        </button>

        {unmappedCount > 0 && (
          <div className="pointer-events-auto px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#141F30]/95 border border-[#E6E8EB] dark:border-[#233B5D] text-[11px] font-medium text-[#566173] dark:text-[#A9B4C6] shadow">
            {unmappedCount} listed provider{unmappedCount > 1 ? 's' : ''} without map coordinates
          </div>
        )}
      </div>

      {/* Tile Load Failure Fallback Banner */}
      {tileErrorCount >= 3 && (
        <div className="absolute top-16 left-4 right-4 z-[400] p-3 rounded-xl bg-[#FDF6EA]/95 dark:bg-[#17243A]/95 border border-[#E9A23B]/40 text-xs text-[#8A5A10] dark:text-[#E9A23B] flex items-center gap-2 shadow">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Map tiles could not be loaded right now. Use the provider list to browse and book.</span>
        </div>
      )}

      {/* Locality Quick Selector Overlay at Bottom */}
      <div className="absolute bottom-4 left-4 right-4 z-[400]">
        <div className="bg-white/95 dark:bg-[#141F30]/95 backdrop-blur-md border border-[#E6E8EB] dark:border-[#233B5D] rounded-xl p-2 shadow-elevation-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-1 text-[11px] font-bold text-[#687385] shrink-0 pl-1.5">
            <Compass className="w-3.5 h-3.5 text-[#E9A23B]" />
            <span>{CITY_CONFIG.name} Hubs:</span>
          </div>

          {CITY_CONFIG.areas.map((loc) => (
            <button
              key={loc.slug}
              type="button"
              onClick={() => {
                safeFocusMap([loc.lat, loc.lng], 13.5, 1.0);
                if (onLocalityChange) {
                  onLocalityChange(loc);
                }
              }}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#202938] dark:text-slate-200 hover:bg-[#17243A] hover:text-white dark:hover:bg-[#E9A23B] dark:hover:text-[#17243A] shrink-0 transition-colors"
            >
              {loc.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
