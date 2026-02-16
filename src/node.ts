import type { FeatureCollection, Geometry } from "geojson";
import { createTileIndex, type TileOptions } from "./index";

export type ExportTilesOptions = {
  minZoom: number;
  maxZoom: number;
  layerName?: string;
  vtOptions?: TileOptions;
  writeEmpty?: boolean;
};

export async function exportGeoJSONToVectorTiles(
  geojson: FeatureCollection,
  outDir: string,
  options: ExportTilesOptions,
): Promise<{ written: number; skippedEmpty: number }> {
  const {
    minZoom,
    maxZoom,
    layerName = "layer",
    vtOptions = {},
    writeEmpty = false,
  } = options;

  const fs = await import("node:fs/promises");
  const path = await import("node:path");

  const bbox = computeGeoJsonBbox(geojson);
  if (!bbox) return { written: 0, skippedEmpty: 0 };

  const idx = createTileIndex(geojson, vtOptions);

  let written = 0;
  let skippedEmpty = 0;

  for (let z = minZoom; z <= maxZoom; z++) {
    const [minX, minY] = lonLatToTileXY(bbox[0], bbox[3], z);
    const [maxX, maxY] = lonLatToTileXY(bbox[2], bbox[1], z);

    const x0 = clamp(minX, 0, (1 << z) - 1);
    const x1 = clamp(maxX, 0, (1 << z) - 1);
    const y0 = clamp(minY, 0, (1 << z) - 1);
    const y1 = clamp(maxY, 0, (1 << z) - 1);

    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const bytes = idx.getTile(z, x, y, layerName);

        if (!bytes || bytes.length === 0) {
          if (!writeEmpty) {
            skippedEmpty++;
            continue;
          }
        }

        const dir = path.join(outDir, String(z), String(x));
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(
          path.join(dir, `${y}.mvt`),
          Buffer.from(bytes ?? new Uint8Array()),
        );
        written++;
      }
    }
  }

  return { written, skippedEmpty };
}

/* helpers */

type Bbox = [number, number, number, number];

function computeGeoJsonBbox(fc: FeatureCollection): Bbox | null {
  let minLon = Infinity,
    minLat = Infinity,
    maxLon = -Infinity,
    maxLat = -Infinity;

  for (const f of fc.features) {
    const g = f.geometry as Geometry | null;
    if (!g) continue;
    updateBboxFromGeometry(g, (lon, lat) => {
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
      minLon = Math.min(minLon, lon);
      minLat = Math.min(minLat, lat);
      maxLon = Math.max(maxLon, lon);
      maxLat = Math.max(maxLat, lat);
    });
  }

  if (!Number.isFinite(minLon)) return null;

  minLon = clamp(minLon, -180, 180);
  maxLon = clamp(maxLon, -180, 180);
  minLat = clamp(minLat, -85.05112878, 85.05112878);
  maxLat = clamp(maxLat, -85.05112878, 85.05112878);

  return [minLon, minLat, maxLon, maxLat];
}

function updateBboxFromGeometry(
  g: Geometry,
  onCoord: (lon: number, lat: number) => void,
) {
  switch (g.type) {
    case "Point":
      onCoord(g.coordinates[0], g.coordinates[1]);
      return;
    case "MultiPoint":
    case "LineString":
      for (const p of g.coordinates) onCoord(p[0], p[1]);
      return;
    case "MultiLineString":
    case "Polygon":
      for (const ring of g.coordinates)
        for (const p of ring) onCoord(p[0], p[1]);
      return;
    case "MultiPolygon":
      for (const poly of g.coordinates)
        for (const ring of poly) for (const p of ring) onCoord(p[0], p[1]);
      return;
    case "GeometryCollection":
      for (const gg of g.geometries) updateBboxFromGeometry(gg, onCoord);
      return;
  }
}

function lonLatToTileXY(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return [x, y];
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}
