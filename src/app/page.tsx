"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";

export default function Home() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!configured) return;
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data }) => setEmail(data.user?.email ?? null))
      .catch(() => undefined);
  }, [configured]);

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
    <main className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div>
          <h1 className="font-semibold tracking-tight">Mayoreo CDMX</h1>
          {email && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{email}</p>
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

      <section className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
        <h2 className="text-2xl font-semibold tracking-tight">
          Tu mapa está en camino
        </h2>
        <p className="max-w-md text-zinc-600 dark:text-zinc-400">
          Fase 0 lista: base de datos y acceso configurados. El mapa con
          proveedores llegará en la siguiente fase.
        </p>
      </section>
    </main>
  );
}
