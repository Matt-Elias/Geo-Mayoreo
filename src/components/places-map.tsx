"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AttributionControl,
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
import { getCategoryIconSvgMarkup } from "@/lib/category-icons";
import {
  fetchCustomMapStyle,
  OPENFREEMAP_STYLE_URL,
} from "@/lib/map-style";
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
  onChangePhoto?: (place: Place) => void;
  onRemovePhoto?: (place: Place) => void;
};

const POPUP_SECONDARY_BUTTON_CLASS =
  "rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-sm transition-colors hover:bg-zinc-100";

function buildPopupContent(place: Place, handlers: PopupHandlers): HTMLElement {
  const root = document.createElement("div");
  root.className = "space-y-1.5 text-sm text-zinc-900";

  if (place.photoSignedUrl) {
    const src = safeHttpUrl(place.photoSignedUrl);
    if (src) {
      const img = document.createElement("img");
      img.src = src;
      img.alt = place.name?.trim()
        ? `Foto de ${place.name.trim()}`
        : "Foto del lugar";
      img.loading = "lazy";
      img.className = "mb-2 h-36 w-full rounded-xl object-cover";
      root.appendChild(img);
    }
  }

  const title = document.createElement("p");
  title.className =
    "text-[15px] font-semibold leading-snug tracking-tight text-zinc-900";
  title.textContent =
    place.name?.trim() ||
    (place.status === "pendiente" ? "Lugar pendiente" : "Lugar sin nombre");
  root.appendChild(title);

  if (place.status === "pendiente") {
    const statusEl = document.createElement("span");
    statusEl.className =
      "inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800";
    statusEl.innerHTML = getCategoryIconSvgMarkup("clock", "h-3 w-3");
    const statusText = document.createElement("span");
    statusText.textContent = "Pendiente de completar";
    statusEl.appendChild(statusText);
    root.appendChild(statusEl);
  }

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
    notesEl.className = "text-[13px] leading-snug text-zinc-700";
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
      link.className =
        "inline-block pt-1 text-[13px] font-medium text-zinc-800 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-950";
      root.appendChild(link);
    }
  }

  if (
    handlers.onEditPlace ||
    handlers.onDeletePlace ||
    handlers.onChangePhoto ||
    handlers.onRemovePhoto
  ) {
    const actions = document.createElement("div");
    actions.className = "flex flex-wrap gap-2 pt-2.5";

    if (handlers.onEditPlace) {
      const editPlace = handlers.onEditPlace;
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent =
        place.status === "pendiente" ? "Completar" : "Editar";
      editButton.className =
        "rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800";
      editButton.addEventListener("click", (event) => {
        event.stopPropagation();
        editPlace(place);
      });
      actions.appendChild(editButton);
    }

    if (handlers.onChangePhoto) {
      const changePhoto = handlers.onChangePhoto;
      const changeButton = document.createElement("button");
      changeButton.type = "button";
      changeButton.textContent = place.photo_url
        ? "Cambiar foto"
        : "Agregar foto";
      changeButton.className = POPUP_SECONDARY_BUTTON_CLASS;
      changeButton.addEventListener("click", (event) => {
        event.stopPropagation();
        changePhoto(place);
      });
      actions.appendChild(changeButton);
    }

    if (handlers.onRemovePhoto && place.photo_url) {
      const removePhoto = handlers.onRemovePhoto;
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.textContent = "Quitar foto";
      removeButton.className =
        "rounded-full border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 shadow-sm transition-colors hover:bg-amber-50";
      removeButton.addEventListener("click", (event) => {
        event.stopPropagation();
        removePhoto(place);
      });
      actions.appendChild(removeButton);
    }

    if (handlers.onDeletePlace) {
      const deletePlace = handlers.onDeletePlace;
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Eliminar";
      deleteButton.className =
        "rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 shadow-sm transition-colors hover:bg-red-50";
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
  onChangePhoto?: (place: Place) => void;
  onRemovePhoto?: (place: Place) => void;
};

// Si dos pines quedan a <= 56 px en pantalla, se agrupan. Así sus áreas
// táctiles de 44 px tampoco se enciman entre grupos.
const CLUSTER_RADIUS_PX = 56;
const MARKER_HIT_SIZE_CLASS =
  "group flex h-11 w-11 cursor-pointer items-center justify-center";

type GroupedPlace = {
  place: Place;
  x: number;
  y: number;
};

type PlaceGroup = {
  points: GroupedPlace[];
  x: number;
  y: number;
};

function groupPlacesByScreenDistance(
  map: MapLibreMap,
  places: Place[],
): PlaceGroup[] {
  const groups: PlaceGroup[] = [];

  for (const place of places) {
    const point = map.project([place.longitude, place.latitude]);
    let targetGroup: PlaceGroup | undefined;

    for (const group of groups) {
      const dx = point.x - group.x;
      const dy = point.y - group.y;
      if (dx * dx + dy * dy <= CLUSTER_RADIUS_PX * CLUSTER_RADIUS_PX) {
        targetGroup = group;
        break;
      }
    }

    if (targetGroup) {
      targetGroup.points.push({ place, x: point.x, y: point.y });
      const count = targetGroup.points.length;
      targetGroup.x += (point.x - targetGroup.x) / count;
      targetGroup.y += (point.y - targetGroup.y) / count;
    } else {
      groups.push({
        points: [{ place, x: point.x, y: point.y }],
        x: point.x,
        y: point.y,
      });
    }
  }

  return groups;
}

export default function PlacesMap({
  places,
  pickMode = false,
  draftLatitude = null,
  draftLongitude = null,
  onPickLocation,
  onEditPlace,
  onDeletePlace,
  onChangePhoto,
  onRemovePhoto,
}: PlacesMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [mapGeneration, setMapGeneration] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    let cancelled = false;
    const controller = new AbortController();

    async function initMap() {
      let style: StyleSpecification | string = OPENFREEMAP_STYLE_URL;
      try {
        style = await fetchCustomMapStyle(controller.signal);
      } catch (error) {
        if (controller.signal.aborted || cancelled) return;
        console.error("No se pudo cargar el estilo del mapa:", error);
      }
      if (cancelled || !container) return;

      const map = new MapLibreMap({
        container,
        style,
        center: CDMX_CENTER,
        zoom: 11,
        attributionControl: false,
      });

      map.addControl(
        new NavigationControl({ showCompass: false }),
        "top-right",
      );
      map.addControl(
        new GeolocateControl({
          positionOptions: { enableHighAccuracy: true },
          trackUserLocation: false,
        }),
        "top-right",
      );
      map.addControl(
        new AttributionControl({ compact: true }),
        "bottom-left",
      );

      mapRef.current = map;
      setMapGeneration((generation) => generation + 1);
    }

    void initMap();

    return () => {
      cancelled = true;
      controller.abort();
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  const renderMarkers = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    if (places.length === 0) return;

    const groups = groupPlacesByScreenDistance(map, places);
    const markers = groups.map((group) => {
      if (group.points.length === 1) {
        const { place } = group.points[0];
        const el = document.createElement("button");
        el.type = "button";
        el.setAttribute(
          "aria-label",
          place.name?.trim() ||
            (place.status === "pendiente"
              ? "Lugar pendiente de completar"
              : "Lugar guardado"),
        );
        el.className = MARKER_HIT_SIZE_CLASS;

        const badge = document.createElement("span");
        if (place.status === "pendiente") {
          badge.className =
            "flex h-8 w-8 items-center justify-center rounded-full border-2 border-dashed border-amber-500 bg-amber-50 text-amber-700 shadow-[0_4px_10px_rgba(24,24,27,0.18)] transition-transform duration-150 group-hover:scale-110 group-focus-visible:ring-2 group-focus-visible:ring-amber-500";
          badge.innerHTML = getCategoryIconSvgMarkup("clock", "h-4 w-4");
        } else {
          badge.className =
            "flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-white shadow-[0_4px_10px_rgba(24,24,27,0.22)] transition-transform duration-150 group-hover:scale-110 group-focus-visible:ring-2 group-focus-visible:ring-zinc-900";
          badge.style.backgroundColor = place.categories?.color ?? "#18181b";
          badge.innerHTML = getCategoryIconSvgMarkup(
            place.categories?.icon,
            "h-4 w-4",
          );
        }
        el.appendChild(badge);

        const popup = new Popup({
          offset: 18,
          maxWidth: "280px",
        }).setDOMContent(
          buildPopupContent(place, {
            onEditPlace,
            onDeletePlace,
            onChangePhoto,
            onRemovePhoto,
          }),
        );

        return new Marker({ element: el, anchor: "center" })
          .setLngLat([place.longitude, place.latitude])
          .setPopup(popup)
          .addTo(map);
      }

      const count = group.points.length;
      const avgLng =
        group.points.reduce((sum, item) => sum + item.place.longitude, 0) /
        count;
      const avgLat =
        group.points.reduce((sum, item) => sum + item.place.latitude, 0) /
        count;

      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute(
        "aria-label",
        `Grupo de ${count} lugares. Toca para acercar y verlos.`,
      );
      el.title = `${count} lugares aquí`;
      el.className = MARKER_HIT_SIZE_CLASS;

      const hasPending = group.points.some(
        ({ place }) => place.status === "pendiente",
      );
      const firstCategoryColor = group.points.find(
        ({ place }) => place.categories?.color,
      )?.place.categories?.color;
      const ringColor = hasPending
        ? "#F59E0B"
        : (firstCategoryColor ?? "#18181B");

      const badge = document.createElement("span");
      badge.className =
        "flex h-10 min-w-10 items-center justify-center rounded-full border-[3px] bg-white/95 px-2.5 text-sm font-bold text-zinc-900 shadow-[0_6px_16px_rgba(24,24,27,0.2)] backdrop-blur transition-transform duration-150 group-hover:scale-110 group-focus-visible:ring-2 group-focus-visible:ring-zinc-900";
      badge.style.borderColor = ringColor;
      badge.textContent = count > 99 ? "99+" : String(count);
      el.appendChild(badge);

      const groupPoints = group.points;
      el.addEventListener("click", (event) => {
        event.stopPropagation();
        const bounds = new LngLatBounds();
        groupPoints.forEach(({ place }) => {
          bounds.extend([place.longitude, place.latitude]);
        });
        map.fitBounds(bounds, {
          padding: 72,
          maxZoom: Math.min(map.getZoom() + 3, 17),
          duration: 450,
        });
      });

      return new Marker({ element: el, anchor: "center" })
        .setLngLat([avgLng, avgLat])
        .addTo(map);
    });

    markersRef.current = markers;
  }, [
    places,
    onEditPlace,
    onDeletePlace,
    onChangePhoto,
    onRemovePhoto,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    renderMarkers();

    if (places.length > 0) {
      const bounds = new LngLatBounds();
      places.forEach((place) => {
        bounds.extend([place.longitude, place.latitude]);
      });
      map.fitBounds(bounds, { padding: 64, maxZoom: 14, duration: 0 });
    }
  }, [places, renderMarkers, mapGeneration]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    let frame: number | null = null;
    const handleViewChange = () => {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = null;
        renderMarkers();
      });
    };

    map.on("zoomend", handleViewChange);
    map.on("resize", handleViewChange);
    return () => {
      map.off("zoomend", handleViewChange);
      map.off("resize", handleViewChange);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [renderMarkers, mapGeneration]);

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
  }, [pickMode, onPickLocation, mapGeneration]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || draftLatitude === null || draftLongitude === null) return;

    const el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.className =
      "h-6 w-6 rounded-full border-2 border-white bg-zinc-900 shadow-[0_4px_12px_rgba(24,24,27,0.3)] ring-4 ring-zinc-900/20";
    const marker = new Marker({ element: el, anchor: "center" })
      .setLngLat([draftLongitude, draftLatitude])
      .addTo(map);

    return () => {
      marker.remove();
    };
  }, [draftLatitude, draftLongitude, mapGeneration]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full bg-[#F4F1EB]"
    />
  );
}
