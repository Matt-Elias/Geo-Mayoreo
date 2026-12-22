"use client";

import { useEffect } from "react";

type LocationChoiceModalProps = {
  latitude: number;
  longitude: number;
  saving: boolean;
  error: string | null;
  onFillNow: () => void;
  onFillLater: () => void;
  onClose: () => void;
};

export default function LocationChoiceModal({
  latitude,
  longitude,
  saving,
  error,
  onFillNow,
  onFillLater,
  onClose,
}: LocationChoiceModalProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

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
        aria-labelledby="location-choice-title"
        className="w-full max-w-md rounded-t-2xl bg-white p-4 shadow-2xl dark:bg-zinc-950 sm:rounded-2xl sm:p-5"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2
              id="location-choice-title"
              className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Ubicación capturada
            </h2>
            <p className="mt-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">
              {latitude.toFixed(6)}, {longitude.toFixed(6)}
            </p>
          </div>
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

        <p className="text-sm text-zinc-600 dark:text-zinc-300">
          ¿Quieres llenar los datos del lugar ahora o dejarlo pendiente para
          después?
        </p>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-200"
          >
            {error}
          </p>
        )}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={onFillNow}
            disabled={saving}
            className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Llenar ahora
          </button>
          <button
            type="button"
            onClick={onFillLater}
            disabled={saving}
            className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {saving ? "Guardando..." : "Llenar después"}
          </button>
        </div>

        <p className="mt-2 text-center text-xs text-zinc-500 dark:text-zinc-400">
          “Llenar después” guarda el punto como pendiente para editarlo más
          tarde.
        </p>
      </div>
    </div>
  );
}
