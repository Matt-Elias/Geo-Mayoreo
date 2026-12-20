"use client";

import dynamic from "next/dynamic";

const PlacesMap = dynamic(() => import("./places-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-zinc-100 text-sm text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
      Cargando mapa...
    </div>
  ),
});

export default PlacesMap;
