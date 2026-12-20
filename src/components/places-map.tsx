"use client";

import { useEffect, useRef } from "react";
import {
  GeolocateControl,
  getVersion,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
  type StyleSpecification,
} from "maplibre-gl";
import type { Place } from "@/lib/types/place";

const CDMX_CENTER: [number, number] = [-99.1332, 19.4326];

// Turbopack no emite el módulo hermano que importa el worker de MapLibre v6.
// Usamos la copia servida desde public/ (scripts/copy-maplibre-worker.mjs).
if (typeof window !== "undefined") {
  setWorkerUrl(
    new URL(
      `/vendor/maplibre-gl/maplibre-gl-worker.mjs?v=${getVersion()}`,
      window.location.origin,
    ).toString(),
  );
}

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString();
    }
  } catch {
    // URL inválida: se ignora.
  }
  return null;
}

function buildPopupContent(place: Place): HTMLElement {
  const root = document.createElement("div");
  root.className = "space-y-1 text-sm text-zinc-900";

  const title = document.createElement("p");
  title.className = "font-semibold";
  title.textContent = place.name?.trim() || "Lugar sin nombre";
  root.appendChild(title);

  const meta = [place.type, place.market_name, place.categories?.name].filter(
    Boolean,
  );
  if (meta.length > 0) {
    const metaEl = document.createElement("p");
    metaEl.className = "text-xs text-zinc-500";
    metaEl.textContent = meta.join(" · ");
    root.appendChild(metaEl);
  }

  if (place.notes?.trim()) {
    const notesEl = document.createElement("p");
    notesEl.className = "text-zinc-700";
    notesEl.textContent = place.notes.trim();
    root.appendChild(notesEl);
  }

  if (place.google_maps_url) {
    const href = safeHttpUrl(place.google_maps_url);
    if (href) {
      const link = document.createElement("a");
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Abrir en Google Maps ↗";
      link.className = "inline-block pt-1 font-medium text-blue-600 underline";
      root.appendChild(link);
    }
  }

  return root;
}

export default function PlacesMap({ places }: { places: Place[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const style: StyleSpecification = {
      version: 8,
      sources: {
        osm: {
          type: "raster",
          tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          maxzoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        },
      },
      layers: [
        {
          id: "osm",
          type: "raster",
          source: "osm",
        },
      ],
    };

    const map = new MapLibreMap({
      container: containerRef.current,
      style,
      center: CDMX_CENTER,
      zoom: 11,
    });

    map.addControl(new NavigationControl(), "top-right");
    map.addControl(
      new GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: false,
      }),
      "top-right",
    );

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    const markers = places.map((place) => {
      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", place.name?.trim() || "Lugar guardado");
      el.className =
        "block h-5 w-5 cursor-pointer rounded-full border-2 border-white shadow-md transition-transform hover:scale-125";
      el.style.backgroundColor = place.categories?.color ?? "#18181b";

      const popup = new Popup({
        offset: 14,
        maxWidth: "280px",
      }).setDOMContent(buildPopupContent(place));

      return new Marker({ element: el, anchor: "center" })
        .setLngLat([place.longitude, place.latitude])
        .setPopup(popup)
        .addTo(map);
    });

    markersRef.current = markers;

    if (places.length > 0) {
      const bounds = new LngLatBounds();
      places.forEach((place) => {
        bounds.extend([place.longitude, place.latitude]);
      });
      map.fitBounds(bounds, { padding: 64, maxZoom: 14, duration: 0 });
    }
  }, [places]);

  return <div ref={containerRef} className="h-full w-full" />;
}
