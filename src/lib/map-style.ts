import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

export const OPENFREEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

// Paleta cálida y limpia inspirada en apps de delivery: fondo crema, calles
// blancas, agua/parques pastel y etiquetas suaves. Solo se sobreescriben
// colores de capas existentes del estilo Positron (sin POIs).
const LAYER_PAINT_OVERRIDES: Record<string, Record<string, unknown>> = {
  background: { "background-color": "#F4F1EB" },
  park: { "fill-color": "#DDE9D5" },
  water: { "fill-color": "#C9E1EC" },
  landcover_ice_shelf: { "fill-color": "#F8F6F1" },
  landcover_glacier: { "fill-color": "#F8F6F1" },
  landuse_residential: { "fill-color": "#ECE7DF" },
  landcover_wood: { "fill-color": "#D3E3CC" },
  waterway: { "line-color": "#B8D5E2" },
  building: {
    "fill-color": "#EAE3D8",
    "fill-outline-color": "#DED5C8",
  },
  tunnel_motorway_casing: { "line-color": "#E3DACD" },
  tunnel_motorway_inner: { "line-color": "#FFFFFF" },
  "aeroway-taxiway": { "line-color": "#EDE7DE" },
  "aeroway-runway-casing": { "line-color": "#E3DACD" },
  "aeroway-area": { "fill-color": "#FFFFFF" },
  "aeroway-runway": { "line-color": "#FFFFFF" },
  road_area_pier: { "fill-color": "#F4F1EB" },
  road_pier: { "line-color": "#F4F1EB" },
  highway_path: { "line-color": "#E7E0D6" },
  highway_minor: { "line-color": "#FFFFFF", "line-opacity": 1 },
  highway_major_casing: { "line-color": "#E1D7C9" },
  highway_major_inner: { "line-color": "#FFFFFF" },
  highway_major_subtle: { "line-color": "#EAE2D7" },
  highway_motorway_casing: { "line-color": "#E0D2BE" },
  highway_motorway_inner: { "line-color": "#FCEFD2" },
  highway_motorway_subtle: { "line-color": "#EADFCB" },
  highway_motorway_bridge_casing: { "line-color": "#E0D2BE" },
  highway_motorway_bridge_inner: { "line-color": "#FCEFD2" },
  railway_transit: { "line-color": "#DED7CD" },
  railway_transit_dashline: { "line-color": "#FAF7F2" },
  railway_service: { "line-color": "#DED7CD" },
  railway_service_dashline: { "line-color": "#FAF7F2" },
  railway: { "line-color": "#DED7CD" },
  railway_dashline: { "line-color": "#FAF7F2" },
  boundary_3: { "line-color": "#C9C0B4" },
  boundary_2: { "line-color": "#C9C0B4" },
  boundary_disputed: { "line-color": "#C9C0B4" },
  waterway_line_label: {
    "text-color": "#6E93A8",
    "text-halo-color": "rgba(248, 245, 240, 0.85)",
  },
  water_name_point_label: {
    "text-color": "#5E8AA3",
    "text-halo-color": "rgba(248, 245, 240, 0.85)",
  },
  water_name_line_label: {
    "text-color": "#5E8AA3",
    "text-halo-color": "rgba(248, 245, 240, 0.85)",
  },
  "highway-name-path": {
    "text-color": "#9A8F80",
    "text-halo-color": "#F6F2EC",
  },
  "highway-name-minor": {
    "text-color": "#7D756B",
    "text-halo-color": "#F6F2EC",
  },
  "highway-name-major": {
    "text-color": "#6B635A",
    "text-halo-color": "#F6F2EC",
  },
  airport: {
    "text-color": "#7D756B",
    "text-halo-color": "#F6F2EC",
  },
  label_other: {
    "text-color": "#7F776D",
    "text-halo-color": "#F6F2EC",
  },
  label_village: {
    "text-color": "#5E5750",
    "text-halo-color": "#F6F2EC",
  },
  label_town: {
    "text-color": "#5E5750",
    "text-halo-color": "#F6F2EC",
  },
  label_state: {
    "text-color": "#8B8278",
    "text-halo-color": "#F6F2EC",
  },
  label_city: {
    "text-color": "#4A443E",
    "text-halo-color": "#F6F2EC",
  },
  label_city_capital: {
    "text-color": "#4A443E",
    "text-halo-color": "#F6F2EC",
  },
  label_country_1: {
    "text-color": "#8B8278",
    "text-halo-color": "#F6F2EC",
  },
  label_country_2: {
    "text-color": "#8B8278",
    "text-halo-color": "#F6F2EC",
  },
  label_country_3: {
    "text-color": "#8B8278",
    "text-halo-color": "#F6F2EC",
  },
};

export function applyMapTheme(base: StyleSpecification): StyleSpecification {
  return {
    ...base,
    layers: base.layers.map((layer) => {
      const overrides = LAYER_PAINT_OVERRIDES[layer.id];
      if (!overrides) return layer;
      return {
        ...layer,
        paint: { ...(layer.paint ?? {}), ...overrides },
      } as LayerSpecification;
    }),
  };
}

export async function fetchCustomMapStyle(
  signal?: AbortSignal,
): Promise<StyleSpecification | string> {
  try {
    const response = await fetch(OPENFREEMAP_STYLE_URL, { signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const base = (await response.json()) as StyleSpecification;
    return applyMapTheme(base);
  } catch (error) {
    if (signal?.aborted) throw error;
    console.error(
      "No se pudo personalizar el estilo del mapa; se usará el estilo base de OpenFreeMap:",
      error,
    );
    return OPENFREEMAP_STYLE_URL;
  }
}
