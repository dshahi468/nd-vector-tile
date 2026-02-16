import geojsonvt from "geojson-vt";
import vtpbf from "vt-pbf";
import type { FeatureCollection } from "geojson";

export type TileOptions = {
  maxZoom?: number;
  indexMaxZoom?: number;
  indexMaxPoints?: number;
  tolerance?: number;
  extent?: number;
  buffer?: number;
  lineMetrics?: boolean;
  promoteId?: string;
  generateId?: boolean;
};

export type TileIndex = {
  getTile(
    z: number,
    x: number,
    y: number,
    layerName?: string,
  ): Uint8Array | null;
};

export function createTileIndex(
  geojson: FeatureCollection,
  options: TileOptions = {},
): TileIndex {
  const index = geojsonvt(geojson as any, options as any);

  return {
    getTile(z: number, x: number, y: number, layerName = "layer") {
      const tile = index.getTile(z, x, y);
      if (!tile) return null;
      return vtpbf.fromGeojsonVt({ [layerName]: tile } as any);
    },
  };
}
