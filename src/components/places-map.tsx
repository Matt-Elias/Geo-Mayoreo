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
  type MapMouseEvent,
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

type PopupHandlers = {
  onEditPlace?: (place: Place) => void;
  onDeletePlace?: (place: Place) => void;
};

function buildPopupContent(place: Place, handlers: PopupHandlers): HTMLElement {
  const root = document.createElement("div");
  root.className = "space-y-1 text-sm text-zinc-900";

  if (place.photoSignedUrl) {
    const src = safeHttpUrl(place.photoSignedUrl);
    if (src) {
      const img = document.createElement("img");
      img.src = src;
      img.alt = place.name?.trim()
        ? `Foto de ${place.name.trim()}`
        : "Foto del lugar";
      img.loading = "lazy";
      img.className = "mb-2 h-36 w-full rounded-lg object-cover";
      root.appendChild(img);
    }
  }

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

  if (handlers.onEditPlace || handlers.onDeletePlace) {
    const actions = document.createElement("div");
    actions.className = "flex gap-2 pt-2";

    if (handlers.onEditPlace) {
      const editPlace = handlers.onEditPlace;
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Editar";
      editButton.className =
        "rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100";
      editButton.addEventListener("click", (event) => {
        event.stopPropagation();
        editPlace(place);
      });
      actions.appendChild(editButton);
    }

    if (handlers.onDeletePlace) {
      const deletePlace = handlers.onDeletePlace;
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Eliminar";
      deleteButton.className =
        "rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50";
      deleteButton.addEventListener("click", (event) => {
        event.stopPropagation();
        deletePlace(place);
      });
      actions.appendChild(deleteButton);
    }

    root.appendChild(actions);
  }

  return root;
}

type PlacesMapProps = {
  places: Place[];
  pickMode?: boolean;
  draftLatitude?: number | null;
  draftLongitude?: number | null;
  onPickLocation?: (coords: { latitude: number; longitude: number }) => void;
  onEditPlace?: (place: Place) => void;
  onDeletePlace?: (place: Place) => void;
};

export default function PlacesMap({
  places,
  pickMode = false,
  draftLatitude = null,
  draftLongitude = null,
  onPickLocation,
  onEditPlace,
  onDeletePlace,
}: PlacesMapProps) {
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
      }).setDOMContent(
        buildPopupContent(place, { onEditPlace, onDeletePlace }),
      );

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
  }, [places, onEditPlace, onDeletePlace]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const canvas = map.getCanvas();
    canvas.style.cursor = pickMode ? "crosshair" : "";

    if (!pickMode || !onPickLocation) {
      return () => {
        canvas.style.cursor = "";
      };
    }

    const handleClick = (event: MapMouseEvent) => {
      onPickLocation({
        latitude: event.lngLat.lat,
        longitude: event.lngLat.lng,
      });
    };
    map.on("click", handleClick);

    return () => {
      map.off("click", handleClick);
      canvas.style.cursor = "";
    };
  }, [pickMode, onPickLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || draftLatitude === null || draftLongitude === null) return;

    const el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.className =
      "h-5 w-5 rounded-full border-2 border-white bg-orange-500 shadow-md ring-4 ring-orange-500/30";
    const marker = new Marker({ element: el, anchor: "center" })
      .setLngLat([draftLongitude, draftLatitude])
      .addTo(map);

    return () => {
      marker.remove();
    };
  }, [draftLatitude, draftLongitude]);

  return <div ref={containerRef} className="h-full w-full" />;
}
