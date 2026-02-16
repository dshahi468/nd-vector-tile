declare module "geojson-vt" {
  import type { FeatureCollection } from "geojson";

  export type GeoJSONVTOptions = {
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

  export type GeoJSONVTTile = {
    features: any[];
    extent: number;
  };

  export type GeoJSONVTIndex = {
    getTile(z: number, x: number, y: number): GeoJSONVTTile | null;
  };

  export default function geojsonvt(
    data: FeatureCollection,
    options?: GeoJSONVTOptions,
  ): GeoJSONVTIndex;
}

declare module "vt-pbf" {
  export function fromGeojsonVt(layers: Record<string, any>): Uint8Array;
  const vtpbf: { fromGeojsonVt: typeof fromGeojsonVt };
  export default vtpbf;
}
