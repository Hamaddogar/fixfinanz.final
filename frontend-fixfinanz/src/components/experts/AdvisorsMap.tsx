"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  ZoomControl,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L, { LatLngExpression } from "leaflet";
export interface AdvisorAddress {
  postal_code: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  full_address: string | null;
}

export interface AdvisorForMap {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  address?: AdvisorAddress | null;
  location?: string | null;
}

interface AdvisorsMapProps {
  advisors: AdvisorForMap[];
  selectedAdvisorUserId: string | null;
  onSelectAdvisor?: (userId: string) => void;
}

interface LatLng {
  lat: number;
  lng: number;
}

interface GeoEntry extends LatLng {
  address: string;
}

const GOOGLE_MAPS_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

const GERMANY_CENTER: LatLngExpression = [51.1657, 10.4515];
const DEFAULT_ZOOM = 6;
const defaultIcon = L.icon({
  iconUrl:
    "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const highlightedIcon = L.icon({
  iconUrl:
    "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const GEO_CACHE_KEY = "advisor-geo-cache-v1";

function loadGeoCache(): Record<string, GeoEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(GEO_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, GeoEntry>;
    return parsed ?? {};
  } catch {
    return {};
  }
}

function saveGeoCache(cache: Record<string, GeoEntry>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(cache));
  } catch {
  }
}

async function geocodeAddress(address: string): Promise<LatLng | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
      address,
    )}&region=de&key=${GOOGLE_MAPS_API_KEY}`;
    const res = await fetch(url);
    const data = await res.json();

    if (data.status !== "OK" || !data.results?.length) {
      return null;
    }

    const loc = data.results[0].geometry.location;
    return { lat: loc.lat, lng: loc.lng };
  } catch {
    return null;
  }
}

const FitBoundsOnMarkers: React.FC<{
  positions: LatLngExpression[];
}> = ({ positions }) => {
  const map = useMap();

  useEffect(() => {
    if (!positions.length) {
      map.setView(GERMANY_CENTER, DEFAULT_ZOOM);
      return;
    }

    const bounds = L.latLngBounds(positions as [number, number][]);
    map.fitBounds(bounds, { padding: [32, 32] });
  }, [positions, map]);

  return null;
};

export const AdvisorsMap: React.FC<AdvisorsMapProps> = ({
  advisors,
  selectedAdvisorUserId,
  onSelectAdvisor,
}) => {
  const [geoCache, setGeoCache] = useState<Record<string, GeoEntry>>({});

  useEffect(() => {
    setGeoCache(loadGeoCache());
  }, []);

  useEffect(() => {
    if (!advisors.length || !GOOGLE_MAPS_API_KEY) return;

    let cancelled = false;

    const missingAddresses: { key: string; address: string }[] = [];

    advisors.forEach((advisor) => {
      const addr = advisor.address;
      const legacy = advisor.location?.trim();

      const full = addr
        ? [
            addr.full_address,
            addr.postal_code,
            addr.city,
            addr.state,
            addr.country,
          ]
            .filter(Boolean)
            .join(", ")
        : legacy || "";

      const addressKey = full.trim();
      if (!addressKey) return;

      if (!geoCache[addressKey]) {
        missingAddresses.push({ key: addressKey, address: addressKey });
      }
    });

    const toFetch = missingAddresses.slice(0, 5);
    if (!toFetch.length) return;

    (async () => {
      const newEntries: Record<string, GeoEntry> = {};

      for (const item of toFetch) {
        const coords = await geocodeAddress(item.address);
        if (cancelled || !coords) continue;
        newEntries[item.key] = {
          address: item.address,
          lat: coords.lat,
          lng: coords.lng,
        };
      }

      if (!cancelled && Object.keys(newEntries).length) {
        setGeoCache((prev) => {
          const merged = { ...prev, ...newEntries };
          saveGeoCache(merged);
          return merged;
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [advisors, GOOGLE_MAPS_API_KEY, Object.keys(geoCache).length]);

  const advisorMarkers = useMemo(() => {
    return advisors
      .map((advisor) => {
        const addr = advisor.address;
        const legacy = advisor.location?.trim();

        const full = addr
          ? [
              addr.full_address,
              addr.postal_code,
              addr.city,
              addr.state,
              addr.country,
            ]
              .filter(Boolean)
              .join(", ")
          : legacy || "";

        const addressKey = full.trim();
        if (!addressKey) return null;

        const entry = geoCache[addressKey];
        if (!entry) return null;

        return {
          advisor,
          position: [entry.lat, entry.lng] as LatLngExpression,
        };
      })
      .filter(Boolean) as { advisor: AdvisorForMap; position: LatLngExpression }[];
  }, [advisors, geoCache]);

  const positions = advisorMarkers.map((m) => m.position);

  return (
    <div className="relative z-0 h-full min-h-[400px] w-full overflow-hidden rounded-2xl bg-white shadow-lg">
      <MapContainer
        center={GERMANY_CENTER}
        zoom={DEFAULT_ZOOM}
        scrollWheelZoom
        zoomControl={false}
        style={{
          height: "100%",
          width: "100%",
          position: "relative",
          zIndex: 0,
        }}
      >
        <ZoomControl position="topright" />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {!!positions.length && <FitBoundsOnMarkers positions={positions} />}

        {advisorMarkers.map(({ advisor, position }) => {
          const isSelected = advisor.user_id === selectedAdvisorUserId;
          const displayName = `${advisor.first_name || ""} ${
            advisor.last_name || ""
          }`.trim() || "Finanzexperte";

          return (
            <Marker
              key={advisor.user_id}
              position={position}
              icon={isSelected ? highlightedIcon : defaultIcon}
              eventHandlers={{
                click: () => {
                  if (onSelectAdvisor) {
                    onSelectAdvisor(advisor.user_id);
                  }
                },
              }}
            >
              <Popup offset={[0, 10]}>
                <div className=" text-sm p-0!">
                  <p className="font-semibold text-secondary ">{displayName}</p>
                  {advisor.address?.city && (
                    <p className="text-xs text-muted-foreground">
                      {advisor?.address?.postal_code} {advisor?.address?.city}
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};

export default AdvisorsMap;

