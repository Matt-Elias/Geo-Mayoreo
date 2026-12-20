import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

// MapLibre GL JS v6 carga su worker como módulo ESM que importa
// "./maplibre-gl-shared.mjs" de forma relativa. Turbopack no emite ese
// archivo hermano, así que copiamos ambos a public/ y apuntamos al worker
// con setWorkerUrl() (ver src/components/places-map.tsx).
const require = createRequire(import.meta.url);
const maplibreDir = path.dirname(require.resolve("maplibre-gl/package.json"));
const distDir = path.join(maplibreDir, "dist");
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(scriptDir, "..", "public", "vendor", "maplibre-gl");

const files = ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"];

await mkdir(outDir, { recursive: true });
for (const file of files) {
  await copyFile(path.join(distDir, file), path.join(outDir, file));
}

console.log(`Worker de MapLibre copiado a ${path.relative(process.cwd(), outDir)}`);
