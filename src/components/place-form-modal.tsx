"use client";

import { useEffect, useState } from "react";
import {
  ALLOWED_PLACE_PHOTO_TYPES,
  PLACE_PHOTO_MAX_BYTES,
} from "@/lib/storage";
import type { Category } from "@/lib/types/category";
import type { PlaceDraft } from "@/lib/types/place";

type PlaceFormModalProps = {
  mode: "create" | "edit";
  isPending?: boolean;
  draft: PlaceDraft;
  categories: Category[];
  saving: boolean;
  error: string | null;
  onChange: (patch: Partial<PlaceDraft>) => void;
  onPhotoSelect: (file: File | null) => void;
  onRemovePhoto: () => void;
  onPickOnMap: () => void;
  onClose: () => void;
  onSubmit: () => void;
};

const PLACE_TYPES = [
  { value: "tienda", label: "Tienda" },
  { value: "local", label: "Local" },
  { value: "bodega", label: "Bodega" },
  { value: "mercado", label: "Mercado" },
  { value: "otro", label: "Otro" },
];

const labelClass =
  "mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300";
const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none transition focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500 dark:focus:ring-zinc-800";
const secondaryButtonClass =
  "rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800";

export default function PlaceFormModal({
  mode,
  isPending = false,
  draft,
  categories,
  saving,
  error,
  onChange,
  onPhotoSelect,
  onRemovePhoto,
  onPickOnMap,
  onClose,
  onSubmit,
}: PlaceFormModalProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  function handleUseGps() {
    if (!("geolocation" in navigator)) {
      setGeoError("Tu navegador no permite usar la ubicación.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        onChange({
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6),
        });
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGeoError("Permiso de ubicación denegado.");
        } else {
          setGeoError("No se pudo obtener tu ubicación. Intenta de nuevo.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  const preview = draft.previewUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="place-form-title"
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-zinc-950 sm:rounded-2xl"
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800 sm:px-5">
            <h2
              id="place-form-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {mode === "edit"
                ? isPending
                  ? "Completar lugar"
                  : "Editar lugar"
                : "Nuevo lugar"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="Cerrar"
              className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800"
            >
              ✕
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-200"
              >
                {error}
              </p>
            )}

            {isPending && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                Este lugar está pendiente de completar. Agrega un nombre para
                marcarlo como completo; si lo dejas vacío, seguirá pendiente.
              </p>
            )}

            <div>
              <label htmlFor="place-name" className={labelClass}>
                Nombre
              </label>
              <input
                id="place-name"
                type="text"
                maxLength={120}
                value={draft.name}
                onChange={(event) => onChange({ name: event.target.value })}
                placeholder="Ej. Bodega de Ropa Izazaga"
                className={inputClass}
                disabled={saving}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="place-category" className={labelClass}>
                  Categoría
                </label>
                <select
                  id="place-category"
                  value={draft.category_id}
                  onChange={(event) =>
                    onChange({ category_id: event.target.value })
                  }
                  className={inputClass}
                  disabled={saving}
                >
                  <option value="">Sin categoría</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="place-type" className={labelClass}>
                  Tipo
                </label>
                <select
                  id="place-type"
                  value={draft.type}
                  onChange={(event) => onChange({ type: event.target.value })}
                  className={inputClass}
                  disabled={saving}
                >
                  <option value="">Sin tipo</option>
                  {PLACE_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="place-market" className={labelClass}>
                Mercado o zona
              </label>
              <input
                id="place-market"
                type="text"
                maxLength={120}
                value={draft.market_name}
                onChange={(event) =>
                  onChange({ market_name: event.target.value })
                }
                placeholder="Ej. Izazaga, La Merced..."
                className={inputClass}
                disabled={saving}
              />
            </div>

            <div>
              <label htmlFor="place-google-maps" className={labelClass}>
                URL de Google Maps
              </label>
              <input
                id="place-google-maps"
                type="text"
                inputMode="url"
                maxLength={500}
                value={draft.google_maps_url}
                onChange={(event) =>
                  onChange({ google_maps_url: event.target.value })
                }
                placeholder="https://maps.app.goo.gl/..."
                className={inputClass}
                disabled={saving}
              />
            </div>

            <div>
              <label htmlFor="place-notes" className={labelClass}>
                Notas
              </label>
              <textarea
                id="place-notes"
                rows={3}
                maxLength={1000}
                value={draft.notes}
                onChange={(event) => onChange({ notes: event.target.value })}
                placeholder="Horarios, precios, qué venden..."
                className={inputClass}
                disabled={saving}
              />
            </div>

            <fieldset className="space-y-2">
              <legend className={labelClass}>Ubicación</legend>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="place-latitude"
                    className="mb-1 block text-xs text-zinc-500 dark:text-zinc-400"
                  >
                    Latitud
                  </label>
                  <input
                    id="place-latitude"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={draft.latitude}
                    onChange={(event) =>
                      onChange({ latitude: event.target.value })
                    }
                    placeholder="19.4326"
                    className={inputClass}
                    disabled={saving}
                  />
                </div>
                <div>
                  <label
                    htmlFor="place-longitude"
                    className="mb-1 block text-xs text-zinc-500 dark:text-zinc-400"
                  >
                    Longitud
                  </label>
                  <input
                    id="place-longitude"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={draft.longitude}
                    onChange={(event) =>
                      onChange({ longitude: event.target.value })
                    }
                    placeholder="-99.1332"
                    className={inputClass}
                    disabled={saving}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onPickOnMap}
                  disabled={saving}
                  className={secondaryButtonClass}
                >
                  Elegir en el mapa
                </button>
                <button
                  type="button"
                  onClick={handleUseGps}
                  disabled={saving || locating}
                  className={secondaryButtonClass}
                >
                  {locating ? "Buscando ubicación..." : "Usar mi ubicación"}
                </button>
              </div>
              {geoError && (
                <p
                  role="alert"
                  className="text-xs text-red-600 dark:text-red-400"
                >
                  {geoError}
                </p>
              )}
            </fieldset>

            <div>
              <span className={labelClass}>Foto</span>
              {preview ? (
                // Vista previa local (blob:) o URL firmada de Supabase.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview}
                  alt="Vista previa de la foto del lugar"
                  className="mb-2 h-40 w-full rounded-lg object-cover"
                />
              ) : (
                <div className="mb-2 flex h-24 w-full items-center justify-center rounded-lg border border-dashed border-zinc-300 text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                  Sin foto
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <label
                  className={`${secondaryButtonClass} cursor-pointer ${
                    saving ? "pointer-events-none opacity-60" : ""
                  }`}
                >
                  {preview ? "Cambiar foto" : "Subir foto"}
                  <input
                    type="file"
                    accept={ALLOWED_PLACE_PHOTO_TYPES.join(",")}
                    className="sr-only"
                    disabled={saving}
                    onChange={(event) => {
                      const input = event.currentTarget;
                      const file = input.files?.[0] ?? null;
                      input.value = "";
                      if (file) onPhotoSelect(file);
                    }}
                  />
                </label>
                {preview && (
                  <button
                    type="button"
                    onClick={onRemovePhoto}
                    disabled={saving}
                    className={secondaryButtonClass}
                  >
                    Quitar foto
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                JPG, PNG, WebP o GIF. Máximo{" "}
                {Math.round(PLACE_PHOTO_MAX_BYTES / (1024 * 1024))} MB.
              </p>
            </div>
          </div>

          <div className="flex gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800 sm:px-5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              {saving
                ? "Guardando..."
                : mode === "edit"
                  ? isPending
                    ? draft.name.trim()
                      ? "Guardar y completar"
                      : "Guardar pendiente"
                    : "Guardar cambios"
                  : "Guardar lugar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
