"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PlacesMap from "@/components/places-map-dynamic";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import type { Place } from "@/lib/types/place";

export default function Home() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState<string | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(configured);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const loadPlaces = useCallback(async () => {
    const supabase = createClient();
    setLoadingPlaces(true);
    setPlacesError(null);
    const { data, error } = await supabase
      .from("places")
      .select(
        "id, name, type, market_name, google_maps_url, notes, latitude, longitude, status, categories(id, name, color)",
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error al cargar lugares:", error.message);
      setPlacesError("No se pudieron cargar tus lugares. Intenta de nuevo.");
    } else {
      setPlaces((data ?? []) as unknown as Place[]);
    }
    setLoadingPlaces(false);
  }, []);

  useEffect(() => {
    if (!configured) return;
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!data.user) {
          router.replace("/login");
          return;
        }
        setEmail(data.user.email ?? null);
        return loadPlaces();
      })
      .catch(() => {
        setLoadingPlaces(false);
        setPlacesError("No se pudieron cargar tus lugares. Intenta de nuevo.");
      });
  }, [configured, loadPlaces, router]);

  async function handleSignOut() {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  if (!configured) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="max-w-md rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <h1 className="mb-2 text-lg font-semibold">Configura Supabase</h1>
          <p>
            Copia <code>.env.example</code> a <code>.env.local</code> y agrega
            <code> NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      <header className="z-10 flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="min-w-0">
          <h1 className="font-semibold tracking-tight">Mayoreo CDMX</h1>
          {email && (
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {email}
            </p>
          )}
        </div>
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          {signingOut ? "Saliendo..." : "Cerrar sesión"}
        </button>
      </header>

      <section className="relative flex-1">
        <PlacesMap places={places} />

        {loadingPlaces && (
          <div className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center">
            <p className="rounded-full bg-white px-4 py-1.5 text-sm text-zinc-700 shadow dark:bg-zinc-900 dark:text-zinc-200">
              Cargando lugares...
            </p>
          </div>
        )}

        {placesError && (
          <div className="absolute inset-x-4 top-4 z-10 flex justify-center">
            <div className="flex items-center gap-3 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700 shadow dark:bg-red-950 dark:text-red-200">
              <span>{placesError}</span>
              <button
                onClick={loadPlaces}
                className="font-medium underline"
              >
                Reintentar
              </button>
            </div>
          </div>
        )}

        {!loadingPlaces && !placesError && places.length === 0 && (
          <div className="pointer-events-none absolute inset-x-4 bottom-6 z-10 flex justify-center">
            <p className="max-w-sm rounded-xl bg-white/95 px-4 py-2.5 text-center text-sm text-zinc-700 shadow dark:bg-zinc-900/95 dark:text-zinc-200">
              Aún no tienes lugares guardados. Cuando guardes alguno aparecerá
              en el mapa.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
